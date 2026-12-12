import type { Node } from '@milkdown/kit/prose/model'
import { closeHistory } from '@milkdown/kit/prose/history'
import {
  type EditorState,
  Plugin,
  PluginKey,
  TextSelection,
  type Transaction,
} from '@milkdown/kit/prose/state'
import { Decoration, DecorationSet, type EditorView } from '@milkdown/kit/prose/view'
import { $prose } from '@milkdown/kit/utils'
import { StateEffect, StateField } from '@codemirror/state'
import {
  Decoration as CmDecoration,
  type DecorationSet as CmDecorationSet,
  EditorView as CmView,
  ViewPlugin,
} from '@codemirror/view'

// Find and replace in the current file (KIMP-032). Milkdown has none, so this is a small
// ProseMirror plugin (OQ-04): it finds matches in the text as displayed (DR-FR-01.2), highlights
// them, and replaces them in one transaction each, so a Replace all is one undo step (FR-FR-006).
//
// - Text: each run of text in a textblock is searched on its own, so a match never crosses a
//   block, an image, a line break or inline HTML (FR-FR-007). Code blocks are textblocks too, but
//   Crepe shows them in CodeMirror, which ignores ProseMirror's decorations: their matches are
//   sent to each block's CodeMirror (`codeBlockFindHighlights`).
// - HTML (shown raw by unsupported-content.ts): each node's raw value is searched. A node with a
//   match is marked as a whole; the current match is selected in an HTML block's textarea.
// - The frontmatter is outside the editor; the find bar searches it with `findInText`.

export interface FindQuery {
  text: string
  caseSensitive: boolean
  wholeWord: boolean
  regex: boolean
}

export const emptyQuery: FindQuery = {
  text: '',
  caseSensitive: false,
  wholeWord: false,
  regex: false,
}

export const FIND_MATCH_CLASS = 'kimeru-find-match'
export const FIND_CURRENT_CLASS = 'kimeru-find-current'

/** A safety limit, so a pattern such as `.` in a large file doesn't stall the editor. */
const MAX_MATCHES = 5000

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The query as a global RegExp; null for an empty query, 'invalid' for a bad pattern. */
export function findPattern(query: FindQuery): RegExp | null | 'invalid' {
  if (!query.text) return null
  let source = query.regex ? query.text : escapeRegExp(query.text)
  if (query.wholeWord) source = `(?<!\\w)(?:${source})(?!\\w)`
  try {
    return new RegExp(source, query.caseSensitive ? 'gm' : 'gim')
  } catch {
    return 'invalid'
  }
}

export interface TextMatch {
  from: number
  to: number
  /** The match and its groups, for `$1` in the replacement. */
  groups: string[]
}

/** Every non-empty match of `pattern` in `text`. */
export function findInText(text: string, pattern: RegExp, limit = MAX_MATCHES): TextMatch[] {
  const matches: TextMatch[] = []
  pattern.lastIndex = 0
  let found: RegExpExecArray | null
  while (matches.length < limit && (found = pattern.exec(text))) {
    if (found[0].length === 0) {
      pattern.lastIndex++
      continue
    }
    matches.push({
      from: found.index,
      to: found.index + found[0].length,
      groups: Array.from(found, (group) => group ?? ''),
    })
  }
  return matches
}

/**
 * The text that replaces a match. With regular expressions on, `$1`…`$99`, `$&` and `$$` are
 * expanded (DR-FR-02.2); otherwise the replacement is used as typed.
 */
export function expandReplacement(template: string, groups: string[], regex: boolean): string {
  if (!regex) return template
  return template.replace(/\$(\$|&|\d{1,2})/g, (whole, ref: string) => {
    if (ref === '$') return '$'
    if (ref === '&') return groups[0]
    // `$12` with only one group is `$1` followed by "2".
    const two = Number(ref)
    if (two > 0 && two < groups.length) return groups[two]
    const one = Number(ref[0])
    if (ref.length === 2 && one > 0 && one < groups.length) return groups[one] + ref[1]
    return whole
  })
}

/** A match in the editor's document. */
export interface BodyMatch {
  /** Text in a textblock (a code block too), or part of an HTML node's raw value. */
  kind: 'text' | 'code' | 'html'
  /** Document positions of the match; for HTML, those of the node. */
  from: number
  to: number
  /** For HTML: the match's offsets in the node's value. */
  start?: number
  end?: number
  groups: string[]
}

/** Every match of `pattern` in the document, in document order. */
export function findInDoc(doc: Node, pattern: RegExp): BodyMatch[] {
  const matches: BodyMatch[] = []
  const room = () => MAX_MATCHES - matches.length
  doc.descendants((block, blockPos) => {
    if (!block.isTextblock) return true
    const kind = block.type.spec.code ? 'code' : 'text'
    let runText = ''
    let runStart = -1
    const endRun = () => {
      if (runStart >= 0 && runText) {
        for (const m of findInText(runText, pattern, room())) {
          matches.push({ kind, from: runStart + m.from, to: runStart + m.to, groups: m.groups })
        }
      }
      runText = ''
      runStart = -1
    }
    block.forEach((child, offset) => {
      const pos = blockPos + 1 + offset
      if (child.isText) {
        if (runStart < 0) runStart = pos
        runText += child.text
        return
      }
      endRun()
      if (child.type.name === 'html') {
        for (const m of findInText(String(child.attrs.value ?? ''), pattern, room())) {
          matches.push({
            kind: 'html',
            from: pos,
            to: pos + child.nodeSize,
            start: m.from,
            end: m.to,
            groups: m.groups,
          })
        }
      }
    })
    endRun()
    return false
  })
  return matches
}

export interface FindState {
  query: FindQuery
  /** null with no query; 'invalid' for a bad regular expression. */
  pattern: RegExp | null | 'invalid'
  matches: BodyMatch[]
  /** The current match's index, or -1 when it's in the frontmatter or there's none. */
  current: number
}

type FindMeta =
  | { type: 'search'; query: FindQuery; from: number }
  | { type: 'current'; index: number }
  | { type: 'replaced'; after: number }
  | { type: 'clear' }

export const findKey = new PluginKey<FindState>('kimeru-find')

const emptyState: FindState = { query: emptyQuery, pattern: null, matches: [], current: -1 }

const search = (doc: Node, pattern: FindState['pattern']) =>
  pattern && pattern !== 'invalid' ? findInDoc(doc, pattern) : []

/** The first match starting at or after `pos`, or -1. */
const firstFrom = (matches: BodyMatch[], pos: number) => matches.findIndex((m) => m.from >= pos)

function applyFind(tr: Transaction, prev: FindState): FindState {
  const meta = tr.getMeta(findKey) as FindMeta | undefined
  if (meta?.type === 'clear') return emptyState
  if (meta?.type === 'search') {
    const pattern = findPattern(meta.query)
    const matches = search(tr.doc, pattern)
    return { query: meta.query, pattern, matches, current: firstFrom(matches, meta.from) }
  }
  if (meta?.type === 'current') return { ...prev, current: meta.index }
  if (!tr.docChanged || !prev.pattern || prev.pattern === 'invalid') return prev
  const matches = search(tr.doc, prev.pattern)
  if (meta?.type === 'replaced') {
    // Replace moves on to the next match, wrapping round within the document (FR-FR-004).
    const next = firstFrom(matches, meta.after)
    return { ...prev, matches, current: next >= 0 ? next : matches.length ? 0 : -1 }
  }
  // Typing, undo or a reload: keep to the match at or after the old current one.
  const old = prev.matches[prev.current]
  const current = old ? firstFrom(matches, tr.mapping.map(old.from, -1)) : -1
  return { ...prev, matches, current }
}

function decorate(state: EditorState): DecorationSet {
  const find = findKey.getState(state)
  if (!find?.matches.length) return DecorationSet.empty
  const decorations: Decoration[] = []
  const htmlCurrent =
    find.matches[find.current]?.kind === 'html' ? find.matches[find.current] : null
  let lastHtml = -1
  find.matches.forEach((m, index) => {
    if (m.kind === 'code') return
    if (m.kind === 'html') {
      if (m.from === lastHtml) return
      lastHtml = m.from
      const current = htmlCurrent?.from === m.from
      decorations.push(
        Decoration.node(m.from, m.to, { class: current ? FIND_CURRENT_CLASS : FIND_MATCH_CLASS }),
      )
      return
    }
    const cls = index === find.current ? FIND_CURRENT_CLASS : FIND_MATCH_CLASS
    decorations.push(Decoration.inline(m.from, m.to, { class: cls }))
  })
  return DecorationSet.create(state.doc, decorations)
}

// --- Code blocks: highlights inside each block's CodeMirror -----------------------------------

interface CodeHighlight {
  from: number
  to: number
  current: boolean
}

const setCodeHighlights = StateEffect.define<CodeHighlight[]>()

/** Asks the find plugin for this block's highlights, sent when Crepe (re)builds a CodeMirror. */
const REFRESH_EVENT = 'kimeru-find-refresh'

/** The CodeMirror extension for Crepe's code blocks that shows find's matches (FR-FR-008). */
export const codeBlockFindHighlights = [
  StateField.define<CmDecorationSet>({
    create: () => CmDecoration.none,
    update(set, tr) {
      for (const effect of tr.effects) {
        if (!effect.is(setCodeHighlights)) continue
        const length = tr.state.doc.length
        return CmDecoration.set(
          effect.value
            .filter((h) => h.to <= length)
            .map((h) =>
              CmDecoration.mark({
                class: h.current ? FIND_CURRENT_CLASS : FIND_MATCH_CLASS,
              }).range(h.from, h.to),
            ),
        )
      }
      return tr.docChanged ? set.map(tr.changes) : set
    },
    provide: (field) => CmView.decorations.from(field),
  }),
  ViewPlugin.define((cm) => {
    // The block's DOM is in the document once Crepe has mounted it.
    queueMicrotask(() => cm.dom.dispatchEvent(new Event(REFRESH_EVENT, { bubbles: true })))
    return {}
  }),
]

/** Sends each code block's matches to its CodeMirror, and scrolls to the current one there. */
function updateCodeBlocks(view: EditorView, find: FindState, scroll: boolean) {
  const byBlock = new Map<number, CodeHighlight[]>()
  find.matches.forEach((m, index) => {
    if (m.kind !== 'code') return
    const $pos = view.state.doc.resolve(m.from)
    const start = $pos.start()
    const list = byBlock.get(start) ?? []
    list.push({ from: m.from - start, to: m.to - start, current: index === find.current })
    byBlock.set(start, list)
  })
  view.state.doc.descendants((node, pos) => {
    if (!node.type.spec.code || !node.isTextblock) return true
    const dom = view.nodeDOM(pos) as HTMLElement | null
    const cmDom = dom?.querySelector<HTMLElement>('.cm-editor')
    const cm = cmDom && CmView.findFromDOM(cmDom)
    if (!cm) return false
    const highlights = byBlock.get(pos + 1) ?? []
    const current = highlights.find((h) => h.current)
    cm.dispatch({
      effects: [
        setCodeHighlights.of(highlights),
        ...(scroll && current ? [CmView.scrollIntoView(current.from, { y: 'center' })] : []),
      ],
    })
    return false
  })
}

/** The textarea of the HTML block holding the current match, if it has one. */
function htmlTextarea(view: EditorView, match: BodyMatch | undefined) {
  if (match?.kind !== 'html') return null
  const dom = view.nodeDOM(match.from) as HTMLElement | null
  return dom?.querySelector('textarea') ?? null
}

/** Selects the current HTML match in its block's textarea and scrolls it into view. */
function showHtmlMatch(view: EditorView, match: BodyMatch) {
  const textarea = htmlTextarea(view, match)
  textarea?.setSelectionRange(match.start!, match.end!)
  ;(view.nodeDOM(match.from) as HTMLElement | null)?.scrollIntoView?.({ block: 'nearest' })
}

/**
 * Scrolls the current text match into view. ProseMirror scrolls to the selection only while the
 * editor has the focus, and during find the focus is in the bar. Code blocks scroll their own
 * CodeMirror, whose highlights are updated after this, so they're skipped here.
 */
function scrollToTextMatch(view: EditorView) {
  const element = [...view.dom.querySelectorAll(`.${FIND_CURRENT_CLASS}`)].find(
    (el) => !el.closest('.cm-editor'),
  )
  element?.scrollIntoView?.({ block: 'nearest' })
}

/** What the find bar needs to know about the document's matches. */
export interface FindStatus {
  count: number
  current: number
  invalid: boolean
}

export const findStatus = (state: EditorState): FindStatus => {
  const find = findKey.getState(state) ?? emptyState
  return { count: find.matches.length, current: find.current, invalid: find.pattern === 'invalid' }
}

/** The find plugin. `onChange` hears about every change to the matches or the current one. */
export const findPlugin = (onChange?: (status: FindStatus) => void) =>
  $prose(
    () =>
      new Plugin<FindState>({
        key: findKey,
        state: { init: () => emptyState, apply: applyFind },
        props: { decorations: decorate },
        view(view) {
          // Code blocks are updated after the current update: it may have come from a keystroke
          // in a CodeMirror, which can't take another update while it's handling one.
          let scheduled: { scroll: boolean } | null = null
          let destroyed = false
          const schedule = (scroll: boolean) => {
            if (scheduled) {
              scheduled.scroll ||= scroll
              return
            }
            scheduled = { scroll }
            queueMicrotask(() => {
              const { scroll } = scheduled!
              scheduled = null
              if (!destroyed) updateCodeBlocks(view, findKey.getState(view.state)!, scroll)
            })
          }
          const refresh = () => schedule(false)
          view.dom.addEventListener(REFRESH_EVENT, refresh)
          return {
            update(view, prevState) {
              const find = findKey.getState(view.state)!
              const prev = findKey.getState(prevState)!
              if (find === prev) return
              const moved = find.current !== prev.current || find.query !== prev.query
              schedule(moved)
              const current = find.matches[find.current]
              if (moved && current?.kind === 'html') showHtmlMatch(view, current)
              else if (moved && current?.kind === 'text') scrollToTextMatch(view)
              onChange?.(findStatus(view.state))
            },
            destroy() {
              destroyed = true
              view.dom.removeEventListener(REFRESH_EVENT, refresh)
            },
          }
        },
      }),
  )

// --- Commands, for the find bar ---------------------------------------------------------------

/** Selects a text match and scrolls it into view, as the current match. */
function selectMatch(tr: Transaction, match: BodyMatch | undefined) {
  if (match && match.kind !== 'html') {
    tr.setSelection(TextSelection.create(tr.doc, match.from, match.to)).scrollIntoView()
  }
  return tr
}

/** Searches for `query`, starting from the cursor (FR-FR-001). */
export function searchCommand(view: EditorView, query: FindQuery) {
  const tr = view.state.tr.setMeta(findKey, {
    type: 'search',
    query,
    from: view.state.selection.from,
  } satisfies FindMeta)
  const after = applyFind(tr, findKey.getState(view.state)!)
  view.dispatch(selectMatch(tr, after.matches[after.current]))
}

/** Makes match `index` the current one (-1: none, as when the frontmatter has it). */
export function setCurrentCommand(view: EditorView, index: number) {
  const find = findKey.getState(view.state)!
  const tr = view.state.tr.setMeta(findKey, { type: 'current', index } satisfies FindMeta)
  view.dispatch(selectMatch(tr, find.matches[index]))
}

/** Clears the highlights when the bar closes (DR-FR-01.3). */
export function clearFindCommand(view: EditorView) {
  view.dispatch(view.state.tr.setMeta(findKey, { type: 'clear' } satisfies FindMeta))
}

/** Replaces match `match` in `tr`, keeping the formatting of its first character (FR-FR-005). */
function replaceIn(tr: Transaction, match: BodyMatch, replacement: string) {
  if (match.kind === 'html') {
    const node = tr.doc.nodeAt(match.from)!
    const value = String(node.attrs.value ?? '')
    const next = value.slice(0, match.start) + replacement + value.slice(match.end)
    tr.setNodeMarkup(match.from, undefined, { ...node.attrs, value: next })
    return
  }
  if (!replacement) {
    tr.delete(match.from, match.to)
    return
  }
  const marks = tr.doc.nodeAt(match.from)?.marks ?? []
  tr.replaceWith(match.from, match.to, tr.doc.type.schema.text(replacement, marks))
}

/** Replaces the current match and moves to the next one (FR-FR-004). */
export function replaceCurrentCommand(view: EditorView, template: string): boolean {
  const find = findKey.getState(view.state)!
  const match = find.matches[find.current]
  if (!match || !view.editable) return false
  const replacement = expandReplacement(template, match.groups, find.query.regex)
  const tr = view.state.tr
  replaceIn(tr, match, replacement)
  const after =
    match.kind === 'html' ? match.to : tr.mapping.map(match.from, -1) + replacement.length
  tr.setMeta(findKey, { type: 'replaced', after } satisfies FindMeta)
  const next = applyFind(tr, find)
  view.dispatch(closeHistory(selectMatch(tr, next.matches[next.current])))
  return true
}

/** Replaces every match in one transaction: one undo step (FR-FR-006). Returns how many. */
export function replaceAllCommand(view: EditorView, template: string): number {
  const find = findKey.getState(view.state)!
  if (!find.matches.length || !view.editable) return 0
  const tr = view.state.tr
  // From the last match back, so earlier positions stay valid; matches in one HTML node are
  // replaced from the end of its value back for the same reason.
  for (const match of [...find.matches].reverse()) {
    replaceIn(tr, match, expandReplacement(template, match.groups, find.query.regex))
  }
  view.dispatch(closeHistory(tr))
  return find.matches.length
}

/** The editor's selected text, to pre-fill the find bar (DR-FR-01.1); '' if none or multi-line. */
export function selectedText(state: EditorState): string {
  const { from, to, empty } = state.selection
  if (empty) return ''
  const text = state.doc.textBetween(from, to, '\n')
  return text.includes('\n') ? '' : text
}

/** Gives the focus back to the current match: selected in the editor, or in its HTML block. */
export function focusCurrentMatch(view: EditorView) {
  const find = findKey.getState(view.state)!
  const match = find.matches[find.current]
  const textarea = htmlTextarea(view, match)
  if (textarea && match) {
    textarea.focus()
    textarea.setSelectionRange(match.start!, match.end!)
  } else view.focus()
}

export { escapeRegExp }

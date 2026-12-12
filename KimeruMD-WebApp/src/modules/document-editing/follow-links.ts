import type { Ctx } from '@milkdown/kit/ctx'
import type { Node } from '@milkdown/kit/prose/model'
import { Plugin, TextSelection, type EditorState } from '@milkdown/kit/prose/state'
import type { EditorView } from '@milkdown/kit/prose/view'
import { $prose } from '@milkdown/kit/utils'
import { AT_PATH_PATTERN } from '@/modules/markdown-processing'
import { linkAt } from './link-commands'

// Following links (KIMP-029). The editor finds what was followed (a link's URL or an `@path`
// import) and hands it to the workspace, which knows the files. It also scrolls to a link's
// heading once the file is shown.

/** What the editor needs from the workspace to follow links. */
export interface LinkFollowing {
  /** Follows a link's URL, or an `@path` import's path without the `@`. */
  follow: (href: string) => void
  /** The workspace's Markdown files relative to this file, for the URL field (DR-FL-01.6). */
  suggestions: () => string[]
}

/**
 * A heading's anchor by GitHub's rules (DR-FL-02.2): lowercase, punctuation removed, each space a
 * `-`. Letters and digits of any script, `-` and `_` are kept.
 */
export function headingAnchor(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '')
    .replaceAll(' ', '-')
}

/**
 * The position of the heading a fragment names, or null. A repeated anchor gets `-1`, `-2` and
 * so on, as on GitHub; matching ignores case, since links are often typed with capitals.
 */
export function findHeading(doc: Node, fragment: string): number | null {
  const wanted = fragment.toLowerCase()
  const seen = new Map<string, number>()
  let found: number | null = null
  doc.descendants((node, pos) => {
    if (found !== null) return false
    if (node.type.name !== 'heading') return true
    const base = headingAnchor(node.textContent)
    const count = seen.get(base) ?? 0
    seen.set(base, count + 1)
    if ((count === 0 ? base : `${base}-${count}`) === wanted) found = pos
    return false
  })
  return found
}

/**
 * Puts the cursor at the start of the heading a fragment names and scrolls it to the top
 * (DR-FL-02.1). False, changing nothing, if there's no such heading.
 */
export function scrollToHeading(view: EditorView, fragment: string): boolean {
  const pos = findHeading(view.state.doc, fragment)
  if (pos === null) return false
  const { state } = view
  view.dispatch(
    state.tr
      .setSelection(TextSelection.near(state.doc.resolve(pos + 1)))
      .setMeta('addToHistory', false),
  )
  const dom = view.nodeDOM(pos)
  if (dom instanceof HTMLElement) dom.scrollIntoView?.({ block: 'start' })
  view.focus()
  return true
}

/** The `@path` import at a position, without its `@`, or null (DR-FL-01.3). */
export function atPathAt(state: EditorState, pos: number): string | null {
  const $pos = state.doc.resolve(pos)
  const parent = $pos.parent
  if (!parent.inlineContent || parent.type.spec.code) return null
  let start = $pos.start()
  for (let index = 0; index < parent.childCount; start += parent.child(index).nodeSize, index++) {
    const child = parent.child(index)
    if (!child.isText || child.marks.some((mark) => mark.type.spec.code)) continue
    for (const match of child.text!.matchAll(AT_PATH_PATTERN)) {
      const from = start + match.index
      if (from <= pos && pos <= from + match[0].length) return match[0].slice(1)
    }
  }
  return null
}

/** What a `Ctrl+click` at a position follows: a link's URL or an `@path` import. */
export function followTargetAt(ctx: Ctx, state: EditorState, pos: number): string | null {
  return linkAt(ctx, state, pos)?.mark.attrs.href ?? atPathAt(state, pos)
}

/**
 * `Ctrl+click` (`Cmd+click` on a Mac) on a link or an `@path` import follows it; a plain click
 * only places the cursor (DR-FL-01.1). Also gives the link popover's URL field the workspace's
 * files as suggestions (DR-FL-01.6), through a `<datalist>`.
 */
export const followLinksPlugin = (following: LinkFollowing) =>
  $prose(
    (ctx) =>
      new Plugin({
        props: {
          handleClick: (view, pos, event) => {
            if (!(event.ctrlKey || event.metaKey) || event.button !== 0) return false
            const href = followTargetAt(ctx, view.state, pos)
            if (!href) return false
            event.preventDefault()
            following.follow(href)
            return true
          },
        },
        view: (view) => {
          const root = view.dom.parentElement
          const list = document.createElement('datalist')
          list.id = `kimeru-link-suggestions-${Math.random().toString(36).slice(2)}`
          document.body.append(list)
          const onFocusIn = (event: FocusEvent) => {
            const input = event.target as HTMLElement | null
            if (!(input instanceof HTMLInputElement) || !input.closest('.milkdown-link-edit'))
              return
            list.replaceChildren(
              ...following.suggestions().map((path) => {
                const option = document.createElement('option')
                option.value = path
                return option
              }),
            )
            input.setAttribute('list', list.id)
            input.setAttribute('autocomplete', 'off')
          }
          root?.addEventListener('focusin', onFocusIn)
          return {
            destroy: () => {
              root?.removeEventListener('focusin', onFocusIn)
              list.remove()
            },
          }
        },
      }),
  )

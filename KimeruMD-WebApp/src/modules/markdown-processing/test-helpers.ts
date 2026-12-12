// Test helpers for the round-trip tests: they run the same Crepe editor and Markdown
// configuration as the app, in jsdom.
import type { Crepe } from '@milkdown/crepe'
import { editorViewCtx, parserCtx, preserveSourceCtx, remarkCtx } from '@milkdown/kit/core'
import type { Node as ProseNode } from '@milkdown/kit/prose/model'
import { TextSelection } from '@milkdown/kit/prose/state'
import { expect } from 'vitest'
import { createEditor, type CreateEditorOptions } from '@/modules/document-editing'
import { keepFileFraming } from './file-framing'
import { type Frontmatter, joinFrontmatter, splitFrontmatter } from './frontmatter'

import claudeMd from './fixtures/claude-md.md?raw'
import elements from './fixtures/elements.md?raw'
import projectScope from './fixtures/project-scope.md?raw'
import requirements from './fixtures/requirements-kimp-018.md?raw'
import rulesFrontend from './fixtures/rules-frontend.md?raw'
import techStack from './fixtures/tech-stack.md?raw'

/** Real repository files and the every-element fixture (KIMP-019 DR-PR-03.1). */
export const fixtures: Record<string, string> = {
  'CLAUDE.md': claudeMd,
  '.claude/rules/frontend.md': rulesFrontend,
  'docs/01-product/project-scope.md': projectScope,
  'docs/03-design/architecture/tech-stack.md': techStack,
  'docs/02-requirements/KIMP-018': requirements,
  'elements.md': elements,
}

/** File-level edge cases applied to a fixture: CRLF, no final newline, BOM, and all three. */
export const variants: Record<string, (text: string) => string> = {
  LF: (text) => text,
  CRLF: (text) => text.replace(/\n/g, '\r\n'),
  'no final newline': (text) => text.replace(/\n+$/, ''),
  BOM: (text) => '\uFEFF' + text,
  'CRLF + BOM + no final newline': (text) =>
    '\uFEFF' + text.replace(/\n+$/, '').replace(/\n/g, '\r\n'),
}

export interface OpenDocument {
  crepe: Crepe
  frontmatter: Frontmatter | null
  /** The text a save would write: frontmatter and the editor's Markdown. */
  save: () => string
  doc: () => ProseNode
  parse: (markdown: string) => ProseNode
  close: () => Promise<void>
}

/** Opens `text` the way the app does. `preserveSource: false` gives the serialiser's normal form. */
export interface OpenOptions extends Omit<CreateEditorOptions, 'root' | 'body'> {
  preserveSource?: boolean
}

export async function openDocument(
  text: string,
  { preserveSource = true, ...editorOptions }: OpenOptions = {},
): Promise<OpenDocument> {
  const { frontmatter, body } = splitFrontmatter(text)
  const crepe = createEditor({ root: document.createElement('div'), body, ...editorOptions })
  if (!preserveSource) crepe.editor.config((ctx) => ctx.set(preserveSourceCtx, false))
  await crepe.create()
  return {
    crepe,
    frontmatter,
    save: () => joinFrontmatter(frontmatter, keepFileFraming(body, crepe.getMarkdown())),
    doc: () => crepe.editor.action((ctx) => ctx.get(editorViewCtx).state.doc),
    parse: (markdown) => crepe.editor.action((ctx) => ctx.get(parserCtx)(markdown)),
    close: async () => {
      await crepe.destroy()
    },
  }
}

export async function withDocument<T>(
  text: string,
  fn: (document: OpenDocument) => T | Promise<T>,
  options?: OpenOptions,
): Promise<T> {
  const opened = await openDocument(text, options)
  try {
    return await fn(opened)
  } finally {
    await opened.close()
  }
}

/** Positions just after the last text of each top-level block, or null for blocks with no text. */
export function blockEnds(doc: ProseNode): (number | null)[] {
  const ends: (number | null)[] = []
  doc.forEach((node, offset) => {
    let end: number | null = null
    node.descendants((child, pos) => {
      if (child.isText) end = offset + 1 + pos + child.nodeSize
    })
    ends.push(end)
  })
  return ends
}

/** Inserts `text` at `pos`, as typing would. */
export function type(opened: OpenDocument, pos: number, text: string) {
  opened.crepe.editor.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    view.dispatch(view.state.tr.insertText(text, pos))
  })
}

export interface BlockLines {
  type: string
  start: number
  end: number
}

/** The 1-based line ranges of the top-level Markdown blocks in `body`, from remark's positions. */
export function blockLines(opened: OpenDocument, body: string): BlockLines[] {
  return opened.crepe.editor.action((ctx) => {
    const root = ctx.get(remarkCtx).parse(body)
    return root.children.map((child) => ({
      type: child.type,
      start: child.position!.start.line,
      end: child.position!.end.line,
    }))
  })
}

/** The 1-based range of `before`'s lines that differ in `after`, or null when they're equal. */
export function changedLines(before: string, after: string): [number, number] | null {
  if (before === after) return null
  const a = before.split(/\r?\n/)
  const b = after.split(/\r?\n/)
  let start = 0
  while (start < a.length && start < b.length && a[start] === b[start]) start++
  let end = 0
  while (
    end < a.length - start &&
    end < b.length - start &&
    a[a.length - 1 - end] === b[b.length - 1 - end]
  )
    end++
  return [start + 1, Math.max(start + 1, a.length - end)]
}

/**
 * A document as JSON for comparing models, without what the editor adds after loading: heading
 * ids (derived from the heading's text) and the empty paragraph Crepe keeps after a final block
 * that can't hold the cursor, such as a list.
 */
export function modelOf(node: ProseNode): unknown {
  const json = JSON.parse(JSON.stringify(node.toJSON()), (_, value) =>
    value && typeof value === 'object' && !Array.isArray(value) && 'id' in value && 'level' in value
      ? { ...value, id: undefined }
      : value,
  ) as { content?: { type: string; content?: unknown }[] }
  const last = json.content?.at(-1)
  if (last?.type === 'paragraph' && !last.content) json.content!.pop()
  return json
}

/** Puts the cursor at the end of top-level block `index`. */
export function cursorAt(opened: OpenDocument, index: number) {
  select(opened, blockEnds(opened.doc())[index]!)
}

/** Selects `from` to `to` (a cursor at `from` when `to` is left out). */
export function select(opened: OpenDocument, from: number, to = from) {
  opened.crepe.editor.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, from, to)))
  })
}

/** Selects the first occurrence of `text` in the document. */
export function selectText(opened: OpenDocument, text: string) {
  let found: number | null = null
  opened.doc().descendants((node, pos) => {
    if (found === null && node.isText && node.text!.includes(text)) {
      found = pos + node.text!.indexOf(text)
    }
  })
  if (found === null) throw new Error(`"${text}" isn't in the document`)
  select(opened, found, found + text.length)
}

/** Presses a key through the editor's keymaps, as the browser would. */
export function press(
  opened: OpenDocument,
  key: string,
  mods: { ctrl?: boolean; alt?: boolean; shift?: boolean } = {},
) {
  return opened.crepe.editor.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    const event = new KeyboardEvent('keydown', {
      key,
      // ProseMirror falls back to the key code when Shift changes the key (`B` for Mod-Shift-b).
      keyCode: /^[a-z0-9]$/i.test(key) ? key.toUpperCase().charCodeAt(0) : 0,
      ctrlKey: !!mods.ctrl,
      altKey: !!mods.alt,
      shiftKey: !!mods.shift,
    })
    return view.someProp('handleKeyDown', (handle) => handle(view, event)) ?? false
  })
}

/** Types `text` at the cursor through the input rules, as the browser would. */
export function typeText(opened: OpenDocument, text: string) {
  opened.crepe.editor.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    for (const char of text) {
      const { from, to } = view.state.selection
      const handled = view.someProp('handleTextInput', (handle) =>
        handle(view, from, to, char, () => view.state.tr.insertText(char, from, to)),
      )
      if (!handled) view.dispatch(view.state.tr.insertText(char, from, to))
    }
  })
}

/** `text` with `from` replaced by `to`, checking that `from` is there. */
export function replaceLines(text: string, from: string, to: string) {
  expect(text).toContain(from)
  return text.replace(from, to)
}

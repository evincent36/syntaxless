import { type Editor, preserveSourceCtx, remarkStringifyOptionsCtx } from '@milkdown/kit/core'
import { codeBlockSchema } from '@milkdown/kit/preset/commonmark'
import { remarkGFMPlugin, tableCellSchema, tableHeaderSchema } from '@milkdown/kit/preset/gfm'
import { keepLiterals } from './keep-literals'

// The one place that configures how Kimeru-MarkDown reads and writes Markdown (KIMP-018 DR-GN-02.2).
//
// preserveSource (ADR-0002): a block the user didn't edit is written back with its original text,
// so the file keeps its bytes, line endings, final newline and BOM. An edited or new block is
// written by Milkdown's serialiser in the fixed style below. Where the original marker of a list,
// emphasis or heading is known, Milkdown keeps it; the fixed style applies to new content.

/** The fixed style for new and edited content (KIMP-018 DR-GN-02.1), as remark-stringify options. */
export const markdownStyle = {
  bullet: '-',
  bulletOrdered: '.',
  emphasis: '*',
  strong: '*',
  fence: '`',
  fences: true,
  rule: '-',
  ruleRepetition: 3,
  ruleSpaces: false,
  setext: false,
  closeAtx: false,
  listItemIndent: 'one',
  incrementListMarker: true,
} as const

/** Compact tables: `| a | b |` with no padding to align columns. */
export const tableStyle = { tablePipeAlign: false } as const

/**
 * New table cells have no alignment, written `| - |` like the repository's tables (KIMP-011
 * FR-TA-003). Milkdown's cells default to left (`| :- |`). A cell read from Markdown keeps the
 * alignment its column has, none included.
 */
function noAlignmentByDefault(editor: Editor) {
  for (const schema of [tableCellSchema, tableHeaderSchema]) {
    editor.config((ctx) =>
      ctx.update(schema.key, (prev) => (schemaCtx) => {
        const spec = prev(schemaCtx)
        return {
          ...spec,
          attrs: {
            ...spec.attrs,
            alignment: {
              default: null,
              validate: (value: unknown) => value === null || typeof value === 'string',
            },
          },
          parseDOM: spec.parseDOM?.map((rule) => ({
            ...rule,
            getAttrs: (dom: HTMLElement) => {
              const attrs = typeof rule.getAttrs === 'function' ? rule.getAttrs(dom) : rule.attrs
              return attrs === false ? false : { ...attrs, alignment: dom.style.textAlign || null }
            },
          })),
        }
      }),
    )
  }
}

/**
 * Code blocks keep their whole info string (KIMP-014 DR-CB-02.2). Milkdown's code block holds only
 * the language, so an edited ```` ```ts title="a.ts" ```` lost ` title="a.ts"`. The rest of the
 * info string (remark's `meta`) is kept in a `meta` attribute and written back after the language.
 */
function keepInfoString(editor: Editor) {
  editor.config((ctx) =>
    ctx.update(codeBlockSchema.key, (prev) => (schemaCtx) => {
      const spec = prev(schemaCtx)
      return {
        ...spec,
        attrs: { ...spec.attrs, meta: { default: '', validate: 'string' } },
        parseDOM: spec.parseDOM?.map((rule) => ({
          ...rule,
          getAttrs: (dom: HTMLElement) => {
            const attrs = typeof rule.getAttrs === 'function' ? rule.getAttrs(dom) : rule.attrs
            return attrs === false ? false : { ...attrs, meta: dom.dataset.meta ?? '' }
          },
        })),
        toDOM: (node) => {
          const dom = spec.toDOM!(node) as [string, Record<string, string>, ...unknown[]]
          const [tag, attrs, ...rest] = dom
          return [
            tag,
            node.attrs.meta ? { ...attrs, 'data-meta': node.attrs.meta } : attrs,
            ...rest,
          ]
        },
        parseMarkdown: {
          match: spec.parseMarkdown.match,
          runner: (state, node, type) => {
            state.openNode(type, { language: node.lang ?? '', meta: node.meta ?? '' })
            if (node.value) state.addText(node.value as string)
            state.closeNode()
          },
        },
        toMarkdown: {
          match: spec.toMarkdown.match,
          runner: (state, node) => {
            state.addNode('code', undefined, node.content.firstChild?.text ?? '', {
              lang: node.attrs.language,
              meta: node.attrs.meta || undefined,
            })
          },
        },
      }
    }),
  )
}

/** Applies Kimeru-MarkDown's Markdown configuration to a Milkdown editor before it's created. */
export function configureMarkdown(editor: Editor): Editor {
  noAlignmentByDefault(editor)
  keepInfoString(editor)
  return editor.config((ctx) => {
    ctx.set(preserveSourceCtx, true)
    ctx.update(remarkGFMPlugin.options.key, (prev) => ({ ...prev, ...tableStyle }))
    ctx.update(remarkStringifyOptionsCtx, (prev) => {
      const text = prev.handlers?.text
      return {
        ...prev,
        ...markdownStyle,
        handlers: {
          ...prev.handlers,
          text: (node, parent, state, info) => {
            const output = text ? text(node, parent, state, info) : state.safe(node.value, info)
            return keepLiterals(output, node.value ?? '', state.stack.includes('blockquote'))
          },
        },
      }
    })
  })
}

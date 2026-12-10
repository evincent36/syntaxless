import { type Editor, preserveSourceCtx, remarkStringifyOptionsCtx } from '@milkdown/kit/core'
import { remarkGFMPlugin } from '@milkdown/kit/preset/gfm'
import { keepLiterals } from './keep-literals'

// The one place that configures how KimeruMD reads and writes Markdown (KIMP-018 DR-GN-02.2).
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

/** Applies KimeruMD's Markdown configuration to a Milkdown editor before it's created. */
export function configureMarkdown(editor: Editor): Editor {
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

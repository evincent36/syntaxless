import { editorViewCtx } from '@milkdown/kit/core'
import { describe, expect, it, vi } from 'vitest'
import { replaceLines, variants, withDocument } from './test-helpers'
import type { OpenDocument } from './test-helpers'

// Mermaid blocks (KIMP-037 DR-MM-02.2): drawing the diagram never changes the source, so a file
// with Mermaid blocks saves unchanged, and editing one block rewrites only that block. jsdom can't
// lay out SVG, so Mermaid is replaced; the preview it would draw is irrelevant to the Markdown.

vi.mock('mermaid', () => ({
  default: {
    initialize: () => undefined,
    render: async () => ({ svg: '<svg></svg>' }),
  },
}))

const FLOW = ['```mermaid', 'graph TD', '  A[Start] --> B{Is it?}', '  B -- Yes --> C[OK]', '```']
// A syntax error, a tilde fence and `%%` comments, all kept as typed.
const BROKEN = ['~~~mermaid', '%% a comment', 'graph TD', '  A -- oops', '~~~']
const SEQUENCE = ['```mermaid', 'sequenceDiagram', '    Alice->>Bob: Hi *there*', '```']

const DOC = [
  'Intro paragraph.',
  '',
  ...FLOW,
  '',
  'Between.',
  '',
  ...BROKEN,
  '',
  ...SEQUENCE,
  '',
  'Last paragraph.',
  '',
].join('\n')

/** Types `text` at the end of code block `index`'s content. */
function appendToBlock(opened: OpenDocument, index: number, text: string) {
  const ends: number[] = []
  opened.doc().forEach((node, offset) => {
    if (node.type.name === 'code_block') ends.push(offset + node.nodeSize - 1)
  })
  opened.crepe.editor.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    view.dispatch(view.state.tr.insertText(text, ends[index]))
  })
}

describe('Mermaid blocks (KIMP-037)', () => {
  it.each(Object.entries(variants))(
    'saves a file of Mermaid blocks unchanged: %s (DR-MM-02.2)',
    async (_, variant) => {
      const text = variant(DOC)
      await withDocument(text, ({ save }) => expect(save()).toBe(text))
    },
  )

  it('reads each as a code block with the language mermaid and its source', async () => {
    await withDocument(DOC, (opened) => {
      const blocks: string[][] = []
      opened.doc().forEach((node) => {
        if (node.type.name === 'code_block') blocks.push([node.attrs.language, node.textContent])
      })
      expect(blocks).toEqual([
        ['mermaid', FLOW.slice(1, -1).join('\n')],
        ['mermaid', BROKEN.slice(1, -1).join('\n')],
        ['mermaid', SEQUENCE.slice(1, -1).join('\n')],
      ])
    })
  })

  it('editing a diagram rewrites only its block (DR-MM-02.2)', async () => {
    await withDocument(DOC, (opened) => {
      appendToBlock(opened, 0, '\n  C --> D')
      expect(opened.save()).toBe(
        replaceLines(DOC, FLOW.join('\n'), [...FLOW.slice(0, -1), '  C --> D', '```'].join('\n')),
      )
    })
  })

  it('editing a broken diagram keeps its text, written with backtick fences (DR-MM-02.2)', async () => {
    await withDocument(DOC, (opened) => {
      appendToBlock(opened, 1, ' B')
      expect(opened.save()).toBe(
        replaceLines(
          DOC,
          BROKEN.join('\n'),
          ['```mermaid', '%% a comment', 'graph TD', '  A -- oops B', '```'].join('\n'),
        ),
      )
    })
  })
})

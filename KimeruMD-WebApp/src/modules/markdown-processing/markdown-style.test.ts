import { editorViewCtx, schemaCtx } from '@milkdown/kit/core'
import { describe, expect, it } from 'vitest'
import { withDocument } from './test-helpers'

// KIMP-018 DR-GN-02.1 / 02.2 / 02.3, KIMP-028 DR-MD-03.3: new content, which has no source text
// and no original markers, is written in Kimeru-MarkDown's fixed style.

const text = (value: string, marks?: { type: string; attrs?: object }[]) => ({
  type: 'text',
  text: value,
  marks,
})
const paragraph = (...content: object[]) => ({ type: 'paragraph', content })
const item = (value: string) => ({ type: 'list_item', content: [paragraph(text(value))] })
const longLine = 'A long paragraph that goes on '.repeat(8).trim() + '.'

const newContent = [
  { type: 'heading', attrs: { level: 2 }, content: [text('Heading')] },
  paragraph(
    text('bold', [{ type: 'strong' }]),
    text(' '),
    text('italic', [{ type: 'emphasis' }]),
    text(' '),
    text('strike', [{ type: 'strike_through' }]),
    text(' '),
    text('code', [{ type: 'inlineCode' }]),
    text(' '),
    text('link', [{ type: 'link', attrs: { href: 'https://example.com' } }]),
    text(' *literal*'),
  ),
  { type: 'bullet_list', content: [item('a'), item('b')] },
  { type: 'ordered_list', content: [item('one'), item('two'), item('three')] },
  { type: 'code_block', attrs: { language: 'ts' }, content: [text('a ``` b')] },
  { type: 'hr' },
  {
    type: 'table',
    content: [
      {
        type: 'table_header_row',
        content: [
          { type: 'table_header', content: [paragraph(text('a'))] },
          { type: 'table_header', content: [paragraph(text('b'))] },
        ],
      },
      {
        type: 'table_row',
        content: [
          { type: 'table_cell', content: [paragraph(text('1'))] },
          { type: 'table_cell', content: [paragraph(text('2'))] },
        ],
      },
    ],
  },
  { type: 'blockquote', content: [paragraph(text('quote'))] },
  { type: 'image-block', attrs: { src: 'pic.png', alt: 'alt' } },
  paragraph(text(longLine)),
]

describe('fixed Markdown style', () => {
  it('writes every element of new content in the fixed style', async () => {
    const saved = await withDocument('', ({ crepe, save }) => {
      crepe.editor.action((ctx) => {
        const schema = ctx.get(schemaCtx)
        const view = ctx.get(editorViewCtx)
        const doc = schema.nodeFromJSON({ type: 'doc', content: newContent })
        doc.check()
        view.dispatch(view.state.tr.replaceWith(0, view.state.doc.content.size, doc.content))
      })
      return save()
    })
    expect(saved).toBe(
      [
        '## Heading',
        '**bold** *italic* ~~strike~~ `code` [link](https://example.com) \\*literal\\*',
        '- a\n- b',
        '1. one\n2. two\n3. three',
        '````ts\na ``` b\n````',
        '---',
        // A new table's columns have no alignment (KIMP-011 FR-TA-003).
        '| a | b |\n| - | - |\n| 1 | 2 |',
        '> quote',
        '![alt](pic.png)',
        longLine, // not wrapped (DR-GN-02.3)
      ].join('\n\n') + '\n',
    )
  })
})

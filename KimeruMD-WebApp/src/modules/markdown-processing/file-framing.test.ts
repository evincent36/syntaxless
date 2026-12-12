// The file's framing when every block is edited (KIMP-028 DR-MD-02.1): Milkdown's preserveSource
// has nothing to reuse then, and the document is serialised fresh. See file-framing.ts.

import { describe, expect, it } from 'vitest'
import { keepFileFraming } from './file-framing'
import { blockEnds, select, typeText, variants, withDocument } from './test-helpers'

describe('keepFileFraming', () => {
  it('puts back CRLF, the BOM and blank lines at both ends', () => {
    expect(keepFileFraming('﻿\r\n# A\r\n\r\nB.\r\n\r\n', '# A1\n\nB.2\n')).toBe(
      '﻿\r\n# A1\r\n\r\nB.2\r\n\r\n',
    )
  })

  it('keeps a missing final newline missing', () => {
    expect(keepFileFraming('# A\n\nB.', '# A1\n\nB.2\n')).toBe('# A1\n\nB.2')
  })

  it('changes nothing preserveSource already framed', () => {
    const text = '\n# A1\r\n\r\nB.\r\n'
    expect(keepFileFraming('\n# A\r\n\r\nB.\r\n', text)).toBe(text)
  })

  it('leaves a new or emptied document as the editor wrote it', () => {
    expect(keepFileFraming('', 'New text\n')).toBe('New text\n')
    expect(keepFileFraming('# A\r\n', '')).toBe('')
  })
})

describe('editing every block keeps the file’s framing (KIMP-028 DR-MD-02.1)', () => {
  const documents: Record<string, string> = {
    'one paragraph': 'Only text.\n',
    'heading and paragraph': '# A\n\nB.\n',
    'blank lines before and after': '\n\n# A\n\nB.\n\n\n',
    'after frontmatter': '---\ntitle: x\n---\n\n# A\n\nB.\n',
  }

  describe.each(Object.entries(documents))('%s', (_, document) => {
    it.each(Object.entries(variants))('%s', async (_, variant) => {
      const text = variant(document)
      await withDocument(text, (opened) => {
        // From the last block back, so earlier positions stay put.
        for (const end of blockEnds(opened.doc()).reverse()) {
          if (end === null) continue
          select(opened, end)
          typeText(opened, '!')
        }
        const expected = text.replace(/(\S)(\r?\n|$)/g, (line, last: string, eol: string) =>
          // `---` and `title: x` are frontmatter, not blocks.
          /^(-|x)$/.test(last) ? line : `${last}!${eol}`,
        )
        expect(opened.save()).toBe(expected)
      })
    })
  })
})

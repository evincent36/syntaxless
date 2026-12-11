import { editorViewCtx } from '@milkdown/kit/core'
import { describe, expect, it } from 'vitest'
import { cursorAt, press, replaceLines, typeText, variants, withDocument } from './test-helpers'
import type { OpenDocument } from './test-helpers'

// Code blocks (KIMP-014) and highlighting (KIMP-036): content and info string saved exactly, an
// edited block rewritten with backtick fences, new blocks from the keyboard, and a language change
// that keeps the rest of the info string. Each save is compared in full, so lines outside the
// edited block are checked too.

const META = ['```ts title="a.ts" {1,3}', 'const a = 1', '```']
// A tab, trailing spaces, Markdown characters, HTML and blank lines at the end of the content.
const EXACT = ['```make', 'all:', '\techo "a\\*b" <br> _x_ [y]  ', '', '', '```']
const TILDE = ['~~~bash', 'ls -la', '~~~']
const INDENTED = ['    indented code', '      more', '', '    after a blank line']
const NESTED = ['````md', '```js', 'x', '```', '````']
const PLAIN = ['```', 'plain text', '```']
const UNKNOWN = ['```not-a-language', 'kept as is', '```']

/** Every language KIMP-036 FR-SH-001 and FR-SH-004 name, each in a block of its own. */
const highlightedLanguages = [
  'bash',
  'sh',
  'powershell',
  'ps1',
  'pwsh',
  'ts',
  'tsx',
  'js',
  'json',
  'yaml',
  'yml',
  'csharp',
  'cs',
  'md',
  'html',
  'css',
  'sql',
  'xml',
]
const LANGUAGES = highlightedLanguages.flatMap((lang) => [
  '```' + lang,
  `sample in ${lang} <a href="x">*not emphasis*</a> \\ $HOME`,
  '```',
  '',
])

const BLOCKS = [META, EXACT, TILDE, INDENTED, NESTED, PLAIN, UNKNOWN]
const DOC = [
  'Intro paragraph.',
  '',
  ...BLOCKS.flatMap((block) => [...block, '', 'Between.', '']),
  ...LANGUAGES,
  'Last paragraph.',
  '',
].join('\n')

/** The positions just inside each code block, in document order. */
function codeBlocks(opened: OpenDocument) {
  const found: { pos: number; end: number }[] = []
  opened.doc().forEach((node, offset) => {
    if (node.type.name === 'code_block')
      found.push({ pos: offset, end: offset + node.nodeSize - 1 })
  })
  return found
}

/** Types `text` at the end of code block `index`'s content. */
function appendToBlock(opened: OpenDocument, index: number, text: string) {
  const { end } = codeBlocks(opened)[index]
  opened.crepe.editor.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    view.dispatch(view.state.tr.insertText(text, end))
  })
}

const withBlock = (block: string[], lines: string[]) =>
  replaceLines(DOC, block.join('\n'), lines.join('\n'))

describe('code blocks (KIMP-014, KIMP-036)', () => {
  it.each(Object.entries(variants))(
    'saves a file of code blocks unchanged: %s (DR-CB-02.1, DR-SH-02.1)',
    async (_, variant) => {
      const text = variant(DOC)
      await withDocument(text, ({ save }) => expect(save()).toBe(text))
    },
  )

  it('reads every block as a code block with its language and the rest of the info string', async () => {
    await withDocument(DOC, (opened) => {
      const blocks: { language: string; meta: string; text: string }[] = []
      opened.doc().forEach((node) => {
        if (node.type.name === 'code_block') {
          blocks.push({
            language: node.attrs.language,
            meta: node.attrs.meta,
            text: node.textContent,
          })
        }
      })
      expect(blocks.slice(0, 7)).toEqual([
        { language: 'ts', meta: 'title="a.ts" {1,3}', text: 'const a = 1' },
        { language: 'make', meta: '', text: 'all:\n\techo "a\\*b" <br> _x_ [y]  \n\n' },
        { language: 'bash', meta: '', text: 'ls -la' },
        { language: '', meta: '', text: 'indented code\n  more\n\nafter a blank line' },
        { language: 'md', meta: '', text: '```js\nx\n```' },
        { language: '', meta: '', text: 'plain text' },
        { language: 'not-a-language', meta: '', text: 'kept as is' },
      ])
      expect(blocks.slice(7).map((block) => block.language)).toEqual(highlightedLanguages)
    })
  })

  it('editing a block keeps the whole info string (DR-CB-02.2, OQ-07)', async () => {
    await withDocument(DOC, (opened) => {
      appendToBlock(opened, 0, '2')
      expect(opened.save()).toBe(
        withBlock(META, ['```ts title="a.ts" {1,3}', 'const a = 12', '```']),
      )
    })
  })

  it('editing a block saves its content byte for byte (DR-CB-02.1)', async () => {
    await withDocument(DOC, (opened) => {
      appendToBlock(opened, 1, 'x')
      expect(opened.save()).toBe(
        withBlock(EXACT, ['```make', 'all:', '\techo "a\\*b" <br> _x_ [y]  ', '', 'x', '```']),
      )
    })
  })

  it('an edited tilde fence is written with backticks (DR-CB-02.2)', async () => {
    await withDocument(DOC, (opened) => {
      appendToBlock(opened, 2, ' ~')
      expect(opened.save()).toBe(withBlock(TILDE, ['```bash', 'ls -la ~', '```']))
    })
  })

  it('an edited indented block becomes fenced with its content unchanged (DR-CB-02.3)', async () => {
    await withDocument(DOC, (opened) => {
      appendToBlock(opened, 3, '!')
      expect(opened.save()).toBe(
        withBlock(INDENTED, ['```', 'indented code', '  more', '', 'after a blank line!', '```']),
      )
    })
  })

  it('a block containing three backticks keeps a longer fence (DR-CB-02.4)', async () => {
    await withDocument(DOC, (opened) => {
      appendToBlock(opened, 4, '\n```')
      expect(opened.save()).toBe(withBlock(NESTED, ['````md', '```js', 'x', '```', '```', '````']))
    })
  })

  it('typing three backticks into a new block gets a four-backtick fence (DR-CB-02.4)', async () => {
    await withDocument(DOC, (opened) => {
      appendToBlock(opened, 5, '\n```')
      expect(opened.save()).toBe(withBlock(PLAIN, ['````', 'plain text', '```', '````']))
    })
  })

  it('a block with an unknown language keeps it (FR-SH-002)', async () => {
    await withDocument(DOC, (opened) => {
      appendToBlock(opened, 6, '.')
      expect(opened.save()).toBe(withBlock(UNKNOWN, ['```not-a-language', 'kept as is.', '```']))
    })
  })

  it('editing a block in each highlighted language changes only its own line (FR-SH-003)', async () => {
    for (const [index, lang] of highlightedLanguages.entries()) {
      await withDocument(DOC, (opened) => {
        appendToBlock(opened, 7 + index, '!')
        const line = `sample in ${lang} <a href="x">*not emphasis*</a> \\ $HOME`
        const block = ['```' + lang, line, '```']
        expect(opened.save()).toBe(withBlock(block, ['```' + lang, line + '!', '```']))
      })
    }
  })

  it('changing the language keeps the rest of the info string (FR-CB-004)', async () => {
    await withDocument(DOC, (opened) => {
      const { pos } = codeBlocks(opened)[0]
      // As Crepe's picker sets it.
      opened.crepe.editor.action((ctx) => {
        const view = ctx.get(editorViewCtx)
        view.dispatch(view.state.tr.setNodeAttribute(pos, 'language', 'tsx'))
      })
      expect(opened.save()).toBe(
        withBlock(META, ['```tsx title="a.ts" {1,3}', 'const a = 1', '```']),
      )
    })
  })

  describe('inserting a code block (DR-CB-01.1)', () => {
    const PARAS = 'First.\n\nSecond.\n'

    it('Ctrl+Alt+C turns the current paragraph into a code block', async () => {
      await withDocument(PARAS, (opened) => {
        cursorAt(opened, 1)
        expect(press(opened, 'c', { ctrl: true, alt: true })).toBe(true)
        expect(opened.save()).toBe('First.\n\n```\nSecond.\n```\n')
      })
    })

    it('three backticks and Enter make an empty code block', async () => {
      await withDocument(PARAS, (opened) => {
        cursorAt(opened, 0)
        press(opened, 'Enter')
        typeText(opened, '```')
        expect(press(opened, 'Enter')).toBe(true)
        typeText(opened, 'npm run dev')
        expect(opened.save()).toBe('First.\n\n```\nnpm run dev\n```\n\nSecond.\n')
      })
    })

    it('three backticks, a language and a space make a code block in that language', async () => {
      await withDocument(PARAS, (opened) => {
        cursorAt(opened, 0)
        press(opened, 'Enter')
        typeText(opened, '```ts ')
        typeText(opened, 'let x')
        expect(opened.save()).toBe('First.\n\n```ts\nlet x\n```\n\nSecond.\n')
      })
    })
  })
})

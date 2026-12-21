import { describe, expect, it } from 'vitest'
import { cursorAt, press, replaceLines, typeText, withDocument } from './test-helpers'

// Blockquotes and horizontal rules (KIMP-015): Milkdown's blockquote keymap and input rule,
// Kimeru-MarkDown's rule input rule (rule-input-rule.ts), and a save that changes only what was edited.

const DOC = [
  'Intro paragraph.',
  '',
  '> Quote line.',
  '>',
  '> > Nested quote.',
  '>',
  '> - item',
  '>',
  '> ```js',
  '> const a = 1',
  '> ```',
  '',
  '> [!NOTE]',
  '> Alert body.',
  '',
  '***',
  '',
  'Between rules.',
  '',
  '___',
  '',
  'Last paragraph.',
  '',
].join('\n')

const types = (opened: { doc: () => import('@milkdown/kit/prose/model').Node }) =>
  opened.doc().content.content.map((node) => node.type.name)

describe('blockquotes (HLR-BQ-01)', () => {
  it('hold nested quotes, lists and code, and save unchanged (DR-BQ-01.1)', async () => {
    await withDocument(DOC, (opened) => {
      const quote = opened.doc().child(1)
      expect(quote.type.name).toBe('blockquote')
      expect(quote.content.content.map((node) => node.type.name)).toEqual([
        'paragraph',
        'blockquote',
        'bullet_list',
        'code_block',
      ])
      expect(opened.save()).toBe(DOC)
    })
  })

  it('Ctrl+Shift+B wraps the current block in a blockquote (DR-BQ-01.2)', async () => {
    await withDocument(DOC, (opened) => {
      cursorAt(opened, 0)
      expect(press(opened, 'B', { ctrl: true, shift: true })).toBe(true)
      expect(opened.doc().child(0).type.name).toBe('blockquote')
      expect(opened.save()).toBe(replaceLines(DOC, 'Intro paragraph.', '> Intro paragraph.'))
    })
  })

  it('typing > and a space starts a blockquote, and Enter on an empty last line leaves it (DR-BQ-01.2, DR-BQ-01.3)', async () => {
    await withDocument(DOC, (opened) => {
      cursorAt(opened, 6)
      press(opened, 'Enter')
      typeText(opened, '> quoted')
      press(opened, 'Enter')
      typeText(opened, 'second')
      press(opened, 'Enter')
      press(opened, 'Enter')
      typeText(opened, 'after')
      expect(types(opened).slice(7, 9)).toEqual(['blockquote', 'paragraph'])
      expect(opened.doc().child(8).textContent).toBe('after')
      expect(opened.save()).toBe(DOC + '\n> quoted\n>\n> second\n\nafter\n')
    })
  })

  it('a GitHub alert keeps its marker when the quote is edited (DR-BQ-01.4)', async () => {
    await withDocument(DOC, (opened) => {
      const alert = opened.doc().child(2)
      expect(alert.type.name).toBe('blockquote')
      expect(alert.textContent).toContain('[!NOTE]')
      cursorAt(opened, 2)
      typeText(opened, ' More.')
      expect(opened.save()).toBe(replaceLines(DOC, '> Alert body.', '> Alert body. More.'))
    })
  })

  it('editing a nested quote changes only its line', async () => {
    await withDocument(DOC, (opened) => {
      cursorAt(opened, 1)
      typeText(opened, '!')
      expect(opened.save()).toBe(replaceLines(DOC, '> const a = 1', '> const a = 1!'))
    })
  })
})

describe('horizontal rules (HLR-BQ-02)', () => {
  it('are read from ---, *** and ___, and other rule syntax is kept (DR-BQ-02.2)', async () => {
    await withDocument(DOC, (opened) => {
      expect(types(opened)).toEqual([
        'paragraph',
        'blockquote',
        'blockquote',
        'hr',
        'paragraph',
        'hr',
        'paragraph',
      ])
      cursorAt(opened, 4)
      typeText(opened, '!')
      expect(opened.save()).toBe(replaceLines(DOC, 'Between rules.', 'Between rules.!'))
    })
  })

  for (const marker of ['---', '*** ', '___ ']) {
    it(`typing ${marker.trim()} in an empty paragraph inserts a rule, written as --- (DR-BQ-02.1, DR-BQ-02.2)`, async () => {
      await withDocument(DOC, (opened) => {
        cursorAt(opened, 4)
        press(opened, 'Enter')
        typeText(opened, marker)
        typeText(opened, 'Below.')
        expect(types(opened).slice(4, 8)).toEqual(['paragraph', 'hr', 'paragraph', 'hr'])
        expect(opened.save()).toBe(
          replaceLines(DOC, 'Between rules.\n', 'Between rules.\n\n---\n\nBelow.\n'),
        )
      })
    })
  }

  // Milkdown's own rule left the cursor in the next block, or lost the rule (rule-input-rule.ts).
  it('the cursor goes to a new paragraph below the rule, also at the end of the file', async () => {
    await withDocument('Text\n', (opened) => {
      cursorAt(opened, 0)
      press(opened, 'Enter')
      typeText(opened, '---')
      typeText(opened, 'Below.')
      expect(opened.save()).toBe('Text\n\n---\n\nBelow.\n')
    })
  })

  it('--- with text after the cursor, or after text, stays text', async () => {
    await withDocument('Text\n', (opened) => {
      cursorAt(opened, 0)
      typeText(opened, ' ---')
      expect(types(opened)).toEqual(['paragraph'])
    })
  })

  it('a rule typed under a line of text is not read as a setext heading (DR-BQ-02.3)', async () => {
    await withDocument('Text\n', (opened) => {
      cursorAt(opened, 0)
      press(opened, 'Enter')
      typeText(opened, '---')
      const saved = opened.save()
      expect(saved).toBe('Text\n\n---\n')
      const parsed = opened.parse(saved)
      expect(parsed.child(0).type.name).toBe('paragraph')
      expect(parsed.child(1).type.name).toBe('hr')
    })
  })

  it('typing --- inside a blockquote inserts the rule in the quote', async () => {
    await withDocument('> Quote.\n', (opened) => {
      cursorAt(opened, 0)
      press(opened, 'Enter')
      typeText(opened, '---')
      typeText(opened, 'More.')
      expect(opened.save()).toBe('> Quote.\n>\n> ---\n>\n> More.\n')
    })
  })
})

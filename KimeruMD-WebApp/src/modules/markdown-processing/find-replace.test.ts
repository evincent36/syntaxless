// Find and replace (KIMP-032): what's found in the text as displayed, and round-trips showing that
// a replacement changes only the blocks it touches and that Replace all is one undo step. The
// find bar is covered by document-editing/find-bar.test.tsx and tests/e2e/find-replace.spec.ts.

import { describe, expect, it } from 'vitest'
import { editorViewCtx } from '@milkdown/kit/core'
import type { EditorView } from '@milkdown/kit/prose/view'
import {
  expandReplacement,
  type FindQuery,
  findInDoc,
  findInText,
  findPattern,
  findStatus,
  replaceAllCommand,
  replaceCurrentCommand,
  searchCommand,
} from '@/modules/document-editing'
import { splitFrontmatter } from './frontmatter'
import { blockLines, fixtures, type OpenDocument, press, withDocument } from './test-helpers'

const query = (text: string, options: Partial<FindQuery> = {}): FindQuery => ({
  text,
  caseSensitive: false,
  wholeWord: false,
  regex: false,
  ...options,
})

const pattern = (q: FindQuery) => {
  const p = findPattern(q)
  if (!p || p === 'invalid') throw new Error('no pattern')
  return p
}

const texts = (text: string, q: FindQuery) =>
  findInText(text, pattern(q)).map((m) => text.slice(m.from, m.to))

const viewOf = (opened: OpenDocument) =>
  opened.crepe.editor.action((ctx) => ctx.get(editorViewCtx) as EditorView)

/** The displayed text of every match in the document. */
const found = (opened: OpenDocument, q: FindQuery) =>
  findInDoc(opened.doc(), pattern(q)).map((m) => {
    if (m.kind === 'html') {
      const value = String(opened.doc().nodeAt(m.from)!.attrs.value)
      return value.slice(m.start, m.end)
    }
    return opened.doc().textBetween(m.from, m.to)
  })

const replaceAll = (opened: OpenDocument, q: FindQuery, replacement: string) => {
  const view = viewOf(opened)
  searchCommand(view, q)
  return replaceAllCommand(view, replacement)
}

describe('matching (FR-FR-003, DR-FR-02.2)', () => {
  it('ignores case unless Match case is on', () => {
    expect(texts('Find find FIND', query('find'))).toEqual(['Find', 'find', 'FIND'])
    expect(texts('Find find FIND', query('find', { caseSensitive: true }))).toEqual(['find'])
  })

  it('matches whole words only when Whole word is on', () => {
    expect(texts('cat concat cat_s cat.', query('cat', { wholeWord: true }))).toEqual([
      'cat',
      'cat',
    ])
    expect(texts('cat concat', query('cat'))).toEqual(['cat', 'cat'])
  })

  it('takes the text literally unless Regular expression is on', () => {
    expect(texts('a.b axb (x)', query('a.b'))).toEqual(['a.b'])
    expect(texts('a.b axb (x)', query('a.b', { regex: true }))).toEqual(['a.b', 'axb'])
    expect(texts('a.b axb (x)', query('(x)'))).toEqual(['(x)'])
  })

  it('reports an invalid regular expression, and an empty query finds nothing', () => {
    expect(findPattern(query('a(', { regex: true }))).toBe('invalid')
    expect(findPattern(query('a('))).not.toBe('invalid')
    expect(findPattern(query(''))).toBeNull()
  })

  it('skips empty regular expression matches', () => {
    expect(texts('aa b a', query('a*', { regex: true }))).toEqual(['aa', 'a'])
  })

  it('expands $1, $& and $$ with regular expressions on, and nothing without', () => {
    const groups = ['2026-12-11', '2026', '12', '11']
    expect(expandReplacement('$3/$2/$1', groups, true)).toBe('11/12/2026')
    expect(expandReplacement('[$&] costs $$5', groups, true)).toBe('[2026-12-11] costs $5')
    // `$12` with three groups is `$1` then "2"; an unknown group is left as typed.
    expect(expandReplacement('$12 $9', ['ab', 'a'], true)).toBe('a2 $9')
    expect(expandReplacement('$1 $&', groups, false)).toBe('$1 $&')
  })
})

describe('find in the text as displayed (DR-FR-01.2, FR-FR-007)', () => {
  const text = [
    'Some **bold** text and a `code span`.',
    '',
    '```ts',
    'const bold = 1',
    '```',
    '',
    '<div>bold html</div>',
    '',
    'Inline <b>bold</b> html, an ![image](a.png) and a hard  ',
    'break.',
    '',
  ].join('\n')

  it('finds formatted text without its Markdown syntax', async () => {
    await withDocument(text, (opened) => {
      expect(found(opened, query('**'))).toEqual([])
      expect(found(opened, query('bold text'))).toEqual(['bold text'])
      expect(found(opened, query('code span'))).toEqual(['code span'])
    })
  })

  it('searches code blocks and HTML shown raw too, in document order', async () => {
    await withDocument(text, (opened) => {
      const matches = findInDoc(opened.doc(), pattern(query('bold')))
      // Inline `<b>bold</b>` is two HTML tags around ordinary text.
      expect(matches.map((m) => m.kind)).toEqual(['text', 'code', 'html', 'text'])
      expect(found(opened, query('bold'))).toEqual(['bold', 'bold', 'bold', 'bold'])
      expect(found(opened, query('<b>'))).toEqual(['<b>'])
    })
  })

  it('doesn’t match across an image, a hard break or inline HTML', async () => {
    await withDocument(text, (opened) => {
      expect(found(opened, query('an  and', { regex: false }))).toEqual([])
      expect(found(opened, query('hard\\s+break', { regex: true }))).toEqual([])
      expect(found(opened, query('Inline .* html', { regex: true }))).toEqual([])
      expect(found(opened, query('html, an', { regex: false }))).toEqual(['html, an'])
    })
  })
})

describe('replace (HLR-FR-02)', () => {
  it('keeps the formatting of the matched text (FR-FR-005)', async () => {
    await withDocument('Some **bold** and [a link](x.md) here.\n', (opened) => {
      replaceAll(opened, query('old'), 'OLD')
      expect(opened.save()).toBe('Some **bOLD** and [a link](x.md) here.\n')
      replaceAll(opened, query('a link'), 'the link')
      expect(opened.save()).toBe('Some **bOLD** and [the link](x.md) here.\n')
    })
  })

  it('takes the formatting of the first character for a match that spans formatting (FR-FR-005)', async () => {
    await withDocument('Plain **bold** end.\n', (opened) => {
      replaceAll(opened, query('in bo'), 'X')
      expect(opened.save()).toBe('PlaX**ld** end.\n')
    })
  })

  it('replaces the current match and moves to the next one (FR-FR-004)', async () => {
    await withDocument('one two one two one\n', (opened) => {
      const view = viewOf(opened)
      searchCommand(view, query('one'))
      expect(findStatus(view.state)).toMatchObject({ count: 3, current: 0 })
      replaceCurrentCommand(view, 'one more')
      expect(opened.save()).toBe('one more two one two one\n')
      // The replacement itself matches, but the next match is the one after it.
      expect(findStatus(view.state)).toMatchObject({ count: 3, current: 1 })
      const { from, to } = view.state.selection
      expect(view.state.doc.textBetween(from, to)).toBe('one')
      expect(from).toBe(view.state.doc.textContent.indexOf('two one') + 1 + 4)
    })
  })

  it('wraps round to the first match after replacing the last (FR-FR-004)', async () => {
    await withDocument('a b a\n', (opened) => {
      const view = viewOf(opened)
      searchCommand(view, query('a'))
      replaceCurrentCommand(view, 'c')
      replaceCurrentCommand(view, 'c')
      expect(opened.save()).toBe('c b c\n')
      expect(findStatus(view.state)).toMatchObject({ count: 0, current: -1 })
    })
  })

  it('uses $1-style groups with regular expressions on (DR-FR-02.2)', async () => {
    await withDocument('Due 2026-12-11 and 2027-01-02.\n', (opened) => {
      replaceAll(opened, query('(\\d{4})-(\\d\\d)-(\\d\\d)', { regex: true }), '$3/$2/$1')
      expect(opened.save()).toBe('Due 11/12/2026 and 02/01/2027.\n')
    })
  })

  it('replaces in code blocks and HTML blocks', async () => {
    const text = '```ts\nconst old = old()\n```\n\n<div>old</div>\n'
    await withDocument(text, (opened) => {
      expect(replaceAll(opened, query('old'), 'new')).toBe(3)
      expect(opened.save()).toBe('```ts\nconst new = new()\n```\n\n<div>new</div>\n')
    })
  })

  it('Replace all is a single undo step (FR-FR-006)', async () => {
    const text = '# old\n\nold and old.\n\n- old item\n'
    await withDocument(text, (opened) => {
      replaceAll(opened, query('old'), 'new')
      expect(opened.save()).toBe('# new\n\nnew and new.\n\n- new item\n')
      expect(press(opened, 'z', { ctrl: true })).toBe(true)
      expect(opened.save()).toBe(text)
    })
  })

  it('does nothing in a read-only file (FR-FR-010)', async () => {
    await withDocument('old\n', (opened) => {
      opened.crepe.setReadonly(true)
      expect(replaceAll(opened, query('old'), 'new')).toBe(0)
      expect(opened.save()).toBe('old\n')
    })
  })

  it('changes only the blocks with matches (DR-FR-02.3)', async () => {
    const text = [
      '* star bullet',
      '* with __old__ text',
      '',
      '__untouched__ paragraph',
      '',
      'An old paragraph with __bold__',
      '',
      '| a | b |',
      '|---|---|',
      '| x | y |',
      '',
    ].join('\n')
    await withDocument(text, (opened) => {
      replaceAll(opened, query('old', { wholeWord: true }), 'new')
      // Only the replaced words change: the edited blocks keep their markers (KIMP-028).
      expect(opened.save()).toBe(text.replace('__old__', '__new__').replace('An old', 'An new'))
    })
  })

  describe.each(Object.entries(fixtures))('%s', (_, fixture) => {
    it('Replace all keeps every block without a match, and undo gives the file back (DR-FR-02.3, FR-FR-006)', async () => {
      const q = query('the', { wholeWord: true })
      const { body } = splitFrontmatter(fixture)
      await withDocument(fixture, (opened) => {
        const lines = body.split('\n')
        const untouched = blockLines(opened, body)
          .map((block) => lines.slice(block.start - 1, block.end).join('\n'))
          .filter((source) => !findInText(source, pattern(q)).length)
        expect(replaceAll(opened, q, 'THE')).toBeGreaterThan(0)
        const after = opened.save()
        expect(after).not.toMatch(/\bthe\b/)
        for (const source of untouched) expect(after).toContain(source)
        press(opened, 'z', { ctrl: true })
        expect(opened.save()).toBe(fixture)
      })
    })
  })
})

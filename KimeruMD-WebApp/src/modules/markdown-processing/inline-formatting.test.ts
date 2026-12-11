import { describe, expect, it } from 'vitest'
import { cursorAt, press, replaceLines, selectText, typeText, withDocument } from './test-helpers'

// Bold, italic, strikethrough and inline code (KIMP-009): Milkdown's keymap and input rules, and a
// save that changes only the edited block's lines.

const DOC = [
  'Plain words here.',
  '',
  'Has __strong__, _em_, ~single~ and `` a`b `` code.',
  '',
  'Code `**not bold**` stays literal.',
  '',
  'Last paragraph.',
  '',
].join('\n')

const ctrl = { ctrl: true }
const shortcuts = [
  { name: 'Ctrl+B bold', key: 'b', mods: ctrl, written: '**words**' },
  { name: 'Ctrl+I italic', key: 'i', mods: ctrl, written: '*words*' },
  {
    name: 'Ctrl+Alt+X strikethrough',
    key: 'x',
    mods: { ctrl: true, alt: true },
    written: '~~words~~',
  },
  { name: 'Ctrl+E inline code', key: 'e', mods: ctrl, written: '`words`' },
]

describe('shortcuts toggle a format on the selection (FR-IF-001, DR-IF-01.2)', () => {
  for (const { name, key, mods, written } of shortcuts) {
    it(`${name} formats the selection, and pressing it again removes it`, async () => {
      await withDocument(DOC, (opened) => {
        selectText(opened, 'words')
        expect(press(opened, key, mods)).toBe(true)
        expect(opened.save()).toBe(replaceLines(DOC, 'Plain words', `Plain ${written}`))
        press(opened, key, mods)
        expect(opened.save()).toBe(DOC)
      })
    })
  }

  it('with nothing selected, a format applies to the text typed next (OQ-03)', async () => {
    await withDocument(DOC, (opened) => {
      cursorAt(opened, 3)
      press(opened, 'b', ctrl)
      typeText(opened, ' bold')
      press(opened, 'b', ctrl)
      typeText(opened, ' plain')
      expect(opened.save()).toBe(
        replaceLines(DOC, 'Last paragraph.', 'Last paragraph. **bold** plain'),
      )
    })
  })
})

describe('combining formats (DR-IF-01.1)', () => {
  it('bold, italic and strikethrough combine', async () => {
    await withDocument(DOC, (opened) => {
      selectText(opened, 'words')
      press(opened, 'b', ctrl)
      press(opened, 'i', ctrl)
      press(opened, 'x', { ctrl: true, alt: true })
      const marks = opened
        .doc()
        .child(0)
        .child(1)
        .marks.map((mark) => mark.type.name)
      expect(marks.sort()).toEqual(['emphasis', 'strike_through', 'strong'])
      const saved = opened.save()
      expect(saved).toBe(replaceLines(DOC, 'Plain words', 'Plain ***~~words~~***'))
      expect(opened.parse(saved).child(0).child(1).marks).toHaveLength(3)
    })
  })

  it('inline code replaces the other formats, which do not apply inside it', async () => {
    await withDocument(DOC, (opened) => {
      selectText(opened, 'words')
      press(opened, 'b', ctrl)
      press(opened, 'e', ctrl)
      expect(opened.save()).toBe(replaceLines(DOC, 'Plain words', 'Plain `words`'))
    })
  })
})

describe('typing Markdown markers (FR-IF-002)', () => {
  it('converts **, *, ~~, ` and the _ forms as you type', async () => {
    await withDocument(DOC, (opened) => {
      cursorAt(opened, 3)
      typeText(opened, ' **b** *i* ~~s~~ `c` _u_ __uu__')
      const marks = (text: string) => {
        let found: string[] = []
        opened
          .doc()
          .child(3)
          .forEach((node) => {
            if (node.text === text) found = node.marks.map((mark) => mark.type.name)
          })
        return found
      }
      expect(marks('b')).toEqual(['strong'])
      expect(marks('i')).toEqual(['emphasis'])
      expect(marks('s')).toEqual(['strike_through'])
      expect(marks('c')).toEqual(['inlineCode'])
      expect(marks('u')).toEqual(['emphasis'])
      expect(marks('uu')).toEqual(['strong'])
      // The marker typed is the marker written (KIMP-018 DR-GN-02.1).
      expect(opened.save()).toBe(
        replaceLines(DOC, 'Last paragraph.', 'Last paragraph. **b** *i* ~~s~~ `c` _u_ __uu__'),
      )
    })
  })
})

describe('inline code is literal (DR-IF-01.3)', () => {
  it('Markdown characters inside inline code are text, not formatting', async () => {
    await withDocument(DOC, (opened) => {
      const code = opened.doc().child(2).child(1)
      expect(code.text).toBe('**not bold**')
      expect(code.marks.map((mark) => mark.type.name)).toEqual(['inlineCode'])
    })
  })

  it('editing the paragraph keeps the code text unescaped', async () => {
    await withDocument(DOC, (opened) => {
      cursorAt(opened, 2)
      typeText(opened, '!')
      expect(opened.save()).toBe(replaceLines(DOC, 'stays literal.', 'stays literal.!'))
    })
  })
})

describe('keeping existing inline syntax (HLR-IF-02)', () => {
  it('nothing changes when nothing is edited', async () => {
    await withDocument(DOC, (opened) => expect(opened.save()).toBe(DOC))
  })

  it('an edited paragraph keeps _ and __, and its text (DR-IF-02.1, DR-IF-02.2)', async () => {
    await withDocument(DOC, (opened) => {
      cursorAt(opened, 1)
      typeText(opened, '!')
      // Only the edited line changes. A single-tilde strikethrough is written in the fixed `~~`
      // form, and the code span loses the spaces remark strips anyway (DR-IF-02.3): both are
      // marker changes that keep the meaning (KIMP-028 DR-MD-01.2).
      const saved = opened.save()
      expect(saved).toBe(
        replaceLines(
          DOC,
          'Has __strong__, _em_, ~single~ and `` a`b `` code.',
          'Has __strong__, _em_, ~~single~~ and ``a`b`` code.!',
        ),
      )
      expect(opened.parse(saved).child(1).textContent).toBe(opened.doc().child(1).textContent)
    })
  })

  it('inline code with backticks is written with enough backticks (DR-IF-02.3)', async () => {
    for (const code of ['a`b', '`edge', 'two `` ticks']) {
      await withDocument('Text.\n', (opened) => {
        cursorAt(opened, 0)
        typeText(opened, ` ${code}`)
        selectText(opened, code)
        press(opened, 'e', ctrl)
        const saved = opened.save()
        const written = opened.parse(saved).child(0).child(1)
        expect(written.text).toBe(code)
        expect(written.marks.map((mark) => mark.type.name)).toEqual(['inlineCode'])
      })
    }
  })
})

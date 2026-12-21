import { editorViewCtx } from '@milkdown/kit/core'
import type { Node as ProseNode } from '@milkdown/kit/prose/model'
import { describe, expect, it } from 'vitest'
import {
  cursorAt,
  press,
  replaceLines,
  select,
  selectText,
  typeText,
  withDocument,
} from './test-helpers'
import type { OpenDocument } from './test-helpers'

// Lists (KIMP-010): Milkdown's list keymap and input rules, Kimeru-MarkDown's list-type commands and
// keys (list-commands.ts), and a save that changes only the edited list.

const DOC = [
  'Intro paragraph.',
  '',
  '* star one',
  '* star two',
  '',
  'After stars.',
  '',
  '3) three',
  '4) four',
  '',
  'After numbers.',
  '',
  '- loose one',
  '',
  '- loose two',
  '',
  'After loose.',
  '',
  '- [ ] todo',
  '- [x] done',
  '',
  'After tasks.',
  '',
  '1. outer',
  '   - inner a',
  '   - inner b',
  '2. second',
  '',
  'After nested.',
  '',
  '- para one',
  '',
  '  para two',
  '',
  '  ```js',
  '  code',
  '  ```',
  '',
  'Last paragraph.',
  '',
].join('\n')

const view = (opened: OpenDocument) => opened.crepe.editor.action((ctx) => ctx.get(editorViewCtx))

/** Puts the cursor just after `text`. */
function after(opened: OpenDocument, text: string) {
  selectText(opened, text)
  select(opened, view(opened).state.selection.to)
}

/** Puts the cursor just before `text`. */
function before(opened: OpenDocument, text: string) {
  selectText(opened, text)
  select(opened, view(opened).state.selection.from)
}

const shortcut = (opened: OpenDocument, key: '7' | '8' | '9') =>
  press(opened, key, { ctrl: true, shift: true })

describe('reading and saving lists (HLR-LS-01, HLR-LS-03)', () => {
  it('reads every kind of list and saves the file unchanged (DR-LS-01.4)', async () => {
    await withDocument(DOC, (opened) => {
      const types = opened.doc().content.content.map((node) => node.type.name)
      expect(types.filter((type) => type !== 'paragraph')).toEqual([
        'bullet_list',
        'ordered_list',
        'bullet_list',
        'bullet_list',
        'ordered_list',
        'bullet_list',
      ])
      const item = opened.doc().child(11).child(0)
      expect(item.content.content.map((node) => node.type.name)).toEqual([
        'paragraph',
        'paragraph',
        'code_block',
      ])
      expect(opened.doc().child(7).child(1).attrs.checked).toBe(true)
      expect(opened.save()).toBe(DOC)
    })
  })

  it('editing an item keeps *, the 1) delimiter and the start number (DR-LS-03.1, DR-LS-03.2)', async () => {
    await withDocument(DOC, (opened) => {
      after(opened, 'star two')
      typeText(opened, '!')
      after(opened, 'four')
      press(opened, 'Enter')
      typeText(opened, 'five')
      expect(opened.save()).toBe(
        replaceLines(
          replaceLines(DOC, '* star two\n', '* star two!\n'),
          '4) four\n',
          '4) four\n5) five\n',
        ),
      )
    })
  })

  it('a tight list stays tight and a loose list stays loose (DR-LS-03.3)', async () => {
    await withDocument(DOC, (opened) => {
      after(opened, 'loose two')
      press(opened, 'Enter')
      typeText(opened, 'loose three')
      after(opened, 'inner b')
      press(opened, 'Enter')
      typeText(opened, 'inner c')
      expect(opened.save()).toBe(
        replaceLines(
          replaceLines(DOC, '- loose two\n', '- loose two\n\n- loose three\n'),
          '   - inner b\n',
          '   - inner b\n   - inner c\n',
        ),
      )
    })
  })

  it('a numbered list is renumbered from its start number when an item is added (OQ-02)', async () => {
    await withDocument(DOC, (opened) => {
      after(opened, 'three')
      press(opened, 'Enter')
      typeText(opened, 'new')
      expect(opened.save()).toBe(
        replaceLines(DOC, '3) three\n4) four', '3) three\n4) new\n5) four'),
      )
    })
  })

  it('editing an item with several paragraphs and code changes only its line (DR-LS-01.4)', async () => {
    await withDocument(DOC, (opened) => {
      after(opened, 'para two')
      typeText(opened, '!')
      expect(opened.save()).toBe(replaceLines(DOC, '  para two\n', '  para two!\n'))
    })
  })
})

describe('creating lists (DR-LS-01.1)', () => {
  const cases = [
    { key: '8', marker: '- ', name: 'Ctrl+Shift+8 makes a bulleted list' },
    { key: '7', marker: '1. ', name: 'Ctrl+Shift+7 makes a numbered list' },
    { key: '9', marker: '- [ ] ', name: 'Ctrl+Shift+9 makes a task list' },
  ] as const
  for (const { key, marker, name } of cases) {
    it(`${name} (FR-LS-001)`, async () => {
      await withDocument(DOC, (opened) => {
        cursorAt(opened, 0)
        expect(shortcut(opened, key)).toBe(true)
        expect(opened.save()).toBe(
          replaceLines(DOC, 'Intro paragraph.', marker + 'Intro paragraph.'),
        )
      })
    })
  }

  it("Milkdown's Ctrl+Alt+8 and Ctrl+Alt+7 are unbound (OQ-03)", async () => {
    await withDocument(DOC, (opened) => {
      cursorAt(opened, 0)
      expect(press(opened, '8', { ctrl: true, alt: true })).toBe(false)
      expect(press(opened, '7', { ctrl: true, alt: true })).toBe(false)
      expect(opened.save()).toBe(DOC)
    })
  })

  const typed = [
    ['- ', '- item\n- next\n'],
    ['* ', '* item\n* next\n'],
    ['1. ', '1. item\n2. next\n'],
    ['- [ ] ', '- [ ] item\n- [ ] next\n'],
  ] as const
  for (const [marker, list] of typed) {
    it(`typing "${marker}" starts a list, and Enter on an empty item ends it (DR-LS-01.3)`, async () => {
      await withDocument('Text\n', (opened) => {
        cursorAt(opened, 0)
        press(opened, 'Enter')
        typeText(opened, marker + 'item')
        press(opened, 'Enter')
        typeText(opened, 'next')
        press(opened, 'Enter')
        press(opened, 'Enter')
        typeText(opened, 'after')
        expect(opened.save()).toBe(`Text\n\n${list}\nafter\n`)
      })
    })
  }

  it('Enter after a ticked task item starts an unticked one', async () => {
    await withDocument(DOC, (opened) => {
      after(opened, 'done')
      press(opened, 'Enter')
      typeText(opened, 'next')
      after(opened, 'todo')
      press(opened, 'Enter')
      typeText(opened, 'also')
      expect(opened.save()).toBe(
        replaceLines(
          DOC,
          '- [ ] todo\n- [x] done\n',
          '- [ ] todo\n- [ ] also\n- [x] done\n- [ ] next\n',
        ),
      )
    })
  })

  it('Enter in the middle of a ticked item keeps the first half ticked', async () => {
    await withDocument('- [x] done here\n', (opened) => {
      before(opened, 'here')
      press(opened, 'Enter')
      // The space before the split stays at the end of the first item.
      expect(opened.save()).toBe('- [x] done \n- [ ] here\n')
    })
  })
})

describe('task items (DR-LS-01.2)', () => {
  it('ticking and unticking an item writes [x] and [ ] on its line only', async () => {
    await withDocument(DOC, (opened) => {
      // Crepe's checkbox click sets the item's `checked`; the click itself is checked in lists.spec.ts.
      const v = view(opened)
      const list = opened.doc().child(7)
      let pos = 0
      opened.doc().forEach((node, offset) => {
        if (node === list) pos = offset
      })
      const todo = pos + 1
      const done = todo + list.child(0).nodeSize
      v.dispatch(
        v.state.tr
          .setNodeMarkup(todo, undefined, { ...list.child(0).attrs, checked: true })
          .setNodeMarkup(done, undefined, { ...list.child(1).attrs, checked: false }),
      )
      expect(opened.save()).toBe(
        replaceLines(DOC, '- [ ] todo\n- [x] done', '- [x] todo\n- [ ] done'),
      )
    })
  })
})

describe('Backspace at the start of an item (DR-LS-01.3)', () => {
  it('turns the first item into a paragraph', async () => {
    await withDocument(DOC, (opened) => {
      before(opened, 'star one')
      expect(press(opened, 'Backspace')).toBe(true)
      expect(opened.save()).toBe(
        replaceLines(DOC, '* star one\n* star two', 'star one\n\n* star two'),
      )
    })
  })

  it('turns a later item into a paragraph under the item above', async () => {
    await withDocument(DOC, (opened) => {
      before(opened, 'star two')
      expect(press(opened, 'Backspace')).toBe(true)
      expect(opened.save()).toBe(
        replaceLines(DOC, '* star one\n* star two', '* star one\n\n  star two'),
      )
    })
  })
})

describe('nesting (DR-LS-02.1)', () => {
  it('Tab indents an item one level and Shift+Tab outdents it', async () => {
    await withDocument(DOC, (opened) => {
      after(opened, 'star two')
      expect(press(opened, 'Tab')).toBe(true)
      expect(opened.save()).toBe(replaceLines(DOC, '* star two', '  * star two'))
      expect(press(opened, 'Tab', { shift: true })).toBe(true)
      expect(opened.save()).toBe(DOC)
    })
  })

  it('Shift+Tab moves a nested item out into the outer list', async () => {
    await withDocument(DOC, (opened) => {
      after(opened, 'inner b')
      press(opened, 'Tab', { shift: true })
      expect(opened.save()).toBe(
        replaceLines(DOC, '   - inner b\n2. second', '2. inner b\n3. second'),
      )
    })
  })
})

describe('switching list type (DR-LS-02.2)', () => {
  it('a bulleted list becomes numbered and back, keeping its items', async () => {
    await withDocument(DOC, (opened) => {
      after(opened, 'star two')
      shortcut(opened, '7')
      expect(opened.save()).toBe(
        replaceLines(DOC, '* star one\n* star two', '1. star one\n2. star two'),
      )
      shortcut(opened, '8')
      // The `*` marker doesn't survive the trip: the new list is written in the fixed style.
      expect(opened.save()).toBe(
        replaceLines(DOC, '* star one\n* star two', '- star one\n- star two'),
      )
    })
  })

  it('a bulleted list becomes a task list and back, keeping its marker', async () => {
    await withDocument(DOC, (opened) => {
      after(opened, 'star two')
      shortcut(opened, '9')
      expect(opened.save()).toBe(
        replaceLines(DOC, '* star one\n* star two', '* [ ] star one\n* [ ] star two'),
      )
      shortcut(opened, '8')
      expect(opened.save()).toBe(DOC)
    })
  })

  it('a task list becomes numbered, dropping its checkboxes, and a loose list stays loose', async () => {
    await withDocument(DOC, (opened) => {
      after(opened, 'done')
      shortcut(opened, '7')
      expect(opened.save()).toBe(replaceLines(DOC, '- [ ] todo\n- [x] done', '1. todo\n2. done'))
      after(opened, 'loose one')
      shortcut(opened, '9')
      expect(opened.save()).toBe(
        replaceLines(
          replaceLines(DOC, '- [ ] todo\n- [x] done', '1. todo\n2. done'),
          '- loose one\n\n- loose two',
          '- [ ] loose one\n\n- [ ] loose two',
        ),
      )
    })
  })

  it('a numbered list becomes bulleted and its nested list keeps its own type', async () => {
    await withDocument(DOC, (opened) => {
      after(opened, 'second')
      shortcut(opened, '8')
      expect(opened.save()).toBe(
        replaceLines(
          DOC,
          '1. outer\n   - inner a\n   - inner b\n2. second',
          '- outer\n  - inner a\n  - inner b\n- second',
        ),
      )
    })
  })

  it('in a nested list, only the nested list switches', async () => {
    await withDocument(DOC, (opened) => {
      after(opened, 'inner a')
      shortcut(opened, '9')
      expect(opened.save()).toBe(
        replaceLines(DOC, '   - inner a\n   - inner b', '   - [ ] inner a\n   - [ ] inner b'),
      )
    })
  })

  it("pressing the list's own type changes nothing (OQ-04)", async () => {
    await withDocument(DOC, (opened) => {
      after(opened, 'star two')
      expect(shortcut(opened, '8')).toBe(true)
      after(opened, 'four')
      expect(shortcut(opened, '7')).toBe(true)
      after(opened, 'done')
      expect(shortcut(opened, '9')).toBe(true)
      expect(opened.save()).toBe(DOC)
    })
  })

  // Two lists of the same kind side by side need different markers, or they read back as one.
  const adjacent = [
    ['- a\n- b\n\n1. c\n2. d\n', 'b', '7', '1) a\n2) b\n\n1. c\n2. d\n'],
    ['1. a\n2. b\n\n- c\n- d\n', 'b', '8', '* a\n* b\n\n- c\n- d\n'],
    ['* a\n\n1. b\n\n- c\n', 'b', '8', '* a\n\n+ b\n\n- c\n'],
    ['- a\n- b\n\nText\n', 'Text', '8', '- a\n- b\n\n* Text\n'],
  ] as const
  for (const [text, at, key, result] of adjacent) {
    it(`a list made next to a list of its kind takes the other marker, so its neighbour is unchanged (${JSON.stringify(text)})`, async () => {
      await withDocument(text, (opened) => {
        after(opened, at)
        shortcut(opened, key)
        const saved = opened.save()
        expect(saved).toBe(result)
        const lists = (doc: ProseNode) =>
          doc.content.content.filter((node) => node.type.name.endsWith('_list')).length
        expect(lists(opened.parse(saved))).toBe(lists(opened.doc()))
      })
    })
  }

  it('a switched list keeps its items when read back', async () => {
    await withDocument(DOC, (opened) => {
      after(opened, 'four')
      shortcut(opened, '9')
      const list = opened.parse(opened.save()).child(3)
      expect(list.type.name).toBe('bullet_list')
      expect(list.childCount).toBe(2)
      expect(list.textContent).toBe('threefour')
      expect(list.child(0).attrs.checked).toBe(false)
    })
  })
})

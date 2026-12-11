import { describe, expect, it } from 'vitest'
import { editorViewCtx } from '@milkdown/kit/core'
import { TextSelection } from '@milkdown/kit/prose/state'
import { blockEnds, type OpenDocument, withDocument } from './test-helpers'

// Headings and paragraphs (KIMP-008): Milkdown's keymap and input rule change the block type, and
// a save changes only the changed block's lines.

const DOC = [
  'Intro paragraph.',
  '',
  'Setext heading',
  '==============',
  '',
  '### Closed heading ###',
  '',
  'Spaces break  ',
  'and a backslash\\',
  'break.',
  '',
  'Last paragraph.',
  '',
].join('\n')

/** Puts the cursor at the end of top-level block `index`. */
function cursorAt(opened: OpenDocument, index: number) {
  const pos = blockEnds(opened.doc())[index]!
  opened.crepe.editor.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, pos)))
  })
}

/** Presses a key through the editor's keymaps, as the browser would. */
function press(
  opened: OpenDocument,
  key: string,
  mods: { ctrl?: boolean; alt?: boolean; shift?: boolean } = {},
) {
  return opened.crepe.editor.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    const event = new KeyboardEvent('keydown', {
      key,
      ctrlKey: !!mods.ctrl,
      altKey: !!mods.alt,
      shiftKey: !!mods.shift,
    })
    return view.someProp('handleKeyDown', (handle) => handle(view, event)) ?? false
  })
}

/** Types `text` at the cursor through the input rules, as the browser would. */
function typeText(opened: OpenDocument, text: string) {
  opened.crepe.editor.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    for (const char of text) {
      const { from, to } = view.state.selection
      const handled = view.someProp('handleTextInput', (handle) =>
        handle(view, from, to, char, () => view.state.tr.insertText(char, from, to)),
      )
      if (!handled) view.dispatch(view.state.tr.insertText(char, from, to))
    }
  })
}

const replaceLines = (text: string, from: string, to: string) => {
  expect(text).toContain(from)
  return text.replace(from, to)
}

describe('setting the block type with Ctrl+Alt+0 to 6 (FR-HD-002)', () => {
  for (const level of [1, 2, 3, 4, 5, 6]) {
    it(`Ctrl+Alt+${level} turns a paragraph into a level ${level} heading`, async () => {
      await withDocument(DOC, (opened) => {
        cursorAt(opened, 0)
        expect(press(opened, String(level), { ctrl: true, alt: true })).toBe(true)
        const heading = opened.doc().child(0)
        expect(heading.type.name).toBe('heading')
        expect(heading.attrs.level).toBe(level)
        expect(opened.save()).toBe(
          replaceLines(DOC, 'Intro paragraph.', `${'#'.repeat(level)} Intro paragraph.`),
        )
      })
    })
  }

  it('Ctrl+Alt+0 turns a heading into a paragraph', async () => {
    await withDocument(DOC, (opened) => {
      cursorAt(opened, 2)
      expect(press(opened, '0', { ctrl: true, alt: true })).toBe(true)
      expect(opened.doc().child(2).type.name).toBe('paragraph')
      expect(opened.save()).toBe(replaceLines(DOC, '### Closed heading ###', 'Closed heading'))
    })
  })

  it('changing a heading level keeps its text and writes it in ATX style (DR-HD-01.3)', async () => {
    await withDocument(DOC, (opened) => {
      cursorAt(opened, 1)
      press(opened, '2', { ctrl: true, alt: true })
      cursorAt(opened, 2)
      press(opened, '1', { ctrl: true, alt: true })
      expect(opened.save()).toBe(
        replaceLines(
          replaceLines(DOC, 'Setext heading\n==============', '## Setext heading'),
          '### Closed heading ###',
          '# Closed heading',
        ),
      )
    })
  })
})

describe('typing # to ###### and a space (FR-HD-003)', () => {
  for (const level of [1, 2, 3, 4, 5, 6]) {
    it(`${'#'.repeat(level)} and a space start a level ${level} heading`, async () => {
      await withDocument(DOC, (opened) => {
        cursorAt(opened, 4)
        press(opened, 'Enter')
        typeText(opened, `${'#'.repeat(level)} New`)
        const heading = opened.doc().child(5)
        expect(heading.type.name).toBe('heading')
        expect(heading.attrs.level).toBe(level)
        expect(heading.textContent).toBe('New')
        expect(opened.save()).toBe(DOC + `\n${'#'.repeat(level)} New\n`)
      })
    })
  }

  // Milkdown's own rule made a level 7 heading here, saved as `######` (see heading-input-rule.ts).
  it('seven #s stay text, as in CommonMark', async () => {
    await withDocument(DOC, (opened) => {
      cursorAt(opened, 4)
      press(opened, 'Enter')
      typeText(opened, '####### New')
      expect(opened.doc().child(5).type.name).toBe('paragraph')
      // remark escapes a `#` that starts a line; the text reads back the same.
      expect(opened.save()).toBe(DOC + '\n\\####### New\n')
      expect(opened.parse('\\####### New').firstChild!.textContent).toBe('####### New')
    })
  })

  it('# and a space at the start of a heading set its level', async () => {
    await withDocument(DOC, (opened) => {
      opened.crepe.editor.action((ctx) => {
        const view = ctx.get(editorViewCtx)
        const start = blockEnds(view.state.doc)[2]! - 'Closed heading'.length
        view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, start)))
      })
      typeText(opened, '## ')
      const heading = opened.doc().child(2)
      expect(heading.attrs.level).toBe(2)
      expect(heading.textContent).toBe('Closed heading')
    })
  })
})

describe('editing a heading (DR-HD-01.3)', () => {
  it('keeps the text of an edited setext heading and writes it in ATX style', async () => {
    await withDocument(DOC, (opened) => {
      cursorAt(opened, 1)
      typeText(opened, '!')
      expect(opened.save()).toBe(
        replaceLines(DOC, 'Setext heading\n==============', '# Setext heading!'),
      )
    })
  })

  it('drops the closing #s of an edited heading and keeps its text', async () => {
    await withDocument(DOC, (opened) => {
      cursorAt(opened, 2)
      typeText(opened, '!')
      expect(opened.save()).toBe(replaceLines(DOC, '### Closed heading ###', '### Closed heading!'))
    })
  })
})

describe('hard line breaks (DR-HD-01.2)', () => {
  it('shows both forms as line breaks and keeps them when nothing is edited', async () => {
    await withDocument(DOC, (opened) => {
      const breaks: string[] = []
      opened
        .doc()
        .child(3)
        .forEach((node) => breaks.push(node.type.name))
      expect(breaks.filter((name) => name === 'hardbreak')).toHaveLength(2)
      expect(opened.save()).toBe(DOC)
    })
  })

  it('Shift+Enter inserts a hard line break, saved as a backslash (FR-HD-001)', async () => {
    await withDocument(DOC, (opened) => {
      cursorAt(opened, 4)
      expect(press(opened, 'Enter', { shift: true })).toBe(true)
      typeText(opened, 'next line')
      const last = opened.doc().child(4)
      expect(last.type.name).toBe('paragraph')
      expect(last.child(1).type.name).toBe('hardbreak')
      expect(opened.save()).toBe(
        replaceLines(DOC, 'Last paragraph.\n', 'Last paragraph.\\\nnext line\n'),
      )
    })
  })

  it('keeps the breaks of an edited paragraph, in the fixed backslash form', async () => {
    await withDocument(DOC, (opened) => {
      cursorAt(opened, 3)
      typeText(opened, '!')
      expect(opened.save()).toBe(
        replaceLines(
          DOC,
          'Spaces break  \nand a backslash\\\nbreak.',
          'Spaces break\\\nand a backslash\\\nbreak.!',
        ),
      )
    })
  })
})

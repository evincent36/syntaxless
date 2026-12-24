// Empty paragraphs (KIMP-018 DR-GN-02.4): they're saved as nothing, only the usual blank line between
// blocks, and a `<br />` the user wrote in the file is kept (KIMP-023).
import { editorViewCtx } from '@milkdown/kit/core'
import { TextSelection } from '@milkdown/kit/prose/state'
import { describe, expect, it } from 'vitest'
import {
  cursorAt,
  fixtures,
  modelOf,
  type OpenDocument,
  press,
  selectText,
  typeText,
  variants,
  withDocument,
} from './test-helpers'

const DOC = ['# Title', '', 'First.', '', 'Second.', '', '* odd   style', '', 'Last.', ''].join(
  '\n',
)

/** What a save writes after `edit`, which must also read back and save as the same text. */
async function savedAfter(text: string, edit: (opened: OpenDocument) => void) {
  const saved = await withDocument(text, (opened) => {
    edit(opened)
    return opened.save()
  })
  await withDocument(saved, (opened) => expect(opened.save()).toBe(saved))
  return saved
}

function deleteSelection(opened: OpenDocument) {
  opened.crepe.editor.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    view.dispatch(view.state.tr.deleteSelection())
  })
}

const enter = (times: number) => (opened: OpenDocument) => {
  for (let i = 0; i < times; i++) press(opened, 'Enter')
}

describe('an empty paragraph is saved as nothing (DR-GN-02.4)', () => {
  for (const times of [1, 2, 3]) {
    it(`Enter pressed ${times}× between two blocks changes nothing`, async () => {
      const saved = await savedAfter(DOC, (opened) => {
        cursorAt(opened, 1)
        enter(times)(opened)
      })
      expect(saved).toBe(DOC)
    })
  }

  for (const [name, vary] of Object.entries(variants)) {
    it(`keeps the file's framing: ${name}`, async () => {
      const saved = await savedAfter(vary(DOC), (opened) => {
        cursorAt(opened, 1)
        enter(1)(opened)
      })
      expect(saved).toBe(vary(DOC))
    })
  }

  it('a paragraph whose text was deleted goes, and the other blocks keep their text', async () => {
    const saved = await savedAfter(DOC, (opened) => {
      selectText(opened, 'Second.')
      deleteSelection(opened)
    })
    expect(saved).toBe(DOC.replace('Second.\n\n', ''))
  })

  it('text typed after an empty paragraph is a normal new block', async () => {
    const saved = await savedAfter(DOC, (opened) => {
      cursorAt(opened, 1)
      enter(2)(opened)
      typeText(opened, 'New.')
    })
    expect(saved).toBe(DOC.replace('First.\n', 'First.\n\nNew.\n'))
  })

  it('at the end of the file', async () => {
    const saved = await savedAfter(DOC, (opened) => {
      cursorAt(opened, 4)
      enter(3)(opened)
    })
    expect(saved).toBe(DOC)
  })

  it('in a blockquote', async () => {
    const text = '> One.\n>\n> Two.\n\nAfter.\n'
    const saved = await savedAfter(text, (opened) => {
      selectText(opened, 'One.')
      deleteSelection(opened)
    })
    expect(saved).toBe('> Two.\n\nAfter.\n')
  })

  it('an emptied blockquote keeps its marker', async () => {
    const saved = await savedAfter('Before.\n\n> One.\n\nAfter.\n', (opened) => {
      selectText(opened, 'One.')
      deleteSelection(opened)
    })
    expect(saved).toBe('Before.\n\n>\n\nAfter.\n')
  })

  it('an empty list item keeps its marker', async () => {
    const text = '- one\n- two\n- three\n\nAfter.\n'
    const saved = await savedAfter(text, (opened) => {
      selectText(opened, 'two')
      deleteSelection(opened)
    })
    expect(saved).toBe('- one\n-\n- three\n\nAfter.\n')
  })

  it('an empty task item keeps its checkbox line', async () => {
    const text = '- [ ] one\n- [x] two\n\nAfter.\n'
    const saved = await withDocument(text, (opened) => {
      selectText(opened, 'one')
      deleteSelection(opened)
      return opened.save()
    })
    expect(saved).toBe('- [ ]  \n- [x] two\n\nAfter.\n')
  })

  it('leaving a list with Enter, between its items', async () => {
    const text = '- one\n- two\n\nAfter.\n'
    const saved = await savedAfter(text, (opened) => {
      selectText(opened, 'one')
      press(opened, 'ArrowRight')
      opened.crepe.editor.action((ctx) => {
        const view = ctx.get(editorViewCtx)
        view.dispatch(
          view.state.tr.setSelection(TextSelection.create(view.state.doc, view.state.selection.to)),
        )
      })
      enter(2)(opened)
    })
    // Two lists now: the second gets another marker, or they'd read back as one.
    expect(saved).toBe('- one\n\n* two\n\nAfter.\n')
  })
})

describe('a <br /> in the file is the user’s (KIMP-023)', () => {
  for (const br of ['<br />', '<br>', '<br/>', '<BR />']) {
    it(`${br} on its own line is kept, and shown as raw HTML`, async () => {
      const text = `First.\n\n${br}\n\nSecond.\n`
      await withDocument(text, (opened) => {
        expect(opened.save()).toBe(text)
        const html: string[] = []
        opened.doc().descendants((node) => {
          if (node.type.name === 'html') html.push(node.attrs.value as string)
        })
        expect(html).toEqual([br])
        // Editing the blocks around it, and every block, keeps it.
        cursorAt(opened, 0)
        typeText(opened, 'x')
        cursorAt(opened, 2)
        typeText(opened, 'y')
        expect(opened.save()).toBe(`First.x\n\n${br}\n\nSecond.y\n`)
      })
    })
  }

  it('in a table cell, a list item and a sentence', async () => {
    const text = [
      '| a | b |',
      '| - | - |',
      '| <br /> | one<br />two |',
      '',
      '- item',
      '- <br />',
      '',
      'Some<br />text.',
      '',
      'Last.',
      '',
    ].join('\n')
    await withDocument(text, (opened) => {
      selectText(opened, 'one')
      typeText(opened, 'ONE')
      selectText(opened, 'item')
      typeText(opened, 'ITEM')
      selectText(opened, 'Some')
      typeText(opened, 'SOME')
      expect(opened.save()).toBe(
        text.replace('one', 'ONE').replace('item', 'ITEM').replace('Some', 'SOME'),
      )
    })
  })

  it('every fixture with a <br /> between its blocks saves unchanged and reads back', async () => {
    for (const text of Object.values(fixtures)) {
      const withBr = `${text.trimEnd()}\n\n<br />\n\nEnd.\n`
      await withDocument(withBr, (opened) => {
        expect(opened.save()).toBe(withBr)
        expect(modelOf(opened.parse(opened.crepe.getMarkdown()))).toEqual(modelOf(opened.doc()))
      })
    }
  })
})

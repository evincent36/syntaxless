import { editorViewCtx } from '@milkdown/kit/core'
import { undoCommand } from '@milkdown/kit/plugin/history'
import { NodeSelection } from '@milkdown/kit/prose/state'
import { commandsCtx } from '@milkdown/kit/core'
import { describe, expect, it } from 'vitest'
import {
  deleteBlockCommand,
  editorCommandState,
  editingShortcuts,
  runEditorCommand,
} from '@/modules/document-editing'
import {
  fixtures,
  type OpenDocument,
  press,
  select,
  selectText,
  withDocument,
} from './test-helpers'

// Delete block (KIMP-041): removes the block the selection is in, and a save then loses only that
// block's lines and one separating blank line. Every other block keeps its original text, including
// a padded table the fixed style would otherwise rewrite (preserveSource).

const BLOCKS = {
  heading: ['# Title'],
  intro: ['Intro paragraph.'],
  padded: ['| Left    | Right |', '| :------ | ----: |', '| l1      |    r1 |'],
  compact: ['| a | b |', '|---|---|', '| 1 | 2 |'],
  image: ['![Tree view](tree_view.png)'],
  mermaid: ['```mermaid', 'graph TD', '  A --> B', '```'],
  code: ['```ts', 'const x = 1', '```'],
  rule: ['---'],
  comment: ['<!-- a comment -->'],
  list: ['- one', '- two'],
  quote: ['> quoted'],
  last: ['Last paragraph.'],
}
type BlockName = keyof typeof BLOCKS
const ORDER = Object.keys(BLOCKS) as BlockName[]

const docOf = (names: BlockName[]) =>
  names.map((name) => BLOCKS[name].join('\n')).join('\n\n') + '\n'
const DOC = docOf(ORDER)
const without = (name: BlockName) => docOf(ORDER.filter((it) => it !== name))

function deleteBlock(opened: OpenDocument) {
  return opened.crepe.editor.action((ctx) => ctx.get(commandsCtx).call(deleteBlockCommand.key))
}

function undo(opened: OpenDocument) {
  return opened.crepe.editor.action((ctx) => ctx.get(commandsCtx).call(undoCommand.key))
}

/** The position of the first top-level node of type `type`. */
function topLevel(opened: OpenDocument, type: string, index = 0): number {
  const found: number[] = []
  opened.doc().forEach((node, offset) => {
    if (node.type.name === type) found.push(offset)
  })
  if (found[index] === undefined) throw new Error(`no ${type} #${index}`)
  return found[index]
}

/** Selects the node at `pos`, as clicking an image or the block handle does. */
function selectNode(opened: OpenDocument, pos: number) {
  opened.crepe.editor.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)))
  })
}

/** Puts the cursor inside the code block whose text contains `text`. */
function cursorInCode(opened: OpenDocument, text: string) {
  let found: number | null = null
  opened.doc().descendants((node, pos) => {
    if (found === null && node.type.name === 'code_block' && node.textContent.includes(text)) {
      found = pos + 1 + node.textContent.indexOf(text)
    }
  })
  select(opened, found!)
}

/** The text of the block holding the cursor, and the cursor's offset in it. */
function cursor(opened: OpenDocument) {
  return opened.crepe.editor.action((ctx) => {
    const { $from } = ctx.get(editorViewCtx).state.selection
    return { text: $from.parent.textContent, offset: $from.parentOffset }
  })
}

describe('Delete block (KIMP-041)', () => {
  it('opens and saves the fixture unchanged', async () => {
    await withDocument(DOC, ({ save }) => expect(save()).toBe(DOC))
  })

  describe('deletes each kind of block, and only its lines leave the file (DR-DB-01.1, FR-DB-004)', () => {
    const cases: [BlockName, string, (opened: OpenDocument) => void][] = [
      ['heading', 'the cursor in a heading', (o) => selectText(o, 'Title')],
      ['intro', 'the cursor in a paragraph', (o) => selectText(o, 'Intro')],
      ['padded', 'the cursor in a padded table', (o) => selectText(o, 'l1')],
      ['compact', 'the cursor in a compact table', (o) => selectText(o, '2')],
      ['image', 'a selected image', (o) => selectNode(o, topLevel(o, 'image-block'))],
      ['mermaid', 'the cursor in a Mermaid block', (o) => cursorInCode(o, 'A --> B')],
      [
        'mermaid',
        'a selected Mermaid block (its Delete button)',
        (o) => selectNode(o, topLevel(o, 'code_block')),
      ],
      ['code', 'the cursor in a code block', (o) => cursorInCode(o, 'const x')],
      ['rule', 'a selected rule', (o) => selectNode(o, topLevel(o, 'hr'))],
      ['comment', 'a selected HTML comment', (o) => selectNode(o, topLevel(o, 'paragraph', 1))],
      ['quote', 'the cursor in a one-paragraph blockquote', (o) => selectText(o, 'quoted')],
      ['last', 'the cursor in the last paragraph', (o) => selectText(o, 'Last')],
    ]
    for (const [name, how, place] of cases) {
      it(`${name}: ${how}`, async () => {
        await withDocument(DOC, (opened) => {
          place(opened)
          expect(deleteBlock(opened)).toBe(true)
          expect(opened.save()).toBe(without(name))
        })
      })
    }
  })

  it('the HTML comment block is the second top-level paragraph of the fixture', async () => {
    await withDocument(DOC, (opened) => {
      const node = opened.doc().nodeAt(topLevel(opened, 'paragraph', 1))!
      expect(node.firstChild?.type.name).toBe('html')
    })
  })

  it('a list item goes with its paragraph; a one-item list goes whole (FR-DB-001)', async () => {
    await withDocument(DOC, (opened) => {
      selectText(opened, 'one')
      deleteBlock(opened)
      expect(opened.save()).toBe(DOC.replace('- one\n- two', '- two'))
      selectText(opened, 'two')
      deleteBlock(opened)
      expect(opened.save()).toBe(without('list'))
    })
  })

  it('an image or code block inside a list item goes, and the item keeps its text', async () => {
    const doc = ['- item', '', '  ```ts', '  code()', '  ```', '', 'After.', ''].join('\n')
    await withDocument(doc, (opened) => {
      cursorInCode(opened, 'code()')
      deleteBlock(opened)
      expect(opened.save()).toBe(['- item', '', 'After.', ''].join('\n'))
    })
  })

  it('deleting the only block leaves an empty document (FR-DB-001)', async () => {
    await withDocument('```mermaid\ngraph TD\n```\n', (opened) => {
      cursorInCode(opened, 'graph')
      expect(deleteBlock(opened)).toBe(true)
      expect(opened.doc().childCount).toBeGreaterThan(0)
      expect(opened.save().trim()).toBe('')
    })
  })

  it('the cursor goes to the next block, or the previous one at the end (FR-DB-002)', async () => {
    await withDocument(DOC, (opened) => {
      selectText(opened, 'Intro')
      deleteBlock(opened)
      // The next block is the padded table: the cursor is in its first cell.
      expect(cursor(opened)).toEqual({ text: 'Left', offset: 0 })
    })
    await withDocument(docOf(['intro', 'last']), (opened) => {
      selectText(opened, 'Last')
      deleteBlock(opened)
      expect(cursor(opened).text).toBe('Intro paragraph.')
    })
  })

  it('one undo puts the block back, and the file saves byte for byte (FR-DB-003)', async () => {
    for (const fixture of [DOC, fixtures['docs/01-product/project-scope.md']]) {
      await withDocument(fixture, (opened) => {
        opened.crepe.editor.action((ctx) => ctx.get(editorViewCtx).focus())
        const before = opened.save()
        selectNode(opened, topLevel(opened, 'table'))
        deleteBlock(opened)
        expect(opened.save()).not.toBe(before)
        undo(opened)
        expect(opened.save()).toBe(fixture)
      })
    }
  })

  it('deletes a table in a real repository file, changing only its lines', async () => {
    const text = fixtures['docs/01-product/project-scope.md']
    await withDocument(text, (opened) => {
      selectText(opened, 'Create new Markdown documents')
      deleteBlock(opened)
      const saved = opened.save()
      const removed = text.split('\n').filter((line) => !saved.split('\n').includes(line))
      expect(removed.length).toBeGreaterThan(10)
      expect(removed.every((line) => line.startsWith('|'))).toBe(true)
      // Every remaining line is in the original, in order.
      expect(text.replace(/\n\|.*\|(?=\n)/g, '').replace(/\n{3,}/g, '\n\n')).toBe(
        saved.replace(/\n{3,}/g, '\n\n'),
      )
    })
  })

  it('a node selected inside a table (a cell paragraph, as Chromium can select) takes the table', async () => {
    await withDocument(DOC, (opened) => {
      let cellParagraph: number | null = null
      opened.doc().descendants((node, pos) => {
        if (cellParagraph === null && node.type.name === 'paragraph' && node.textContent === 'l1') {
          cellParagraph = pos
        }
      })
      selectNode(opened, cellParagraph!)
      deleteBlock(opened)
      expect(opened.save()).toBe(without('padded'))
    })
  })

  it('Mod-Shift-k runs Delete block (DR-DB-02.1)', async () => {
    expect(editingShortcuts.deleteBlock.keys).toEqual(['Mod-Shift-k'])
    await withDocument(DOC, (opened) => {
      selectText(opened, 'l1')
      expect(press(opened, 'K', { ctrl: true, shift: true })).toBe(true)
      expect(opened.save()).toBe(without('padded'))
    })
  })

  it('the menu command runs it, and is disabled in a read-only file (DR-DB-02.1)', async () => {
    await withDocument(DOC, (opened) => {
      selectText(opened, 'Intro')
      const state = () => opened.crepe.editor.action(editorCommandState)
      expect(state().enabled.deleteBlock).toBe(true)
      opened.crepe.setReadonly(true)
      expect(state().enabled.deleteBlock).toBe(false)
      expect(deleteBlock(opened)).toBe(false)
      expect(press(opened, 'K', { ctrl: true, shift: true })).toBe(false)
      expect(opened.save()).toBe(DOC)
      opened.crepe.setReadonly(false)
      expect(opened.crepe.editor.action((ctx) => runEditorCommand(ctx, 'deleteBlock'))).toBe(true)
      expect(opened.save()).toBe(without('intro'))
    })
  })
})

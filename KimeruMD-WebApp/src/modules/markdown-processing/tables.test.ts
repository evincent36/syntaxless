import { type CmdKey, commandsCtx, editorViewCtx } from '@milkdown/kit/core'
import {
  addColAfterCommand,
  addColBeforeCommand,
  addRowAfterCommand,
  addRowBeforeCommand,
  deleteSelectedCellsCommand,
  insertTableCommand,
  moveColCommand,
  moveRowCommand,
  selectColCommand,
  selectRowCommand,
  setAlignCommand,
} from '@milkdown/kit/preset/gfm'
import { describe, expect, it } from 'vitest'
import { deleteTableCommand, nextCellOrAddRowCommand } from '@/modules/document-editing'
import { cursorAt, press, replaceLines, selectText, typeText, withDocument } from './test-helpers'
import type { OpenDocument } from './test-helpers'

// Tables (KIMP-011): Milkdown's GFM table commands and keys, called as Crepe's table handles call
// them, Kimeru-MarkDown's additions (document-editing/table-commands.ts: Tab in the last cell, Delete
// table; markdown-config.ts: no alignment for new cells), and a save that changes only the edited
// table's lines.

const TABLE_A = ['| Name | Kind |', '|---|---|', '| alpha | one |', '| beta | two |']
const TABLE_B = [
  '| Left    | Centre  |  Right |',
  '| :------ | :-----: | -----: |',
  '| l1      | c1      |     r1 |',
]
const DOC = [
  'Intro paragraph.',
  '',
  ...TABLE_A,
  '',
  'Between tables.',
  '',
  ...TABLE_B,
  '',
  'Last paragraph.',
  '',
].join('\n')

/** DOC with table A's (or B's) lines replaced by `lines`, and nothing else changed. */
const withTableA = (lines: string[]) => replaceLines(DOC, TABLE_A.join('\n'), lines.join('\n'))
const withTableB = (lines: string[]) => replaceLines(DOC, TABLE_B.join('\n'), lines.join('\n'))

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function call(opened: OpenDocument, key: CmdKey<any>, payload?: unknown) {
  return opened.crepe.editor.action((ctx) => ctx.get(commandsCtx).call(key, payload))
}

/** The position just inside table `index` (0-based, in document order), as Crepe's handles pass it. */
function tablePos(opened: OpenDocument, index = 0) {
  const found: number[] = []
  opened.doc().forEach((node, offset) => {
    if (node.type.name === 'table') found.push(offset + 1)
  })
  return found[index]
}

describe('tables (KIMP-011)', () => {
  it('reads both tables and saves the file unchanged', async () => {
    await withDocument(DOC, ({ save }) => expect(save()).toBe(DOC))
  })

  it('editing a padded table writes it compact, keeping content and alignment (DR-TA-03.1, 03.2)', async () => {
    await withDocument(DOC, (opened) => {
      selectText(opened, 'c1')
      typeText(opened, 'centre one')
      expect(opened.save()).toBe(
        withTableB(['| Left | Centre | Right |', '| :- | :-: | -: |', '| l1 | centre one | r1 |']),
      )
    })
  })

  it('editing a cell of a compact table changes that row and the delimiter row (OQ-01)', async () => {
    await withDocument(DOC, (opened) => {
      selectText(opened, 'beta')
      typeText(opened, 'gamma')
      // The fixed style writes the delimiter row as `| - |` (KIMP-018), so `|---|` is restyled.
      expect(opened.save()).toBe(
        withTableA(['| Name | Kind |', '| - | - |', '| alpha | one |', '| gamma | two |']),
      )
    })
  })

  it('a pipe typed in a cell is escaped on save (FR-TA-002)', async () => {
    await withDocument(DOC, (opened) => {
      selectText(opened, 'beta')
      typeText(opened, 'a|b')
      expect(opened.save()).toBe(
        withTableA(['| Name | Kind |', '| - | - |', '| alpha | one |', '| a\\|b | two |']),
      )
    })
  })

  it('cells keep inline formatting, code and links (DR-TA-02.1)', async () => {
    const text = [
      '| A | B |',
      '|---|---|',
      '| **bold** *it* | `co\\|de` [link](x.md) ~~s~~ |',
      '',
    ].join('\n')
    await withDocument(text, (opened) => {
      expect(opened.save()).toBe(text)
      selectText(opened, 'bold')
      typeText(opened, 'BOLD')
      expect(opened.save()).toBe(
        replaceLines(text, '|---|---|\n| **bold**', '| - | - |\n| **BOLD**'),
      )
    })
  })

  describe('inserting a table (DR-TA-01.1, FR-TA-003)', () => {
    it('inserts a 3 × 3 table with a header row and no column alignment', async () => {
      await withDocument('Intro paragraph.\n', (opened) => {
        cursorAt(opened, 0)
        call(opened, insertTableCommand.key, { row: 3, col: 3 })
        expect(opened.save()).toBe(
          ['Intro paragraph.', '', '| | | |', '| - | - | - |', '| | | |', '| | | |', ''].join('\n'),
        )
      })
    })

    it('typing |3x2| makes a table with no column alignment too', async () => {
      await withDocument('Para.\n\nx\n', (opened) => {
        selectText(opened, 'x')
        press(opened, 'Backspace')
        typeText(opened, '|3x2| ')
        expect(opened.doc().child(1).type.name).toBe('table')
        expect(opened.save()).toContain('| - | - | - |')
      })
    })
  })

  describe('Tab and Shift+Tab (FR-TA-001)', () => {
    it('move to the next and previous cell, selecting its text', async () => {
      await withDocument(DOC, (opened) => {
        selectText(opened, 'alpha')
        expect(press(opened, 'Tab')).toBe(true)
        typeText(opened, 'X')
        expect(press(opened, 'Tab', { shift: true })).toBe(true)
        typeText(opened, 'Y')
        expect(opened.save()).toBe(
          withTableA(['| Name | Kind |', '| - | - |', '| Y | X |', '| beta | two |']),
        )
      })
    })

    it('Tab in the last cell adds a row, with the columns’ alignment, and moves into it', async () => {
      await withDocument(DOC, (opened) => {
        selectText(opened, 'r1')
        expect(press(opened, 'Tab')).toBe(true)
        typeText(opened, 'new')
        expect(opened.save()).toBe(
          withTableB([
            '| Left | Centre | Right |',
            '| :- | :-: | -: |',
            '| l1 | c1 | r1 |',
            '| new | | |',
          ]),
        )
      })
    })

    it('Tab outside a table is left to the other keymaps', async () => {
      await withDocument(DOC, (opened) => {
        cursorAt(opened, 0)
        expect(call(opened, nextCellOrAddRowCommand.key)).toBe(false)
        expect(opened.save()).toBe(DOC)
      })
    })
  })

  describe('rows and columns (DR-TA-02.2)', () => {
    const cases: [string, { key: CmdKey<unknown> }, string[]][] = [
      [
        'add a row above',
        addRowBeforeCommand,
        ['| Name | Kind |', '| - | - |', '| | |', '| alpha | one |', '| beta | two |'],
      ],
      [
        'add a row below',
        addRowAfterCommand,
        ['| Name | Kind |', '| - | - |', '| alpha | one |', '| | |', '| beta | two |'],
      ],
      [
        'add a column left',
        addColBeforeCommand,
        ['| | Name | Kind |', '| - | - | - |', '| | alpha | one |', '| | beta | two |'],
      ],
      [
        'add a column right',
        addColAfterCommand,
        ['| Name | | Kind |', '| - | - | - |', '| alpha | | one |', '| beta | | two |'],
      ],
    ]
    for (const [name, command, expected] of cases) {
      it(`${name}: only the table's lines change, new cells have no alignment`, async () => {
        await withDocument(DOC, (opened) => {
          selectText(opened, 'alpha')
          call(opened, command.key)
          expect(opened.save()).toBe(withTableA(expected))
        })
      })
    }

    it('a new column in an aligned table has no alignment; the others keep theirs', async () => {
      await withDocument(DOC, (opened) => {
        selectText(opened, 'c1')
        call(opened, addColAfterCommand.key)
        expect(opened.save()).toBe(
          withTableB([
            '| Left | Centre | | Right |',
            '| :- | :-: | - | -: |',
            '| l1 | c1 | | r1 |',
          ]),
        )
      })
    })

    it('deletes a selected row and a selected column', async () => {
      await withDocument(DOC, (opened) => {
        call(opened, selectRowCommand.key, { pos: tablePos(opened), index: 1 })
        call(opened, deleteSelectedCellsCommand.key)
        call(opened, selectColCommand.key, { pos: tablePos(opened), index: 1 })
        call(opened, deleteSelectedCellsCommand.key)
        expect(opened.save()).toBe(withTableA(['| Name |', '| - |', '| beta |']))
      })
    })
  })

  describe('column alignment (DR-TA-02.3)', () => {
    for (const [alignment, delimiter] of [
      ['left', ':-'],
      ['center', ':-:'],
      ['right', '-:'],
    ] as const) {
      it(`sets a column ${alignment}`, async () => {
        await withDocument(DOC, (opened) => {
          call(opened, selectColCommand.key, { pos: tablePos(opened), index: 1 })
          call(opened, setAlignCommand.key, alignment)
          expect(opened.save()).toBe(
            withTableA([
              '| Name | Kind |',
              `| - | ${delimiter} |`,
              '| alpha | one |',
              '| beta | two |',
            ]),
          )
        })
      })
    }

    it('sets a column to no alignment (OQ-04)', async () => {
      await withDocument(DOC, (opened) => {
        call(opened, selectColCommand.key, { pos: tablePos(opened, 1), index: 2 })
        call(opened, setAlignCommand.key, null)
        expect(opened.save()).toBe(
          withTableB(['| Left | Centre | Right |', '| :- | :-: | - |', '| l1 | c1 | r1 |']),
        )
      })
    })
  })

  describe('Delete table (DR-TA-02.4)', () => {
    it('removes only the table', async () => {
      await withDocument(DOC, (opened) => {
        selectText(opened, 'beta')
        expect(call(opened, deleteTableCommand.key)).toBe(true)
        expect(opened.save()).toBe(replaceLines(DOC, TABLE_A.join('\n') + '\n\n', ''))
      })
    })

    it('does nothing outside a table', async () => {
      await withDocument(DOC, (opened) => {
        selectText(opened, 'Intro')
        expect(call(opened, deleteTableCommand.key)).toBe(false)
        expect(opened.save()).toBe(DOC)
      })
    })
  })

  describe('dragging rows and columns (DR-TA-02.5)', () => {
    it('moves a row', async () => {
      await withDocument(DOC, (opened) => {
        const pos = tablePos(opened)
        call(opened, selectRowCommand.key, { pos, index: 2 })
        call(opened, moveRowCommand.key, { from: 2, to: 1, pos })
        expect(opened.save()).toBe(
          withTableA(['| Name | Kind |', '| - | - |', '| beta | two |', '| alpha | one |']),
        )
      })
    })

    it('a row dropped on the header row becomes the header, keeping every row', async () => {
      await withDocument(DOC, (opened) => {
        const pos = tablePos(opened)
        call(opened, selectRowCommand.key, { pos, index: 2 })
        call(opened, moveRowCommand.key, { from: 2, to: 0, pos })
        expect(opened.save()).toBe(
          withTableA(['| beta | two |', '| - | - |', '| Name | Kind |', '| alpha | one |']),
        )
      })
    })

    it('moves a column with its alignment', async () => {
      await withDocument(DOC, (opened) => {
        const pos = tablePos(opened, 1)
        call(opened, selectColCommand.key, { pos, index: 2 })
        call(opened, moveColCommand.key, { from: 2, to: 0, pos })
        expect(opened.save()).toBe(
          withTableB(['| Right | Left | Centre |', '| -: | :- | :-: |', '| r1 | l1 | c1 |']),
        )
      })
    })
  })

  it('Enter in a cell leaves the table (DR-TA-02.1)', async () => {
    await withDocument(DOC, (opened) => {
      selectText(opened, 'beta')
      press(opened, 'Enter')
      opened.crepe.editor.action((ctx) => {
        const { $from } = ctx.get(editorViewCtx).state.selection
        expect($from.depth).toBe(1)
        expect($from.parent.type.name).toBe('paragraph')
      })
    })
  })
})

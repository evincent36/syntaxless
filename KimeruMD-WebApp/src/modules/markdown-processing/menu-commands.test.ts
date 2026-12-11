import { describe, expect, it, vi } from 'vitest'
import { editorViewCtx } from '@milkdown/kit/core'
import { historyKeymap } from '@milkdown/kit/plugin/history'
import {
  blockquoteKeymap,
  codeBlockKeymap,
  emphasisKeymap,
  headingKeymap,
  inlineCodeKeymap,
  paragraphKeymap,
  strongKeymap,
} from '@milkdown/kit/preset/commonmark'
import { strikethroughKeymap } from '@milkdown/kit/preset/gfm'
import { linkTooltipState } from '@milkdown/kit/component/link-tooltip'
import {
  editingShortcuts,
  type EditingShortcut,
  editorCommandState,
  type EditorCommandId,
  runEditorCommand,
} from '@/modules/document-editing'
import {
  changedLines,
  cursorAt,
  fixtures,
  type OpenDocument,
  press,
  replaceLines,
  selectText,
  withDocument,
} from './test-helpers'

// The menu's editor commands (KIMP-006 DR-MN-01.3) and the editor's shortcut map (KIMP-017
// DR-KS-01.2). A menu command does what its shortcut does, and a save changes only the lines of the
// block it changed.

const DOC = [
  '# Title',
  '',
  'Intro paragraph with words.',
  '',
  '| a | b |',
  '|---|---|',
  '| 1 | 2 |',
  '',
  '- one',
  '- two',
  '',
  'Last paragraph.',
  '',
].join('\n')

const run = (opened: OpenDocument, id: EditorCommandId, options = {}) =>
  opened.crepe.editor.action((ctx) => runEditorCommand(ctx, id, options))

const state = (opened: OpenDocument) => opened.crepe.editor.action(editorCommandState)

/** A shortcut's first key as `press` takes it. */
function keyOf(name: EditingShortcut) {
  const parts = editingShortcuts[name].keys[0].split('-')
  const has = (modifier: string) => parts.includes(modifier)
  return {
    key: parts.at(-1)!,
    mods: { ctrl: has('Mod'), alt: has('Alt'), shift: has('Shift') },
  }
}

describe('a menu command does what its shortcut does (DR-MN-01.3)', () => {
  // [command, where the cursor or selection is, the line it changes]
  const cases: [EditorCommandId & EditingShortcut, string, string][] = [
    ['bold', 'words', 'Intro paragraph with words.'],
    ['italic', 'words', 'Intro paragraph with words.'],
    ['strikethrough', 'words', 'Intro paragraph with words.'],
    ['inlineCode', 'words', 'Intro paragraph with words.'],
    ['paragraph', 'Title', '# Title'],
    ['heading1', 'Intro', 'Intro paragraph with words.'],
    ['heading2', 'Intro', 'Intro paragraph with words.'],
    ['heading3', 'Intro', 'Intro paragraph with words.'],
    ['heading4', 'Intro', 'Intro paragraph with words.'],
    ['heading5', 'Intro', 'Intro paragraph with words.'],
    ['heading6', 'Intro', 'Intro paragraph with words.'],
    ['blockquote', 'Intro', 'Intro paragraph with words.'],
    ['bulletList', 'Last', 'Last paragraph.'],
    ['orderedList', 'Last', 'Last paragraph.'],
    ['taskList', 'Last', 'Last paragraph.'],
    ['codeBlock', 'Last', 'Last paragraph.'],
  ]
  for (const [id, target, line] of cases) {
    it(`${id}: the menu and ${editingShortcuts[id].keys[0]} give the same file`, async () => {
      const byMenu = await withDocument(DOC, (opened) => {
        selectText(opened, target)
        expect(run(opened, id)).toBe(true)
        return opened.save()
      })
      const byKey = await withDocument(DOC, (opened) => {
        selectText(opened, target)
        const { key, mods } = keyOf(id)
        expect(press(opened, key, mods)).toBe(true)
        return opened.save()
      })
      expect(byMenu).toBe(byKey)
      // Only the block's own line changed.
      const lineNumber = DOC.split('\n').indexOf(line) + 1
      expect(changedLines(DOC, byMenu)).toEqual([lineNumber, lineNumber])
    })
  }
})

describe("commands Crepe's top bar ran, now the menu's and toolbar's", () => {
  it('Blockquote toggles: a second time takes the block back out, leaving the file unchanged', async () => {
    await withDocument(DOC, (opened) => {
      selectText(opened, 'Intro')
      run(opened, 'blockquote')
      expect(opened.save()).toBe(
        replaceLines(DOC, 'Intro paragraph with words.', '> Intro paragraph with words.'),
      )
      expect(state(opened).active.blockquote).toBe(true)
      run(opened, 'blockquote')
      expect(opened.save()).toBe(DOC)
    })
  })

  it('Table inserts a 3 × 3 table with no column alignment after the block (KIMP-011 FR-TA-003)', async () => {
    await withDocument(DOC, (opened) => {
      cursorAt(opened, 4)
      run(opened, 'table')
      const saved = opened.save()
      expect(saved).toContain('Last paragraph.\n\n| | | |\n| - | - | - |\n| | | |\n| | | |\n')
      expect(saved.startsWith(DOC.replace(/\n$/, ''))).toBe(true)
    })
  })

  it('Horizontal rule inserts a rule and leaves the other blocks unchanged', async () => {
    await withDocument(DOC, (opened) => {
      cursorAt(opened, 4)
      run(opened, 'horizontalRule')
      const saved = opened.save()
      expect(saved).toMatch(/^Last paragraph\.\n\n---\n/m)
      expect(saved.startsWith(DOC.replace(/\n$/, ''))).toBe(true)
    })
  })

  it('Image opens the image dialog to insert an image (KIMP-013 DR-IM-02.1)', async () => {
    await withDocument(DOC, (opened) => {
      const openImageDialog = vi.fn()
      cursorAt(opened, 4)
      run(opened, 'image', { openImageDialog })
      expect(openImageDialog).toHaveBeenCalledWith(expect.objectContaining({ mode: 'insert' }))
      expect(opened.save()).toBe(DOC)
    })
  })

  it("Link opens Crepe's URL field for the selection, as Ctrl+K does (KIMP-012)", async () => {
    await withDocument(DOC, (opened) => {
      selectText(opened, 'words')
      expect(run(opened, 'link')).toBe(true)
      expect(opened.crepe.editor.action((ctx) => ctx.get(linkTooltipState.key).mode)).toBe('edit')
      expect(opened.save()).toBe(DOC)
    })
  })
})

describe('Undo, Redo and Select all', () => {
  it('undo gives back the file unchanged and redo the edit', async () => {
    await withDocument(DOC, (opened) => {
      selectText(opened, 'words')
      run(opened, 'bold')
      const edited = opened.save()
      run(opened, 'undo')
      expect(opened.save()).toBe(DOC)
      run(opened, 'redo')
      expect(opened.save()).toBe(edited)
    })
  })

  it('Select all selects the whole document', async () => {
    await withDocument(DOC, (opened) => {
      cursorAt(opened, 1)
      run(opened, 'selectAll')
      const { from, to } = opened.crepe.editor.action(
        (ctx) => ctx.get(editorViewCtx).state.selection,
      )
      expect([from, to]).toEqual([0, opened.doc().content.size])
    })
  })
})

describe('menu state (FR-MN-007)', () => {
  it('Undo and Redo are disabled with nothing to undo or redo', async () => {
    await withDocument(DOC, (opened) => {
      expect(state(opened).enabled.undo).toBe(false)
      expect(state(opened).enabled.redo).toBe(false)
      selectText(opened, 'words')
      run(opened, 'bold')
      expect(state(opened).enabled.undo).toBe(true)
      expect(state(opened).enabled.redo).toBe(false)
    })
  })

  it('checks the formats, block type and list type at the cursor', async () => {
    await withDocument('## Sub\n\nSome **bold** text.\n\n1. item\n', (opened) => {
      selectText(opened, 'Sub')
      let current = state(opened)
      expect(current.active.heading2).toBe(true)
      expect(current.active.heading1).toBe(false)
      expect(current.active.paragraph).toBe(false)

      selectText(opened, 'bol')
      current = state(opened)
      expect(current.active.bold).toBe(true)
      expect(current.active.italic).toBe(false)
      expect(current.active.paragraph).toBe(true)

      selectText(opened, 'item')
      current = state(opened)
      expect(current.active.orderedList).toBe(true)
      expect(current.active.bulletList).toBe(false)
    })
  })

  it('disables what cannot apply: inline formats and lists inside a code block', async () => {
    await withDocument('```\ncode\n```\n', (opened) => {
      selectText(opened, 'code')
      const current = state(opened)
      expect(current.enabled.bold).toBe(false)
      expect(current.enabled.link).toBe(false)
      expect(current.enabled.selectAll).toBe(true)
    })
  })

  it('a read-only document disables every command except Select all (KIMP-002 FR-OP-010)', async () => {
    await withDocument(DOC, (opened) => {
      opened.crepe.setReadonly(true)
      selectText(opened, 'words')
      const current = state(opened)
      const enabled = Object.entries(current.enabled).filter(([, on]) => on)
      expect(enabled.map(([id]) => id)).toEqual(['selectAll'])
      expect(run(opened, 'bold')).toBe(false)
      expect(opened.save()).toBe(DOC)
    })
  })
})

describe("Milkdown's keymaps are set from the shortcut map (KIMP-017 DR-KS-01.2)", () => {
  it('binds each Milkdown shortcut to the keys in the map', async () => {
    await withDocument(DOC, (opened) =>
      opened.crepe.editor.action((ctx) => {
        const bound = (keymap: { shortcuts: string | string[] }) => [keymap.shortcuts].flat()
        const keys = (name: EditingShortcut) => [...editingShortcuts[name].keys]
        expect(bound(ctx.get(historyKeymap.key).Undo)).toEqual(keys('undo'))
        expect(bound(ctx.get(historyKeymap.key).Redo)).toEqual(keys('redo'))
        expect(bound(ctx.get(strongKeymap.key).ToggleBold)).toEqual(keys('bold'))
        expect(bound(ctx.get(emphasisKeymap.key).ToggleEmphasis)).toEqual(keys('italic'))
        expect(bound(ctx.get(strikethroughKeymap.key).ToggleStrikethrough)).toEqual(
          keys('strikethrough'),
        )
        expect(bound(ctx.get(inlineCodeKeymap.key).ToggleInlineCode)).toEqual(keys('inlineCode'))
        expect(bound(ctx.get(paragraphKeymap.key).TurnIntoText)).toEqual(keys('paragraph'))
        for (const level of [1, 2, 3, 4, 5, 6] as const) {
          expect(bound(ctx.get(headingKeymap.key)[`TurnIntoH${level}`])).toEqual(
            keys(`heading${level}`),
          )
        }
        expect(bound(ctx.get(blockquoteKeymap.key).WrapInBlockquote)).toEqual(keys('blockquote'))
        expect(bound(ctx.get(codeBlockKeymap.key).CreateCodeBlock)).toEqual(keys('codeBlock'))
      }),
    )
  })

  it('leaves the fixtures unchanged when opened and saved with the configured keymaps', async () => {
    for (const [name, text] of Object.entries(fixtures)) {
      await withDocument(text, (opened) => expect(opened.save(), name).toBe(text))
    }
  })
})

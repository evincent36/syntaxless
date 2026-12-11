// Undo and redo round-trips (KIMP-016): undoing an edit gives back the file byte for byte, and
// redoing it gives back the edited text, with the same Crepe editor and configuration as the app.
// The buttons are covered by document-editing/editor.test.tsx, and the browser workflows (focus,
// autosave, file switching, reloads) by tests/e2e/undo-redo.spec.ts.

import { afterEach, describe, expect, it, vi } from 'vitest'
import { editorViewCtx } from '@milkdown/kit/core'
import type { EditorCommandState } from '@/modules/document-editing'
import {
  cursorAt,
  fixtures,
  type OpenDocument,
  press,
  selectText,
  typeText,
  variants,
  withDocument,
} from './test-helpers'

const undo = (opened: OpenDocument) => press(opened, 'z', { ctrl: true })
const redo = (opened: OpenDocument) => press(opened, 'y', { ctrl: true })

const selection = (opened: OpenDocument) =>
  opened.crepe.editor.action((ctx) => {
    const { from, to } = ctx.get(editorViewCtx).state.selection
    return { from, to }
  })

afterEach(() => {
  vi.useRealTimers()
})

describe('undo and redo (KIMP-016)', () => {
  describe.each(Object.entries(fixtures))('%s', (_, fixture) => {
    it.each(Object.entries(variants))(
      'undo gives back the file unchanged and redo the edit (%s) (DR-UR-01.1)',
      async (_, variant) => {
        const text = variant(fixture)
        await withDocument(text, (opened) => {
          cursorAt(opened, 0)
          typeText(opened, ' edited')
          const edited = opened.save()
          expect(edited).not.toBe(text)

          expect(undo(opened)).toBe(true)
          expect(opened.save()).toBe(text)
          expect(redo(opened)).toBe(true)
          expect(opened.save()).toBe(edited)
        })
      },
    )
  })

  it('redoes with Ctrl+Shift+Z too (DR-UR-01.1)', async () => {
    await withDocument('# Title\n\nText.\n', (opened) => {
      cursorAt(opened, 1)
      typeText(opened, ' More.')
      undo(opened)
      expect(opened.save()).toBe('# Title\n\nText.\n')
      expect(press(opened, 'Z', { ctrl: true, shift: true })).toBe(true)
      expect(opened.save()).toBe('# Title\n\nText. More.\n')
    })
  })

  it('undoes a formatting command in one step (DR-UR-01.2)', async () => {
    const text = '# Title\n\nSome words here.\n\n- one\n- two\n'
    await withDocument(text, (opened) => {
      selectText(opened, 'words')
      expect(press(opened, 'b', { ctrl: true })).toBe(true)
      expect(opened.save()).toBe('# Title\n\nSome **words** here.\n\n- one\n- two\n')
      undo(opened)
      expect(opened.save()).toBe(text)
    })
  })

  it('groups typing without a pause into one step, and starts a new step after a pause (DR-UR-01.2)', async () => {
    vi.useFakeTimers()
    await withDocument('Text.\n', (opened) => {
      cursorAt(opened, 0)
      typeText(opened, ' one')
      vi.advanceTimersByTime(1000)
      typeText(opened, ' two')
      expect(opened.save()).toBe('Text. one two\n')
      undo(opened)
      expect(opened.save()).toBe('Text. one\n')
      undo(opened)
      expect(opened.save()).toBe('Text.\n')
    })
  })

  it('restores the selection with the content (DR-UR-01.3)', async () => {
    await withDocument('# Title\n\nSome words here.\n\nLast.\n', (opened) => {
      selectText(opened, 'words')
      const before = selection(opened)
      press(opened, 'b', { ctrl: true })
      cursorAt(opened, 2)
      undo(opened)
      expect(selection(opened)).toEqual(before)
    })
  })

  it('reports when undo and redo are available (DR-UR-01.4)', async () => {
    const reports: { canUndo: boolean; canRedo: boolean }[] = []
    const report = ({ enabled }: EditorCommandState) =>
      reports.push({ canUndo: enabled.undo, canRedo: enabled.redo })
    await withDocument(
      'Text.\n',
      (opened) => {
        expect(reports.at(-1)).toEqual({ canUndo: false, canRedo: false })
        cursorAt(opened, 0)
        typeText(opened, '!')
        expect(reports.at(-1)).toEqual({ canUndo: true, canRedo: false })
        undo(opened)
        expect(reports.at(-1)).toEqual({ canUndo: false, canRedo: true })
        redo(opened)
        expect(reports.at(-1)).toEqual({ canUndo: true, canRedo: false })
        // Moving the cursor within the paragraph changes nothing, so nothing is reported.
        const count = reports.length
        cursorAt(opened, 0)
        expect(reports).toHaveLength(count)
      },
      { onCommandStateChange: report },
    )
  })

  it("changes nothing with nothing to undo or redo, and keeps the browser's own undo out", async () => {
    await withDocument('Text.\n', (opened) => {
      undo(opened)
      redo(opened)
      expect(opened.save()).toBe('Text.\n')
      // The browser's undo of the editable area would bypass the history and change the text.
      opened.crepe.editor.action((ctx) => {
        const view = ctx.get(editorViewCtx)
        for (const inputType of ['historyUndo', 'historyRedo']) {
          const event = new InputEvent('beforeinput', { inputType, cancelable: true })
          view.dom.dispatchEvent(event)
          expect(event.defaultPrevented).toBe(true)
        }
      })
      expect(opened.save()).toBe('Text.\n')
    })
  })

  it("ignores the browser's undo while the focus is outside the editor (DR-UR-01.5)", async () => {
    await withDocument('Text.\n', (opened) => {
      cursorAt(opened, 0)
      typeText(opened, '!')
      opened.crepe.editor.action((ctx) => {
        const event = new InputEvent('beforeinput', { inputType: 'historyUndo', cancelable: true })
        ctx.get(editorViewCtx).dom.dispatchEvent(event)
        expect(event.defaultPrevented).toBe(true)
      })
      expect(opened.save()).toBe('Text.!\n')
    })
  })
})

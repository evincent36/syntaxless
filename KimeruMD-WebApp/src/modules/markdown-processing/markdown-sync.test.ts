import { describe, expect, it } from 'vitest'
import { editorViewCtx } from '@milkdown/kit/core'
import { undoDepth } from '@milkdown/kit/prose/history'
import { blockEnds, cursorAt, fixtures, type, withDocument } from './test-helpers'

// KIMP-020: the editor's document is the source of truth, and its Markdown is generated on demand.

describe('Markdown on demand (KIMP-020 HLR-SY-01)', () => {
  // FR-SY-001: no debounce between the document and the Markdown generated from it.
  it('reflects the last keystroke at once (FR-SY-001)', async () => {
    await withDocument('# Title\n\nSome text\n', (opened) => {
      const end = blockEnds(opened.doc())[1]!
      for (const [index, char] of [...'abc'].entries()) {
        type(opened, end + index, char)
        expect(opened.save()).toBe(`# Title\n\nSome text${'abc'.slice(0, index + 1)}\n`)
      }
    })
  })

  // DR-SY-01.2: generating Markdown reads the state; it dispatches nothing, so the cursor, the
  // selection and the undo history stay as they were. The scroll position is the DOM's, which
  // generating never touches.
  it('generates Markdown without changing the cursor, selection or undo history (DR-SY-01.2)', async () => {
    await withDocument(fixtures['docs/01-product/project-scope.md'], (opened) => {
      type(opened, blockEnds(opened.doc())[2]!, '!')
      cursorAt(opened, 4)
      opened.crepe.editor.action((ctx) => {
        const view = ctx.get(editorViewCtx)
        const before = view.state
        const depth = undoDepth(before)
        opened.crepe.getMarkdown()
        opened.crepe.getMarkdown()
        expect(view.state).toBe(before)
        expect(view.state.selection.eq(before.selection)).toBe(true)
        expect(undoDepth(view.state)).toBe(depth)
      })
    })
  })

  // DR-SY-01.3: a typical repository doc, with an edit, generates in under 50 ms.
  it('generates Markdown for a typical repository doc in under 50 ms (DR-SY-01.3)', async () => {
    const text = fixtures['docs/01-product/project-scope.md']
    await withDocument(text, (opened) => {
      type(opened, blockEnds(opened.doc())[2]!, '!')
      opened.crepe.getMarkdown() // warm up
      const start = performance.now()
      const markdown = opened.crepe.getMarkdown()
      expect(performance.now() - start).toBeLessThan(50)
      expect(markdown).toContain('!')
    })
  })
})

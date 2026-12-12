import { createRef } from 'react'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Editor, type EditorHandle } from './editor'
import type { OutlineState } from './outline'
import { OutlinePanel } from './outline-panel'

// KIMP-030: the outline the editor reports, and the outline panel.

const doc = [
  '---',
  'title: x',
  '---',
  '',
  'Intro paragraph.',
  '',
  '# Guide **bold** and `code`',
  '',
  'Text one.',
  '',
  '## [Linked](other.md) part',
  '',
  'Text two.',
  '',
  '> ### Quoted heading',
  '',
  '```md',
  '# Not a heading',
  '```',
  '',
  '### Last',
  '',
  'End.',
  '',
].join('\n')

async function renderEditor(markdown = doc) {
  const ref = createRef<EditorHandle>()
  const outlines: (OutlineState | null)[] = []
  const onOutlineChange = vi.fn((state: OutlineState | null) => outlines.push(state))
  const view = render(<Editor markdown={markdown} onOutlineChange={onOutlineChange} ref={ref} />)
  await waitFor(() => expect(outlines.at(-1)?.headings.length).toBeGreaterThan(0))
  const last = () => outlines.at(-1)!
  return { ref, view, last, onOutlineChange }
}

describe('the editor reports the outline (HLR-OL-01)', () => {
  it('lists every heading in order with its level, as plain text (DR-OL-01.1, FR-OL-001, DR-OL-01.4)', async () => {
    const { last } = await renderEditor()
    expect(last().headings).toEqual([
      { text: 'Guide bold and code', level: 1 },
      { text: 'Linked part', level: 2 },
      { text: 'Quoted heading', level: 3 },
      { text: 'Last', level: 3 },
    ])
  })

  it('updates after an edit: a new heading, a changed level (DR-OL-01.2, KIMP-008 DR-HD-02.3)', async () => {
    const { ref, last } = await renderEditor()
    // The cursor starts in the intro paragraph: turn it into a heading 2.
    ref.current!.runCommand('heading2')
    await waitFor(() => expect(last().headings[0]).toEqual({ text: 'Intro paragraph.', level: 2 }))
    expect(last().headings).toHaveLength(5)
  })

  it('reports an empty list for a document without headings (DR-OL-01.3)', async () => {
    const outlines: (OutlineState | null)[] = []
    render(<Editor markdown={'Just text.\n'} onOutlineChange={(state) => outlines.push(state)} />)
    await waitFor(() => expect(outlines.at(-1)).toEqual({ headings: [], current: null }))
  })

  it('reports null once the editor is gone, so the panel empties (DR-OL-01.3)', async () => {
    const { view, onOutlineChange } = await renderEditor()
    view.unmount()
    expect(onOutlineChange).toHaveBeenLastCalledWith(null)
  })
})

describe('navigating with the outline (HLR-OL-02)', () => {
  it('goes to a heading: cursor at its start, the heading current, the document unchanged (DR-OL-02.1)', async () => {
    const { ref, last } = await renderEditor()
    ref.current!.goToHeading(1)
    await waitFor(() => expect(last().current).toBe(1))
    // The cursor is at the heading's start: typing goes in front of its text.
    const view = document.querySelector('.ProseMirror') as HTMLElement
    expect(view.contains(document.activeElement)).toBe(true)
    expect(ref.current!.getViewState()?.block).toBe(3)
    expect(ref.current!.getMarkdown()).toBe(doc)
  })

  it('highlights the section the cursor is in (DR-OL-02.2)', async () => {
    const { ref, last } = await renderEditor()
    expect(last().current).toBeNull()
    // Block 4 is "Text two.", in the section of heading 1, "Linked part".
    ref.current!.setViewState({ block: 4, focused: false, scrollTop: 0 })
    await waitFor(() => expect(last().current).toBe(1))
    ref.current!.setViewState({ block: 7, focused: false, scrollTop: 0 })
    await waitFor(() => expect(last().current).toBe(3))
  })

  it('ignores an index past the last heading', async () => {
    const { ref } = await renderEditor()
    ref.current!.goToHeading(10)
    expect(ref.current!.getMarkdown()).toBe(doc)
  })
})

describe('OutlinePanel', () => {
  const outline: OutlineState = {
    headings: [
      { text: 'Top', level: 2 },
      { text: 'A very long heading that does not fit the panel', level: 3 },
      { text: 'Deep', level: 5 },
    ],
    current: 1,
  }
  const renderPanel = (state: OutlineState | null, onSelect = vi.fn()) => {
    render(
      <OutlinePanel
        outline={state}
        onSelect={onSelect}
        onCollapse={() => {}}
        collapseTitle="Collapse outline"
      />,
    )
    return onSelect
  }
  const buttons = () =>
    within(screen.getByRole('navigation', { name: 'Headings' })).getAllByRole('button')

  it('indents headings by level from the highest one, truncated with a tooltip (DR-OL-01.1, FR-OL-001)', () => {
    renderPanel(outline)
    const [top, long, deep] = buttons()
    expect(top).toHaveStyle({ paddingLeft: '8px' })
    expect(long).toHaveStyle({ paddingLeft: '20px' })
    expect(deep).toHaveStyle({ paddingLeft: '44px' })
    expect(long).toHaveAttribute('title', outline.headings[1].text)
    expect(long).toHaveClass('truncate')
  })

  it('highlights the current heading (DR-OL-02.2)', () => {
    renderPanel(outline)
    expect(buttons()[1]).toHaveAttribute('aria-current', 'location')
    expect(buttons()[0]).not.toHaveAttribute('aria-current')
  })

  it('shows "No headings", or nothing with no file open (DR-OL-01.3)', () => {
    const { unmount } = render(
      <OutlinePanel
        outline={{ headings: [], current: null }}
        onSelect={() => {}}
        onCollapse={() => {}}
        collapseTitle=""
      />,
    )
    expect(screen.getByText('No headings')).toBeInTheDocument()
    unmount()
    renderPanel(null)
    expect(screen.queryByText('No headings')).toBeNull()
    expect(screen.queryByRole('navigation')).toBeNull()
  })

  it('selects a heading on a click (DR-OL-02.1)', () => {
    const onSelect = renderPanel(outline)
    fireEvent.click(buttons()[2])
    expect(onSelect).toHaveBeenCalledWith(2)
  })

  it('moves with the arrow keys, Home and End, one heading in the tab order (DR-OL-02.3)', () => {
    renderPanel(outline)
    // The current heading is the one tabbed to.
    expect(buttons().map((button) => button.tabIndex)).toEqual([-1, 0, -1])
    buttons()[1].focus()
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(buttons()[2])
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(buttons()[2])
    fireEvent.keyDown(document.activeElement!, { key: 'Home' })
    expect(document.activeElement).toBe(buttons()[0])
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(buttons()[0])
    fireEvent.keyDown(document.activeElement!, { key: 'End' })
    expect(document.activeElement).toBe(buttons()[2])
    expect(buttons().map((button) => button.tabIndex)).toEqual([-1, -1, 0])
  })
})

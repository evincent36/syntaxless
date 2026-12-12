// The outline panel (KIMP-030) in the whole app, against an in-memory file system.

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FakeFileSystem, type FakeTree } from '@/test/fake-file-system'
import { App } from './App'

const repoTree = (): FakeTree => ({
  'CLAUDE.md': '# Claude\n\nIntro.\n\n## Rules\n\nText.\n\n### Detail\n\nMore.\n',
  'notes.md': 'No headings here.\n',
  docs: { 'guide.md': '# Guide\n\n## Setup\n' },
})

afterEach(() => {
  delete window.showDirectoryPicker
  document.title = ''
})

async function openRepo() {
  const fs = new FakeFileSystem('repo', repoTree())
  window.showDirectoryPicker = vi.fn(async () => fs.rootHandle)
  render(<App />)
  fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: 'Open folder' }))
  await waitFor(() => expect(screen.queryByLabelText('Scanning folder')).toBeNull())
  return fs
}

const tree = () => within(screen.getByRole('tree'))
const outlinePanel = () => screen.getByRole('complementary', { name: 'Outline' })
const headingNames = () =>
  within(outlinePanel())
    .queryAllByRole('button')
    .filter((button) => button.getAttribute('aria-label') !== 'Collapse outline')
    .map((button) => button.textContent)
const editorText = () => document.querySelector('[data-active] .ProseMirror')?.textContent ?? ''

async function openFile(name: string, expected: string) {
  fireEvent.click(tree().getByRole('treeitem', { name }))
  await waitFor(() => expect(editorText()).toContain(expected))
}

describe('the outline panel (KIMP-030)', () => {
  it('is on the right, expanded, and empty with no file open (DR-OL-03.1, DR-OL-01.3)', async () => {
    await openRepo()
    const panel = outlinePanel()
    expect(panel).toBeInTheDocument()
    // After the editor area in the layout: on the right.
    expect(
      screen.getByRole('main').compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(headingNames()).toEqual([])
    expect(within(panel).queryByText('No headings')).toBeNull()
  })

  it("lists the current file's headings, and follows the file opened (DR-OL-01.1, DR-OL-01.2)", async () => {
    await openRepo()
    await openFile('CLAUDE.md', 'Claude')
    await waitFor(() => expect(headingNames()).toEqual(['Claude', 'Rules', 'Detail']))
    await openFile('notes.md', 'No headings here.')
    await waitFor(() => expect(within(outlinePanel()).getByText('No headings')).toBeInTheDocument())
    fireEvent.click(tree().getByRole('treeitem', { name: 'docs' }))
    await openFile('guide.md', 'Guide')
    await waitFor(() => expect(headingNames()).toEqual(['Guide', 'Setup']))
  })

  it('follows a reload of the file changed on disk (DR-OL-01.2)', async () => {
    const fs = await openRepo()
    await openFile('CLAUDE.md', 'Claude')
    await waitFor(() => expect(headingNames()).toEqual(['Claude', 'Rules', 'Detail']))
    fs.writeExternally('CLAUDE.md', '# Claude\n\n## Changed\n')
    // The disk check runs when the window gets the focus back (KIMP-026).
    fireEvent.focus(window)
    await waitFor(() => expect(headingNames()).toEqual(['Claude', 'Changed']))
  })

  it('clicking a heading puts the cursor in it, in the editor (DR-OL-02.1)', async () => {
    await openRepo()
    await openFile('CLAUDE.md', 'Claude')
    await waitFor(() => expect(headingNames()).toContain('Detail'))
    fireEvent.click(within(outlinePanel()).getByRole('button', { name: 'Detail' }))
    const editor = document.querySelector('[data-active] .ProseMirror')!
    await waitFor(() => expect(editor.contains(document.activeElement)).toBe(true))
    await waitFor(() =>
      expect(within(outlinePanel()).getByRole('button', { name: 'Detail' })).toHaveAttribute(
        'aria-current',
        'location',
      ),
    )
  })

  it('collapses and shows again with its buttons and Alt+Shift+O (DR-OL-03.1)', async () => {
    await openRepo()
    fireEvent.click(within(outlinePanel()).getByRole('button', { name: 'Collapse outline' }))
    expect(screen.queryByRole('complementary', { name: 'Outline' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Show outline' }))
    expect(outlinePanel()).toBeInTheDocument()
    fireEvent.keyDown(document.body, { key: 'O', altKey: true, shiftKey: true })
    expect(screen.queryByRole('complementary', { name: 'Outline' })).toBeNull()
    fireEvent.keyDown(document.body, { key: 'O', altKey: true, shiftKey: true })
    expect(outlinePanel()).toBeInTheDocument()
  })

  it('resizes from its edge, within limits (DR-OL-03.1)', async () => {
    await openRepo()
    const separator = screen.getByRole('separator', { name: 'Resize outline' })
    expect(separator).toHaveAttribute('aria-valuenow', '240')
    // The edge is on the panel's left: moving it left widens the panel.
    fireEvent.keyDown(separator, { key: 'ArrowLeft' })
    expect(separator).toHaveAttribute('aria-valuenow', '256')
    fireEvent.pointerDown(separator, { clientX: 500, pointerId: 1 })
    fireEvent.pointerMove(separator, { clientX: 100, pointerId: 1 })
    fireEvent.pointerUp(separator, { pointerId: 1 })
    expect(separator).toHaveAttribute('aria-valuenow', '480')
  })
})

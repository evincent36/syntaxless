// Creating files (KIMP-001) and managing files and folders (KIMP-033) through the whole app,
// against an in-memory file system.

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CHECK_INTERVAL_MS } from '@/modules/document-management'
import { activePanel } from '@/test/active-tab'
import { FakeFileSystem } from '@/test/fake-file-system'
import { App } from './App'

const RULES = '---\npaths:\n  - "src/**"\n---\n\n# Frontend rules\n\nUse React.\n'
const GUIDE = '# Guide\r\n\r\nKeep CRLF.\r\n'

afterEach(() => {
  delete window.showDirectoryPicker
  delete window.showSaveFilePicker
})

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const tree = () => screen.getByRole('tree')
const item = (name: string) => within(tree()).getByRole('treeitem', { name })
const queryItem = (name: string) => within(tree()).queryByRole('treeitem', { name })
const editorText = () => document.querySelector('[data-active] .ProseMirror')?.textContent ?? ''
const explorer = () => screen.getByRole('complementary', { name: 'Explorer' })
const nameField = (label: string) => screen.getByRole('textbox', { name: label })

async function openWorkspace() {
  const fs = new FakeFileSystem('repo', {
    'CLAUDE.md': '# Claude\n',
    'notes.txt': 'not markdown',
    '.claude': { rules: { 'frontend.md': RULES } },
    docs: { 'guide.md': GUIDE, api: { 'index.md': '# API\n' }, 'logo.png': 'png' },
  })
  window.showDirectoryPicker = vi.fn(async () => fs.rootHandle)
  render(<App />)
  fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: 'Open folder' }))
  await waitFor(() => expect(screen.queryByLabelText('Scanning folder')).toBeNull())
  await waitFor(() => expect(item('docs')).toBeInTheDocument())
  return fs
}

async function openFile(name: string, expected: string) {
  fireEvent.click(item(name))
  await waitFor(() => expect(editorText()).toContain(expected))
}

async function openGuide() {
  fireEvent.click(item('docs'))
  await openFile('guide.md', 'Guide')
}

/** Types a name in the open name field and presses Enter. */
function typeName(label: string, name: string) {
  const field = nameField(label)
  fireEvent.change(field, { target: { value: name } })
  fireEvent.keyDown(field, { key: 'Enter' })
}

function newFileButton() {
  return within(explorer()).getByRole('button', { name: 'New file' })
}

function openMenu(target: HTMLElement) {
  fireEvent.contextMenu(target)
  return screen.getByRole('menu')
}

describe('create a file in the workspace (KIMP-001 HLR-CD-01)', () => {
  it('goes in the selected file’s folder, with .md added, empty, and opens (FR-CD-001, FR-CD-002, FR-CD-005)', async () => {
    const fs = await openWorkspace()
    await openGuide()
    fireEvent.click(newFileButton())
    typeName('New file name', 'setup')
    await waitFor(() => expect(item('setup.md')).toHaveAttribute('aria-current', 'page'))
    expect(fs.bytes('docs/setup.md')).toHaveLength(0)
    expect(editorText()).toBe('')
    // The cursor is in the first line.
    await waitFor(() => expect(document.activeElement?.closest('.ProseMirror')).not.toBeNull())
  })

  it('goes in the selected folder, or the root when nothing is selected (FR-CD-001)', async () => {
    const fs = await openWorkspace()
    fireEvent.click(newFileButton())
    typeName('New file name', 'TODO.md')
    await waitFor(() => expect(fs.has('TODO.md')).toBe(true))

    fireEvent.click(item('docs'))
    fireEvent.click(newFileButton())
    typeName('New file name', 'faq.markdown')
    await waitFor(() => expect(fs.has('docs/faq.markdown')).toBe(true))
  })

  it('starts from the context menu, in the folder that was right-clicked (DR-CD-01.1)', async () => {
    const fs = await openWorkspace()
    fireEvent.click(item('docs'))
    const menu = openMenu(item('api'))
    fireEvent.click(within(menu).getByRole('menuitem', { name: /New file/ }))
    await waitFor(() => expect(nameField('New file name')).toHaveFocus())
    typeName('New file name', 'auth')
    await waitFor(() => expect(fs.has('docs/api/auth.md')).toBe(true))
  })

  it('starts from the empty part of the tree, in the root (DR-CD-01.1)', async () => {
    const fs = await openWorkspace()
    await openGuide()
    const menu = openMenu(tree())
    expect(within(menu).queryByRole('menuitem', { name: /Rename/ })).toBeNull()
    fireEvent.click(within(menu).getByRole('menuitem', { name: /New file/ }))
    await waitFor(() => expect(nameField('New file name')).toHaveFocus())
    typeName('New file name', 'root')
    // The right-click on the tree selects nothing, so the file goes in the root.
    await waitFor(() => expect(fs.has('root.md')).toBe(true))
  })

  it('starts with Alt+N, opening a collapsed explorer (DR-CD-01.1)', async () => {
    const fs = await openWorkspace()
    fireEvent.click(within(explorer()).getByRole('button', { name: 'Collapse explorer' }))
    fireEvent.keyDown(window, { key: 'n', altKey: true })
    typeName('New file name', 'quick')
    await waitFor(() => expect(fs.has('quick.md')).toBe(true))
  })

  it('rejects bad and taken names inline, and writes nothing (FR-CD-003)', async () => {
    const fs = await openWorkspace()
    const before = fs.list()
    fireEvent.click(newFileButton())
    for (const [name, message] of [
      ['', 'Enter a name.'],
      ['a:b', /can’t contain/],
      ['claude', 'claude.md already exists here.'],
      ['notes.txt', /Use \.md or \.markdown/],
    ] as const) {
      typeName('New file name', name)
      await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(message))
      expect(nameField('New file name')).toBeInTheDocument()
    }
    expect(fs.list()).toEqual(before)
    expect(fs.writes).toEqual([])
  })

  it('cancels with Escape (FR-CD-004)', async () => {
    const fs = await openWorkspace()
    fireEvent.click(newFileButton())
    const field = nameField('New file name')
    fireEvent.change(field, { target: { value: 'draft' } })
    fireEvent.keyDown(field, { key: 'Escape' })
    expect(screen.queryByRole('textbox', { name: 'New file name' })).toBeNull()
    expect(fs.has('draft.md')).toBe(false)
  })

  it('autosaves the previous file first (FR-CD-005, KIMP-031)', async () => {
    const fs = await openWorkspace()
    fireEvent.click(item('.claude'))
    fireEvent.click(item('rules'))
    await openFile('frontend.md', 'Frontend rules')
    fireEvent.change(activePanel().getByLabelText('Frontmatter YAML'), {
      target: { value: 'paths: []' },
    })
    fireEvent.click(newFileButton())
    typeName('New file name', 'backend')
    await waitFor(() => expect(fs.has('.claude/rules/backend.md')).toBe(true))
    expect(fs.read('.claude/rules/frontend.md')).toBe(
      RULES.replace('paths:\n  - "src/**"', 'paths: []'),
    )
  })

  it('leaves an untouched new file empty when switching away', async () => {
    const fs = await openWorkspace()
    fireEvent.click(newFileButton())
    typeName('New file name', 'empty')
    await waitFor(() => expect(item('empty.md')).toHaveAttribute('aria-current', 'page'))
    await openFile('CLAUDE.md', 'Claude')
    expect(fs.bytes('empty.md')).toHaveLength(0)
    expect(fs.writes).toEqual([])
  })
})

describe('create a file with no folder open (KIMP-001 HLR-CD-02)', () => {
  it('asks where to save it, suggesting untitled.md, then opens it (FR-CD-006, FR-CD-007)', async () => {
    const fs = new FakeFileSystem('elsewhere', { 'untitled.md': 'old text' })
    const picker = vi.fn(async () => fs.fileHandle('untitled.md'))
    window.showSaveFilePicker = picker
    render(<App />)
    fireEvent.click(within(explorer()).getByRole('button', { name: 'New file' }))
    await waitFor(() => expect(activePanel().getByTestId('editor')).toBeInTheDocument())
    expect(picker).toHaveBeenCalledWith(expect.objectContaining({ suggestedName: 'untitled.md' }))
    // The browser asked about replacing it: the new file starts empty.
    expect(fs.bytes('untitled.md')).toHaveLength(0)
    expect(screen.getByTestId('save-status')).toHaveTextContent('Saved')
    expect(within(explorer()).getByText('No folder open.')).toBeInTheDocument()
  })

  it('starts with Alt+N too, and cancelling creates nothing (FR-CD-006)', async () => {
    const picker = vi.fn(async () => {
      throw new DOMException('cancelled', 'AbortError')
    })
    window.showSaveFilePicker = picker
    render(<App />)
    fireEvent.keyDown(window, { key: 'n', altKey: true })
    await waitFor(() => expect(picker).toHaveBeenCalled())
    await sleep(50)
    expect(screen.queryByTestId('editor')).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('create folders (KIMP-033 HLR-MF-01)', () => {
  it('creates a folder from the header and keeps it while empty (DR-MF-01.1, DR-MF-01.2)', async () => {
    const fs = await openWorkspace()
    fireEvent.click(item('docs'))
    fireEvent.click(within(explorer()).getByRole('button', { name: 'New folder' }))
    typeName('New folder name', 'adr')
    await waitFor(() => expect(item('adr')).toBeInTheDocument())
    expect(fs.list('docs/adr')).toEqual([])
    // Rescans leave folders with no Markdown out, but not one created in this session.
    fireEvent.focus(window)
    await sleep(CHECK_INTERVAL_MS + 500)
    expect(item('adr')).toBeInTheDocument()
  })

  it('validates the name like file names, and starts with Alt+Shift+N (DR-MF-01.1)', async () => {
    const fs = await openWorkspace()
    fireEvent.keyDown(window, { key: 'N', altKey: true, shiftKey: true })
    typeName('New folder name', 'Docs')
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('already exists'))
    typeName('New folder name', 'a|b')
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('can’t contain'))
    expect(fs.list()).toEqual(['.claude', 'CLAUDE.md', 'docs', 'notes.txt'])
  })
})

describe('rename (KIMP-033 HLR-MF-02)', () => {
  it('renames with F2 and Enter, and cancels with Escape (DR-MF-02.1)', async () => {
    const fs = await openWorkspace()
    fireEvent.click(item('CLAUDE.md'))
    fireEvent.keyDown(tree(), { key: 'F2' })
    const field = nameField('New name')
    expect(field).toHaveValue('CLAUDE.md')
    fireEvent.keyDown(field, { key: 'Escape' })
    expect(fs.has('CLAUDE.md')).toBe(true)

    fireEvent.keyDown(tree(), { key: 'F2' })
    typeName('New name', 'AGENTS.md')
    await waitFor(() => expect(item('AGENTS.md')).toBeInTheDocument())
    expect(fs.has('CLAUDE.md')).toBe(false)
    expect(fs.read('AGENTS.md')).toBe('# Claude\n')
  })

  it('renames from the context menu', async () => {
    const fs = await openWorkspace()
    const menu = openMenu(item('docs'))
    fireEvent.click(within(menu).getByRole('menuitem', { name: /Rename/ }))
    await waitFor(() => expect(nameField('New name')).toHaveFocus())
    typeName('New name', 'documentation')
    await waitFor(() => expect(item('documentation')).toBeInTheDocument())
    expect(fs.list('documentation')).toEqual(['api', 'guide.md', 'logo.png'])
  })

  it('asks before a Markdown file loses its extension (FR-MF-001)', async () => {
    const fs = await openWorkspace()
    fireEvent.click(item('CLAUDE.md'))
    fireEvent.keyDown(tree(), { key: 'F2' })
    typeName('New name', 'CLAUDE.txt')
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('disappear from the explorer')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(fs.has('CLAUDE.md')).toBe(true)

    typeName('New name', 'CLAUDE.txt')
    fireEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Rename' }),
    )
    await waitFor(() => expect(fs.has('CLAUDE.txt')).toBe(true))
    expect(queryItem('CLAUDE.md')).toBeNull()
  })

  it('rejects a name that exists, ignoring case, and changes nothing (FR-MF-002)', async () => {
    const fs = await openWorkspace()
    fireEvent.click(item('CLAUDE.md'))
    fireEvent.keyDown(tree(), { key: 'F2' })
    typeName('New name', 'Notes.txt')
    // The extension confirmation comes first; then the name is checked.
    fireEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Rename' }),
    )
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('already exists'))
    expect(fs.read('notes.txt')).toBe('not markdown')
    expect(fs.has('CLAUDE.md')).toBe(true)
  })

  it('saves the current file first, and keeps it open under its new name (DR-MF-02.2)', async () => {
    const fs = await openWorkspace()
    fireEvent.click(item('.claude'))
    fireEvent.click(item('rules'))
    await openFile('frontend.md', 'Frontend rules')
    fireEvent.change(activePanel().getByLabelText('Frontmatter YAML'), {
      target: { value: 'paths: []' },
    })
    fireEvent.keyDown(tree(), { key: 'F2' })
    typeName('New name', 'web.md')
    await waitFor(() => expect(item('web.md')).toHaveAttribute('aria-current', 'page'))
    expect(fs.read('.claude/rules/web.md')).toContain('paths: []')
    expect(screen.getByTestId('save-status')).toHaveTextContent('Saved')
    // Still the same file: more edits save under the new name, with no conflict.
    fireEvent.change(activePanel().getByLabelText('Frontmatter YAML'), {
      target: { value: 'paths: [x]' },
    })
    await waitFor(() => expect(fs.read('.claude/rules/web.md')).toContain('paths: [x]'), {
      timeout: 3000,
    })
    expect(fs.has('.claude/rules/frontend.md')).toBe(false)
  })

  it('notices a change another tool made just before the rename (DR-MF-02.2, KIMP-026 DR-EC-02.1)', async () => {
    const fs = await openWorkspace()
    await openFile('CLAUDE.md', 'Claude')
    fireEvent.keyDown(tree(), { key: 'F2' })
    // Before the next check of the disk sees it.
    fs.writeExternally('CLAUDE.md', '# Changed by another tool\n')
    typeName('New name', 'AGENTS.md')
    await waitFor(() => expect(item('AGENTS.md')).toHaveAttribute('aria-current', 'page'))
    await waitFor(() => expect(editorText()).toContain('Changed by another tool'), {
      timeout: CHECK_INTERVAL_MS + 2000,
    })
    expect(fs.read('AGENTS.md')).toBe('# Changed by another tool\n')
  })

  it('renames the folder holding the current file, by copying when move() fails (DR-MF-02.2, DR-MF-02.3)', async () => {
    const fs = await openWorkspace()
    fs.moveSupport = 'files'
    await openGuide()
    const menu = openMenu(item('docs'))
    fireEvent.click(within(menu).getByRole('menuitem', { name: /Rename/ }))
    await waitFor(() => expect(nameField('New name')).toHaveFocus())
    typeName('New name', 'documentation')
    await waitFor(() => expect(item('guide.md')).toHaveAttribute('title', 'documentation/guide.md'))
    expect(item('guide.md')).toHaveAttribute('aria-current', 'page')
    expect(fs.read('documentation/guide.md')).toBe(GUIDE)
    // The next check finds the file where it now is: no "deleted" banner.
    fireEvent.focus(window)
    await sleep(300)
    expect(screen.getByTestId('save-status')).toHaveTextContent('Saved')
  })

  it('reports a partial folder copy and keeps the original (FR-MF-003)', async () => {
    const fs = await openWorkspace()
    fs.moveSupport = 'none'
    fs.writesLeft = 1
    const menu = openMenu(item('docs'))
    fireEvent.click(within(menu).getByRole('menuitem', { name: /Rename/ }))
    await waitFor(() => expect(nameField('New name')).toHaveFocus())
    typeName('New name', 'documentation')
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('partial copy was left at documentation'),
    )
    expect(fs.read('docs/guide.md')).toBe(GUIDE)
  })
})

describe('delete (KIMP-033 HLR-MF-03)', () => {
  it('asks first, naming the file and warning there is no Recycle Bin (DR-MF-03.1)', async () => {
    const fs = await openWorkspace()
    fireEvent.click(item('CLAUDE.md'))
    fireEvent.keyDown(tree(), { key: 'Delete' })
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('Delete CLAUDE.md?')
    expect(dialog).toHaveTextContent('Recycle Bin')
    expect(dialog).toHaveTextContent('restored with Git')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(fs.has('CLAUDE.md')).toBe(true)
  })

  it('counts the files in a folder, and deletes it with them (DR-MF-03.2)', async () => {
    const fs = await openWorkspace()
    const menu = openMenu(item('docs'))
    fireEvent.click(within(menu).getByRole('menuitem', { name: /Delete/ }))
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('the 3 files in it')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(queryItem('docs')).toBeNull())
    expect(fs.has('docs')).toBe(false)
  })

  it('deleting the current file clears the editor and moves to the next item (DR-MF-03.3)', async () => {
    const fs = await openWorkspace()
    fireEvent.click(item('docs'))
    fireEvent.click(item('api'))
    await openFile('index.md', 'API')
    fireEvent.keyDown(tree(), { key: 'Delete' })
    fireEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
    )
    await waitFor(() => expect(screen.queryByTestId('editor')).toBeNull())
    expect(fs.has('docs/api/index.md')).toBe(false)
    expect(tree()).toHaveFocus()
    const active = tree().getAttribute('aria-activedescendant')
    expect(document.getElementById(active!)).toHaveAccessibleName('guide.md')
  })
})

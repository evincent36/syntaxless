// Workspace workflows through the whole app: open a folder, browse, load and save
// (KIMP-002, KIMP-003, KIMP-025), against an in-memory file system.

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LARGE_FILE_BYTES, SETTLE_DELAY_MS } from '@/modules/document-management'
import { activePanel } from '@/test/active-tab'
import { FakeFileSystem, type FakeTree } from '@/test/fake-file-system'
import { App } from './App'

const RULES = '---\r\npaths:\r\n  - "src/**"\r\n---\r\n\r\n# Frontend rules\r\n\r\nUse React.\r\n'

const repoTree = (): FakeTree => ({
  'CLAUDE.md': '# Claude\n\nSee @docs/glossary.md\n',
  'README.md': '# Readme\n',
  'package.json': '{}',
  '.claude': { rules: { 'frontend.md': RULES } },
  '.git': { 'ORIG.md': 'x' },
  node_modules: { lib: { 'README.md': 'x' } },
  docs: {
    'glossary.md': '# Glossary\n',
    'guide.md': '# Guide\n',
    deep: { 'notes.md': '# Notes\n' },
  },
})

afterEach(() => {
  vi.useRealTimers()
  delete window.showDirectoryPicker
  delete window.showOpenFilePicker
  document.title = ''
})

async function openRepo(tree: FakeTree = repoTree()) {
  const fs = new FakeFileSystem('Kimeru-md', tree)
  window.showDirectoryPicker = vi.fn(async () => fs.rootHandle)
  render(<App />)
  fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: 'Open folder' }))
  await waitFor(() => expect(screen.getByRole('tree')).toBeInTheDocument())
  await waitFor(() => expect(screen.queryByLabelText('Scanning folder')).toBeNull())
  return fs
}

const tree = () => screen.getByRole('tree')
const item = (name: string) => within(tree()).getByRole('treeitem', { name })
const itemNames = () =>
  within(tree())
    .getAllByRole('treeitem')
    .map((row) => row.textContent)
const editorText = () => document.querySelector('[data-active] .ProseMirror')?.textContent ?? ''
const status = () => screen.getByTestId('save-status').textContent

async function openFile(name: string, expected: string) {
  fireEvent.click(item(name))
  await waitFor(() => expect(editorText()).toContain(expected))
}

function editFrontmatter(value: string) {
  fireEvent.change(activePanel().getByLabelText('Frontmatter YAML'), { target: { value } })
}

describe('start screen (KIMP-002 DR-OP-01.2)', () => {
  it('offers Open folder and Open file with a note about Edge and Chrome (FR-OP-004)', () => {
    window.showDirectoryPicker = vi.fn()
    render(<App />)
    const main = within(screen.getByRole('main'))
    expect(main.getByRole('button', { name: 'Open folder' })).toBeEnabled()
    expect(main.getByRole('button', { name: 'Open file' })).toBeInTheDocument()
    expect(main.getByText(/Folder access needs Edge or Chrome/)).toBeInTheDocument()
    expect(document.querySelector('[data-active] .ProseMirror')).toBeNull()
  })

  it('also offers Open folder in the empty explorer (DR-OP-01.1)', () => {
    window.showDirectoryPicker = vi.fn()
    render(<App />)
    const explorer = within(screen.getByRole('complementary', { name: 'Explorer' }))
    expect(explorer.getByRole('button', { name: 'Open folder' })).toBeInTheDocument()
  })
})

describe('opening a folder (KIMP-002 HLR-OP-01, KIMP-025 HLR-XP-01)', () => {
  it('shows the Markdown tree with the folder name in the header and tab title (FR-OP-003, DR-XP-01.1)', async () => {
    await openRepo()
    expect(window.showDirectoryPicker).toHaveBeenCalledWith({ mode: 'readwrite' })
    expect(itemNames()).toEqual(['.claude', 'docs', 'CLAUDE.md', 'README.md'])
    expect(screen.getByTestId('explorer-title')).toHaveTextContent('Kimeru-md')
    expect(document.title).toBe('Kimeru-md - Kimeru-MarkDown')
  })

  it('shows an empty state in the editor area until a file is selected (KIMP-005 DR-WY-01.3)', async () => {
    await openRepo()
    const main = within(screen.getByRole('main'))
    expect(main.getByText('Select a file in the explorer.')).toBeInTheDocument()
    expect(screen.queryByTestId('editor')).toBeNull()
  })

  it('changes nothing when the picker is cancelled', async () => {
    window.showDirectoryPicker = vi.fn(async () => {
      throw new DOMException('cancelled', 'AbortError')
    })
    render(<App />)
    fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: 'Open folder' }))
    await waitFor(() => expect(window.showDirectoryPicker).toHaveBeenCalled())
    expect(screen.queryByRole('tree')).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('explains why permission is needed when it is refused (FR-OP-001)', async () => {
    const fs = new FakeFileSystem('repo', { 'a.md': 'x' })
    fs.permission = 'prompt'
    fs.grantOnRequest = false
    window.showDirectoryPicker = vi.fn(async () => fs.rootHandle)
    render(<App />)
    fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: 'Open folder' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /needs permission to read and save files/,
    )
    expect(screen.queryByRole('tree')).toBeNull()
  })

  it('saves the current file before replacing the workspace (FR-OP-002)', async () => {
    const fs = await openRepo()
    fireEvent.click(item('.claude'))
    fireEvent.click(item('rules'))
    await openFile('frontend.md', 'Frontend rules')
    editFrontmatter('paths: []')
    const next = new FakeFileSystem('other', { 'other.md': '# Other\n' })
    window.showDirectoryPicker = vi.fn(async () => next.rootHandle)
    fireEvent.click(screen.getByRole('button', { name: 'Open another folder' }))
    await waitFor(() => expect(itemNames()).toEqual(['other.md']))
    expect(fs.read('.claude/rules/frontend.md')).toContain('paths: []')
    expect(document.querySelector('[data-active] .ProseMirror')).toBeNull()
    expect(document.title).toBe('other - Kimeru-MarkDown')
  })
})

describe('browsing the tree (KIMP-025)', () => {
  it('expands and collapses folders on click, folders first (DR-XP-01.4)', async () => {
    await openRepo()
    fireEvent.click(item('docs'))
    expect(item('docs')).toHaveAttribute('aria-expanded', 'true')
    expect(itemNames()).toEqual([
      '.claude',
      'docs',
      'deep',
      'glossary.md',
      'guide.md',
      'CLAUDE.md',
      'README.md',
    ])
    fireEvent.click(item('docs'))
    expect(itemNames()).toEqual(['.claude', 'docs', 'CLAUDE.md', 'README.md'])
  })

  it('opens a clicked file, highlights it and shows its path and name (DR-XP-02.1, DR-XP-02.2, FR-OP-007)', async () => {
    await openRepo()
    await openFile('CLAUDE.md', 'Claude')
    expect(item('CLAUDE.md')).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByTestId('explorer-title')).toHaveTextContent('CLAUDE.md')
    expect(screen.getByTestId('file-path')).toHaveTextContent('CLAUDE.md')
    expect(status()).toBe('Saved')
  })

  it('shows the path relative to the workspace root (FR-OP-007)', async () => {
    await openRepo()
    fireEvent.click(item('docs'))
    fireEvent.click(item('deep'))
    await openFile('notes.md', 'Notes')
    expect(screen.getByTestId('file-path')).toHaveTextContent(/^docs\/deep\/notes\.md$/)
  })

  it('moves with the keyboard (DR-XP-02.3)', async () => {
    await openRepo()
    const keys = (key: string) => fireEvent.keyDown(tree(), { key })
    const cursorOn = (name: string) =>
      expect(tree()).toHaveAttribute('aria-activedescendant', item(name).id)
    keys('Home')
    cursorOn('.claude')
    keys('ArrowRight')
    expect(item('.claude')).toHaveAttribute('aria-expanded', 'true')
    keys('ArrowRight')
    cursorOn('rules')
    keys('ArrowLeft')
    cursorOn('.claude')
    keys('ArrowLeft')
    expect(item('.claude')).toHaveAttribute('aria-expanded', 'false')
    keys('ArrowDown')
    cursorOn('docs')
    keys('Enter')
    expect(item('docs')).toHaveAttribute('aria-expanded', 'true')
    keys('End')
    cursorOn('README.md')
    keys('ArrowUp')
    cursorOn('CLAUDE.md')
    keys('g')
    cursorOn('glossary.md')
    keys('g')
    cursorOn('guide.md')
  })

  it('loads only the file the user settles on (FR-XP-005)', async () => {
    const fs = await openRepo()
    const keys = (key: string) => fireEvent.keyDown(tree(), { key })
    keys('End')
    keys('ArrowUp')
    await new Promise((resolve) => setTimeout(resolve, SETTLE_DELAY_MS / 3))
    keys('ArrowDown')
    await waitFor(() => expect(editorText()).toContain('Readme'))
    expect(fs.reads).toEqual(['README.md'])
  })

  it('expands the folders of the current file (DR-XP-02.2)', async () => {
    await openRepo()
    const filter = screen.getByLabelText('Filter files')
    fireEvent.change(filter, { target: { value: 'notes' } })
    await openFile('notes.md', 'Notes')
    fireEvent.keyDown(filter, { key: 'Escape' })
    expect(item('docs')).toHaveAttribute('aria-expanded', 'true')
    expect(item('deep')).toHaveAttribute('aria-expanded', 'true')
    expect(item('notes.md')).toHaveAttribute('aria-selected', 'true')
  })

  it('filters the whole tree by name or path, and Escape clears (DR-XP-03.1, FR-XP-006, FR-XP-007)', async () => {
    await openRepo()
    const filter = screen.getByLabelText('Filter files')
    fireEvent.change(filter, { target: { value: 'NOTES' } })
    expect(itemNames()).toEqual(['docs', 'deep', 'notes.md'])
    fireEvent.change(filter, { target: { value: '.claude/rules' } })
    expect(itemNames()).toEqual(['.claude', 'rules', 'frontend.md'])
    fireEvent.change(filter, { target: { value: 'zzz' } })
    expect(screen.getByText('No matching files.')).toBeInTheDocument()
    fireEvent.keyDown(filter, { key: 'Escape' })
    expect(filter).toHaveValue('')
    expect(itemNames()).toEqual(['.claude', 'docs', 'CLAUDE.md', 'README.md'])
  })

  it('moves from the filter box into the results with Down (FR-XP-007)', async () => {
    await openRepo()
    const filter = screen.getByLabelText('Filter files')
    fireEvent.change(filter, { target: { value: 'guide' } })
    fireEvent.keyDown(filter, { key: 'ArrowDown' })
    expect(tree()).toHaveFocus()
    expect(tree()).toHaveAttribute('aria-activedescendant', item('docs').id)
  })

  it('collapses and shows the explorer with the button and Ctrl+Shift+E (DR-XP-01.5)', async () => {
    await openRepo()
    fireEvent.click(screen.getByRole('button', { name: 'Collapse explorer' }))
    expect(screen.queryByRole('tree')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Show explorer' }))
    expect(screen.getByRole('tree')).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'E', ctrlKey: true, shiftKey: true })
    expect(screen.queryByRole('tree')).toBeNull()
    fireEvent.keyDown(window, { key: 'E', ctrlKey: true, shiftKey: true })
    expect(screen.getByRole('tree')).toBeInTheDocument()
  })

  it('resizes the explorer from its edge (DR-XP-01.5)', async () => {
    await openRepo()
    const edge = screen.getByRole('separator', { name: 'Resize explorer' })
    const width = Number(edge.getAttribute('aria-valuenow'))
    fireEvent.keyDown(edge, { key: 'ArrowRight' })
    expect(Number(edge.getAttribute('aria-valuenow'))).toBe(width + 16)
    fireEvent.pointerDown(edge, { clientX: 300, pointerId: 1 })
    fireEvent.pointerMove(edge, { clientX: 400, pointerId: 1 })
    fireEvent.pointerUp(edge, { pointerId: 1 })
    expect(Number(edge.getAttribute('aria-valuenow'))).toBe(width + 116)
  })
})

describe('loading files (KIMP-002 HLR-OP-02)', () => {
  it('loads the file with its frontmatter, as UTF-8 (FR-OP-005)', async () => {
    await openRepo()
    fireEvent.click(item('.claude'))
    fireEvent.click(item('rules'))
    await openFile('frontend.md', 'Frontend rules')
    expect(activePanel().getByLabelText('Frontmatter YAML')).toHaveValue('paths:\n  - "src/**"')
  })

  it('keeps the previous file open when a file can no longer be read (FR-OP-008)', async () => {
    const fs = await openRepo()
    await openFile('CLAUDE.md', 'Claude')
    fs.remove('README.md')
    fireEvent.click(item('README.md'))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't open README.md: the file no longer exists.",
    )
    expect(editorText()).toContain('Claude')
    expect(screen.getByTestId('file-path')).toHaveTextContent('CLAUDE.md')
  })

  it('warns before loading a file over 1 MB, and Cancel keeps the previous file (FR-OP-009)', async () => {
    const big = `# Big\n\n${'x'.repeat(LARGE_FILE_BYTES)}\n`
    await openRepo({ 'big.md': big, 'small.md': '# Small\n' })
    await openFile('small.md', 'Small')
    fireEvent.click(item('big.md'))
    const prompt = await screen.findByRole('alertdialog', { name: 'Large file' })
    expect(prompt).toHaveTextContent('big.md is 1.0 MB')
    fireEvent.click(within(prompt).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(editorText()).toContain('Small')

    fireEvent.click(item('big.md'))
    fireEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Open anyway' }),
    )
    await waitFor(() => expect(editorText()).toContain('Big'), { timeout: 10_000 })
  }, 20_000)

  it('opens a file that is not valid UTF-8 read-only, with a warning (FR-OP-010)', async () => {
    const latin1 = new Uint8Array([0x23, 0x20, 0x43, 0x61, 0x66, 0xe9, 0x0a])
    const fs = await openRepo({ 'latin1.md': latin1 })
    fireEvent.click(item('latin1.md'))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "latin1.md isn't valid UTF-8. It's open read-only",
    )
    await waitFor(() =>
      expect(document.querySelector('[data-active] .ProseMirror')).toHaveAttribute(
        'contenteditable',
        'false',
      ),
    )
    expect(status()).toBe('Read-only')
    fireEvent.keyDown(window, { key: 's', ctrlKey: true })
    await act(async () => {})
    expect(fs.writes).toEqual([])
  })
})

describe('opening a single file (KIMP-002 HLR-OP-03)', () => {
  it('opens a picked file with the Markdown filter and saves it in place (FR-OP-011, FR-OP-012)', async () => {
    const fs = new FakeFileSystem('anywhere', { 'single.md': '---\nx: 1\n---\n# Single\n' })
    window.showDirectoryPicker = vi.fn()
    window.showOpenFilePicker = vi.fn(async () => [fs.fileHandle('single.md')])
    render(<App />)
    fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: 'Open file' }))
    await waitFor(() => expect(editorText()).toContain('Single'))
    expect(window.showOpenFilePicker).toHaveBeenCalledWith({
      types: [{ description: 'Markdown files', accept: { 'text/markdown': ['.md', '.markdown'] } }],
      excludeAcceptAllOption: true,
      multiple: false,
    })
    expect(screen.queryByRole('tree')).toBeNull()
    editFrontmatter('x: 2')
    fireEvent.keyDown(window, { key: 's', ctrlKey: true })
    await waitFor(() => expect(fs.read('single.md')).toBe('---\nx: 2\n---\n# Single\n'))
  })

  it('falls back to an upload that cannot be saved in place in other browsers (FR-OP-012)', async () => {
    render(<App />)
    expect(
      within(screen.getByRole('main')).getByRole('button', { name: 'Open folder' }),
    ).toBeDisabled()
    const upload = new File(['# Uploaded\n'], 'uploaded.md', { lastModified: 1 })
    fireEvent.change(screen.getByTestId('upload-file'), { target: { files: [upload] } })
    await waitFor(() => expect(editorText()).toContain('Uploaded'))
    expect(status()).toBe('Read-only: this browser can’t save in place')
  })
})

describe('saving (KIMP-003)', () => {
  async function openRules() {
    const fs = await openRepo()
    fireEvent.click(item('.claude'))
    fireEvent.click(item('rules'))
    await openFile('frontend.md', 'Frontend rules')
    return fs
  }

  const save = () => fireEvent.keyDown(window, { key: 's', ctrlKey: true })

  it('Ctrl+S saves at once without the browser dialog, changing only the edited lines (DR-SV-02.1, FR-SV-003, FR-SV-006)', async () => {
    const fs = await openRules()
    editFrontmatter('paths:\n  - "web/**"')
    await waitFor(() => expect(status()).toBe('Unsaved changes'))
    const event = new KeyboardEvent('keydown', { key: 's', ctrlKey: true, cancelable: true })
    window.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    await waitFor(() => expect(status()).toBe('Saved'))
    expect(fs.read('.claude/rules/frontend.md')).toBe(RULES.replace('src/**', 'web/**'))
  })

  it('shows Unsaved changes only while the text differs from the saved copy (FR-SV-007)', async () => {
    await openRules()
    editFrontmatter('paths: []')
    await waitFor(() => expect(status()).toBe('Unsaved changes'))
    editFrontmatter('paths:\n  - "src/**"')
    await waitFor(() => expect(status()).toBe('Saved'))
  })

  it('writes nothing when nothing changed, so the modified time stays (FR-SV-001)', async () => {
    const fs = await openRules()
    const before = fs.lastModified('.claude/rules/frontend.md')
    save()
    await waitFor(() => expect(status()).toBe('Saved'))
    editFrontmatter('paths:\n  - "src/**"')
    save()
    await waitFor(() => expect(status()).toBe('Saved'))
    expect(fs.writes).toEqual([])
    expect(fs.lastModified('.claude/rules/frontend.md')).toBe(before)
  })

  it('saves the current file before switching to another (DR-XP-02.1)', async () => {
    const fs = await openRules()
    editFrontmatter('paths: []')
    await openFile('CLAUDE.md', 'Claude')
    expect(fs.read('.claude/rules/frontend.md')).toBe(
      RULES.replace('paths:\r\n  - "src/**"', 'paths: []'),
    )
  })

  it('does not overwrite a file another tool changed, and keeps it open (FR-SV-002, KIMP-040 DR-TS-04.2)', async () => {
    const fs = await openRules()
    editFrontmatter('paths: []')
    fs.writeExternally('.claude/rules/frontend.md', '# Rewritten by Claude Code\n')
    save()
    await waitFor(() => expect(status()).toBe('Changed on disk'))
    expect(fs.read('.claude/rules/frontend.md')).toBe('# Rewritten by Claude Code\n')
    // Opening another file leaves the conflict open in its tab, marked, with nothing written.
    await openFile('CLAUDE.md', 'Claude')
    const rulesTab = screen.getByRole('tab', { name: 'frontend.md' })
    expect(within(rulesTab).getByRole('img', { name: 'Conflict' })).toBeInTheDocument()
    expect(fs.read('.claude/rules/frontend.md')).toBe('# Rewritten by Claude Code\n')
    fireEvent.click(rulesTab)
    await waitFor(() => expect(status()).toBe('Changed on disk'))
    expect(screen.getByRole('alertdialog', { name: 'Changed on disk' })).toBeInTheDocument()
  })

  it('keeps the edits when a write fails, and the next save retries (FR-SV-005)', async () => {
    const fs = await openRules()
    editFrontmatter('paths: []')
    fs.failWrites = 'QuotaExceededError'
    save()
    await waitFor(() => expect(status()).toBe('Save failed: the disk is full'))
    expect(activePanel().getByLabelText('Frontmatter YAML')).toHaveValue('paths: []')
    fs.failWrites = null
    save()
    await waitFor(() => expect(status()).toBe('Saved'))
    expect(fs.read('.claude/rules/frontend.md')).toContain('paths: []')
  })

  it('asks for access again on Ctrl+S, and offers Grant access when refused (FR-SV-009)', async () => {
    const fs = await openRules()
    editFrontmatter('paths: []')
    fs.permission = 'prompt'
    fs.grantOnRequest = false
    save()
    await waitFor(() => expect(status()).toBe('Save failed: access needed'))
    expect(fs.permissionRequests).toBe(1)
    fs.grantOnRequest = true
    fireEvent.click(screen.getByRole('button', { name: 'Grant access' }))
    await waitFor(() => expect(status()).toBe('Saved'))
    expect(screen.queryByRole('button', { name: 'Grant access' })).toBeNull()
    expect(fs.read('.claude/rules/frontend.md')).toContain('paths: []')
  })

  it('does not ask for access when saving before a switch (FR-SV-009)', async () => {
    const fs = await openRules()
    editFrontmatter('paths: []')
    fs.permission = 'prompt'
    fireEvent.click(item('CLAUDE.md'))
    await waitFor(() => expect(status()).toBe('Save failed: access needed'))
    expect(fs.permissionRequests).toBe(0)
  })
})

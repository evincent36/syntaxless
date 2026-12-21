// Session restore (KIMP-039) through the whole app, against an in-memory file system. The
// IndexedDB store is replaced by an in-memory record (jsdom has no IndexedDB); the real store is
// covered by session-store.test.ts and tests/e2e/session-restore.spec.ts.

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ExplorerLayout } from '@/modules/document-management'
import { FakeFileSystem, type FakeTree } from '@/test/fake-file-system'
import { App } from './App'

interface StoredRecord {
  kind: 'folder' | 'file'
  handle: FileSystemDirectoryHandle | FileSystemFileHandle
  currentPath: string | null
  tabs?: { path: string; preview: boolean }[]
  explorer: ExplorerLayout
}

const store = vi.hoisted(() => ({ record: null as StoredRecord | null }))

vi.mock('@/modules/document-management/session-store', () => ({
  canRemember: () => true,
  loadWorkspace: vi.fn(async () => store.record),
  rememberWorkspace: vi.fn(async (record: StoredRecord) => {
    store.record = record
  }),
  forgetWorkspace: vi.fn(async () => {
    store.record = null
  }),
}))

const repoTree = (): FakeTree => ({
  'README.md': '# Readme\n',
  docs: { 'guide.md': '# Guide\n', deep: { 'notes.md': '# Notes\n' } },
})

const layout = (patch: Partial<ExplorerLayout> = {}): ExplorerLayout => ({
  open: true,
  width: 280,
  expanded: [],
  ...patch,
})

function remember(fs: FakeFileSystem, currentPath: string | null, explorer = layout()) {
  store.record = { kind: 'folder', handle: fs.rootHandle, currentPath, explorer }
}

beforeEach(() => {
  store.record = null
  window.showDirectoryPicker = vi.fn()
})

afterEach(() => {
  delete window.showDirectoryPicker
  document.title = ''
})

const main = () => within(screen.getByRole('main'))
const tree = () => screen.getByRole('tree')
const item = (name: string) => within(tree()).getByRole('treeitem', { name })
const editorText = () => document.querySelector('[data-active] .ProseMirror')?.textContent ?? ''
const menuBar = () => screen.getByRole('menubar', { name: 'Menu bar' })

function openMenu(name: string) {
  const trigger = within(menuBar()).getByRole('menuitem', { name })
  trigger.focus()
  fireEvent.keyDown(trigger, { key: 'Enter' })
  return screen.getByRole('menu')
}

function menuItem(menu: HTMLElement, name: RegExp): HTMLElement {
  const found = [
    ...menu.querySelectorAll<HTMLElement>('[role="menuitem"], [role="menuitemcheckbox"]'),
  ].find((element) => name.test(element.textContent ?? ''))
  if (!found) throw new Error(`No menu item ${name}`)
  return found
}

async function choose(menuName: string, itemName: RegExp) {
  fireEvent.click(menuItem(openMenu(menuName), itemName))
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
}

async function openRepo(fs = new FakeFileSystem('repo', repoTree())) {
  window.showDirectoryPicker = vi.fn(async () => fs.rootHandle)
  render(<App />)
  fireEvent.click(await main().findByRole('button', { name: 'Open folder' }))
  await waitFor(() => expect(screen.queryByLabelText('Scanning folder')).toBeNull())
  return fs
}

describe('restoring the workspace (KIMP-039 HLR-SR-02)', () => {
  it('reopens the folder, the current file and the explorer layout without asking (DR-SR-02.1, FR-SR-001)', async () => {
    const fs = new FakeFileSystem('repo', repoTree())
    remember(fs, 'docs/deep/notes.md', layout({ width: 340, expanded: ['docs'] }))
    render(<App />)
    // DR-SR-02.6: the start screen doesn't flash while checking.
    expect(main().queryByRole('button', { name: 'Open folder' })).toBeNull()
    await waitFor(() => expect(editorText()).toContain('Notes'))
    expect(item('docs')).toHaveAttribute('aria-expanded', 'true')
    expect(item('deep')).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('separator', { name: 'Resize explorer' })).toHaveAttribute(
      'aria-valuenow',
      '340',
    )
    expect(fs.permissionRequests).toBe(0)
  })

  it('restores a collapsed explorer', async () => {
    const fs = new FakeFileSystem('repo', repoTree())
    remember(fs, 'README.md', layout({ open: false }))
    render(<App />)
    await waitFor(() => expect(editorText()).toContain('Readme'))
    expect(screen.queryByRole('tree')).toBeNull()
    expect(screen.getByRole('button', { name: 'Show explorer' })).toBeInTheDocument()
  })

  it('restores the outline collapsed or at its width (KIMP-030 DR-OL-03.2)', async () => {
    const fs = new FakeFileSystem('repo', repoTree())
    remember(fs, 'README.md', layout({ outline: { open: false, width: 300 } }))
    const view = render(<App />)
    await waitFor(() => expect(editorText()).toContain('Readme'))
    expect(screen.queryByRole('complementary', { name: 'Outline' })).toBeNull()
    view.unmount()
    remember(fs, 'README.md', layout({ outline: { open: true, width: 300 } }))
    render(<App />)
    await waitFor(() => expect(editorText()).toContain('Readme'))
    expect(screen.getByRole('separator', { name: 'Resize outline' })).toHaveAttribute(
      'aria-valuenow',
      '300',
    )
  })

  it('opens the outline at its default width for a record from before the outline', async () => {
    const fs = new FakeFileSystem('repo', repoTree())
    remember(fs, 'README.md')
    render(<App />)
    await waitFor(() => expect(editorText()).toContain('Readme'))
    expect(screen.getByRole('separator', { name: 'Resize outline' })).toHaveAttribute(
      'aria-valuenow',
      '240',
    )
  })

  it('reads the restored file from disk, with changes made while Kimeru-MarkDown was closed (DR-SR-03.1)', async () => {
    const fs = new FakeFileSystem('repo', repoTree())
    remember(fs, 'README.md')
    fs.writeExternally('README.md', '# Changed by Claude Code\n')
    render(<App />)
    await waitFor(() => expect(editorText()).toContain('Changed by Claude Code'))
    expect(fs.reads).toContain('README.md')
  })

  it('reopens a single file on its own', async () => {
    const fs = new FakeFileSystem('repo', repoTree())
    store.record = {
      kind: 'file',
      handle: fs.fileHandle('docs/guide.md'),
      currentPath: null,
      explorer: layout(),
    }
    render(<App />)
    await waitFor(() => expect(editorText()).toContain('Guide'))
    expect(screen.queryByRole('tree')).toBeNull()
  })

  it('offers Reopen when the browser needs permission again, and restores on the click (DR-SR-02.2)', async () => {
    const fs = new FakeFileSystem('repo', repoTree())
    fs.permission = 'prompt'
    remember(fs, 'README.md')
    render(<App />)
    const reopen = await main().findByRole('button', { name: 'Reopen repo' })
    expect(main().getByRole('button', { name: 'Open folder' })).toBeInTheDocument()
    expect(fs.permissionRequests).toBe(0)
    fireEvent.click(reopen)
    await waitFor(() => expect(editorText()).toContain('Readme'))
    expect(fs.permissionRequests).toBe(1)
    expect(item('README.md')).toHaveAttribute('aria-selected', 'true')
  })

  it('keeps the start screen and the remembered workspace when permission is refused (FR-SR-002)', async () => {
    const fs = new FakeFileSystem('repo', repoTree())
    fs.permission = 'prompt'
    fs.grantOnRequest = false
    remember(fs, 'README.md')
    render(<App />)
    fireEvent.click(await main().findByRole('button', { name: 'Reopen repo' }))
    await waitFor(() => expect(fs.permissionRequests).toBe(1))
    expect(main().getByRole('button', { name: 'Reopen repo' })).toBeInTheDocument()
    expect(screen.queryByRole('tree')).toBeNull()
    expect(store.record?.handle).toBe(fs.rootHandle)
  })

  it('forgets a folder that no longer exists, with a notice (DR-SR-02.3)', async () => {
    const fs = new FakeFileSystem('repo', repoTree())
    remember(fs, 'README.md')
    // eslint-disable-next-line require-yield
    fs.root.values = async function* () {
      throw new DOMException('repo not found', 'NotFoundError')
    }
    render(<App />)
    expect(await screen.findByText(/Couldn't open the folder repo/)).toBeInTheDocument()
    expect(main().getByRole('button', { name: 'Open folder' })).toBeInTheDocument()
    expect(main().queryByRole('button', { name: /Reopen/ })).toBeNull()
    expect(store.record).toBeNull()
  })

  it('opens the folder with no file when the current file is gone (DR-SR-02.4)', async () => {
    const fs = new FakeFileSystem('repo', repoTree())
    remember(fs, 'docs/removed.md')
    render(<App />)
    expect(await main().findByText('Select a file in the explorer.')).toBeInTheDocument()
    expect(item('README.md')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows the start screen when nothing is remembered', async () => {
    render(<App />)
    expect(await main().findByRole('button', { name: 'Open folder' })).toBeInTheDocument()
    expect(main().queryByRole('button', { name: /Reopen/ })).toBeNull()
  })
})

describe('remembering the workspace (KIMP-039 HLR-SR-01)', () => {
  it('remembers the folder, the current file and the explorer layout as they change (DR-SR-01.1)', async () => {
    const fs = await openRepo()
    expect(store.record).toMatchObject({ kind: 'folder', currentPath: null })
    expect(store.record?.handle).toBe(fs.rootHandle)
    fireEvent.click(item('docs'))
    fireEvent.click(item('guide.md'))
    await waitFor(() => expect(editorText()).toContain('Guide'))
    await waitFor(() => expect(store.record?.currentPath).toBe('docs/guide.md'))
    expect(store.record?.explorer.expanded).toEqual(['docs'])
    const separator = screen.getByRole('separator', { name: 'Resize explorer' })
    fireEvent.keyDown(separator, { key: 'ArrowRight' })
    expect(store.record?.explorer.width).toBe(296)
    fireEvent.click(screen.getByRole('button', { name: 'Collapse explorer' }))
    expect(store.record?.explorer.open).toBe(false)
    // KIMP-030 DR-OL-03.2: the outline's width and open state too.
    fireEvent.keyDown(screen.getByRole('separator', { name: 'Resize outline' }), {
      key: 'ArrowLeft',
    })
    expect(store.record?.explorer.outline).toEqual({ open: true, width: 256 })
    fireEvent.click(screen.getByRole('button', { name: 'Collapse outline' }))
    expect(store.record?.explorer.outline).toEqual({ open: false, width: 256 })
  })

  it('replaces the remembered workspace when another folder is opened (DR-SR-02.5)', async () => {
    await openRepo()
    fireEvent.click(item('docs'))
    const other = new FakeFileSystem('other', { 'other.md': '# Other\n' })
    window.showDirectoryPicker = vi.fn(async () => other.rootHandle)
    fireEvent.click(screen.getByRole('button', { name: 'Open another folder' }))
    await waitFor(() => expect(item('other.md')).toBeInTheDocument())
    expect(store.record?.handle).toBe(other.rootHandle)
    expect(store.record?.explorer.expanded).toEqual([])
  })
})

describe('restoring the open tabs (KIMP-040 HLR-TS-05)', () => {
  const tabNames = () =>
    within(screen.getByRole('tablist', { name: 'Open files' }))
      .getAllByRole('tab')
      .map((tab) => tab.ariaLabel)
  const activeTabName = () =>
    within(screen.getByRole('tablist', { name: 'Open files' }))
      .getAllByRole('tab')
      .find((tab) => tab.getAttribute('aria-selected') === 'true')?.ariaLabel

  it('remembers every tab in order, which is the preview tab, and the active one (DR-TS-05.1)', async () => {
    await openRepo()
    fireEvent.click(item('README.md'))
    fireEvent.doubleClick(item('README.md'))
    await waitFor(() => expect(editorText()).toContain('Readme'))
    fireEvent.click(item('docs'))
    fireEvent.click(item('guide.md'))
    await waitFor(() => expect(editorText()).toContain('Guide'))
    await waitFor(() =>
      expect(store.record).toMatchObject({
        currentPath: 'docs/guide.md',
        tabs: [
          { path: 'README.md', preview: false },
          { path: 'docs/guide.md', preview: true },
        ],
      }),
    )
  })

  it('reopens every tab in order and the active one, reading only the active file; a missing file is skipped (DR-TS-05.1, DR-TS-05.3)', async () => {
    const fs = new FakeFileSystem('repo', repoTree())
    store.record = {
      kind: 'folder',
      handle: fs.rootHandle,
      currentPath: 'docs/guide.md',
      tabs: [
        { path: 'README.md', preview: false },
        { path: 'docs/gone.md', preview: false },
        { path: 'docs/guide.md', preview: false },
        { path: 'docs/deep/notes.md', preview: true },
      ],
      explorer: layout(),
    }
    render(<App />)
    await waitFor(() => expect(editorText()).toContain('Guide'))
    expect(tabNames()).toEqual(['README.md', 'guide.md', 'notes.md'])
    expect(activeTabName()).toBe('guide.md')
    expect(screen.getByRole('tab', { name: 'notes.md' })).toHaveAttribute('data-preview')
    expect(fs.reads).toEqual(['docs/guide.md'])
    // DR-TS-05.3: a restored tab opens its file the first time it's shown.
    fireEvent.click(screen.getByRole('tab', { name: 'README.md' }))
    await waitFor(() => expect(editorText()).toContain('Readme'))
    expect(fs.reads).toEqual(['docs/guide.md', 'README.md'])
  })

  it('skips a tab whose file was deleted before it was first shown (DR-TS-05.1)', async () => {
    const fs = new FakeFileSystem('repo', repoTree())
    store.record = {
      kind: 'folder',
      handle: fs.rootHandle,
      currentPath: 'docs/guide.md',
      tabs: [
        { path: 'docs/guide.md', preview: false },
        { path: 'README.md', preview: false },
      ],
      explorer: layout(),
    }
    render(<App />)
    await waitFor(() => expect(editorText()).toContain('Guide'))
    fs.remove('README.md')
    fireEvent.click(screen.getByRole('tab', { name: 'README.md' }))
    await waitFor(() => expect(tabNames()).toEqual(['guide.md']))
    expect(editorText()).toContain('Guide')
  })

  it('reads a record from before tabs as one tab (ADR-0007)', async () => {
    const fs = new FakeFileSystem('repo', repoTree())
    remember(fs, 'README.md')
    render(<App />)
    await waitFor(() => expect(editorText()).toContain('Readme'))
    expect(tabNames()).toEqual(['README.md'])
  })

  it('of single files opened without a folder, remembers only the active one (DR-TS-05.2)', async () => {
    const fs = new FakeFileSystem('repo', repoTree())
    let next = 'README.md'
    window.showOpenFilePicker = vi.fn(async () => [fs.fileHandle(next)])
    render(<App />)
    fireEvent.click(await main().findByRole('button', { name: 'Open file' }))
    await waitFor(() => expect(editorText()).toContain('Readme'))
    next = 'docs/guide.md'
    await choose('File', /^Open file/)
    await waitFor(() => expect(editorText()).toContain('Guide'))
    expect(tabNames()).toEqual(['README.md', 'guide.md'])
    await waitFor(() => expect(store.record?.handle.name).toBe('guide.md'))
    expect(store.record).toMatchObject({ kind: 'file' })
    delete window.showOpenFilePicker
  })
})

describe('File > Close folder (KIMP-039 HLR-SR-04)', () => {
  it('saves, shows the start screen and forgets the workspace (DR-SR-04.1)', async () => {
    const fs = await openRepo()
    fireEvent.click(item('README.md'))
    await waitFor(() => expect(editorText()).toContain('Readme'))
    await choose('Format', /^Heading 2/)
    await waitFor(() =>
      expect(document.querySelector('[data-active] .ProseMirror h2')).not.toBeNull(),
    )
    await choose('File', /^Close folder/)
    expect(await main().findByRole('button', { name: 'Open folder' })).toBeInTheDocument()
    expect(fs.read('README.md')).toBe('## Readme\n')
    expect(screen.queryByRole('tree')).toBeNull()
    expect(store.record).toBeNull()
  })

  it('is Close file for a single file, and disabled with nothing open', async () => {
    const fs = new FakeFileSystem('repo', repoTree())
    window.showOpenFilePicker = vi.fn(async () => [fs.fileHandle('README.md')])
    render(<App />)
    await main().findByRole('button', { name: 'Open folder' })
    const file = openMenu('File')
    expect(menuItem(file, /^Close folder/)).toHaveAttribute('data-disabled')
    fireEvent.keyDown(file, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    fireEvent.click(main().getByRole('button', { name: 'Open file' }))
    await waitFor(() => expect(editorText()).toContain('Readme'))
    expect(store.record).toMatchObject({ kind: 'file' })
    await choose('File', /^Close file/)
    expect(await main().findByRole('button', { name: 'Open file' })).toBeInTheDocument()
    expect(store.record).toBeNull()
    delete window.showOpenFilePicker
  })

  it('stays open when the edits can’t be saved because the file changed on disk (FR-SR-003)', async () => {
    const fs = await openRepo()
    fireEvent.click(item('README.md'))
    await waitFor(() => expect(editorText()).toContain('Readme'))
    await choose('Format', /^Heading 2/)
    await waitFor(() =>
      expect(document.querySelector('[data-active] .ProseMirror h2')).not.toBeNull(),
    )
    fs.writeExternally('README.md', '# Rewritten\n')
    await choose('File', /^Close folder/)
    await waitFor(() =>
      expect(screen.getByTestId('save-status')).toHaveTextContent('Changed on disk'),
    )
    expect(item('README.md')).toBeInTheDocument()
    expect(store.record).not.toBeNull()
  })
})

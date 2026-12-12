// Tabs (KIMP-040) through the whole app, against an in-memory file system. These use real timers:
// autosave waits 1 s.

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { activePanel } from '@/test/active-tab'
import { FakeFileSystem } from '@/test/fake-file-system'
import { App } from './App'

const RULES = '---\npaths:\n  - "src/**"\n---\n\n# Frontend rules\n'
const RULES_PATH = '.claude/rules/frontend.md'

afterEach(() => {
  delete window.showDirectoryPicker
  delete window.showOpenFilePicker
})

const tree = () => screen.getByRole('tree')
const item = (name: string) => within(tree()).getByRole('treeitem', { name })
const strip = () => screen.getByRole('tablist', { name: 'Open files' })
const tab = (name: string) => within(strip()).getByRole('tab', { name })
const tabNames = () =>
  screen.queryByRole('tablist')
    ? within(strip())
        .getAllByRole('tab')
        .map((t) => t.ariaLabel)
    : []
const activeTabName = () =>
  within(strip())
    .getAllByRole('tab')
    .find((t) => t.getAttribute('aria-selected') === 'true')?.ariaLabel
const editorText = () => document.querySelector('[data-active] .ProseMirror')?.textContent ?? ''
const status = () => screen.getByTestId('save-status').textContent
const editFrontmatter = (value: string) =>
  fireEvent.change(activePanel().getByLabelText('Frontmatter YAML'), { target: { value } })

async function openRepo() {
  const fs = new FakeFileSystem('repo', {
    'CLAUDE.md': '# Claude\n',
    'README.md': '# Readme\n',
    '.claude': { rules: { 'frontend.md': RULES } },
    docs: { 'guide.md': '# Guide\n', 'glossary.md': '# Glossary\n' },
  })
  window.showDirectoryPicker = vi.fn(async () => fs.rootHandle)
  render(<App />)
  fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: 'Open folder' }))
  await waitFor(() => expect(screen.queryByLabelText('Scanning folder')).toBeNull())
  await waitFor(() => expect(item('docs')).toBeInTheDocument())
  return fs
}

/** Clicks a file in the explorer: it opens in the preview tab. */
async function preview(name: string, expected: string) {
  fireEvent.click(item(name))
  await waitFor(() => expect(editorText()).toContain(expected))
}

/** Double-clicks a file in the explorer: it opens in a permanent tab. */
async function keep(name: string, expected: string) {
  fireEvent.click(item(name))
  fireEvent.doubleClick(item(name))
  await waitFor(() => expect(editorText()).toContain(expected))
  await waitFor(() => expect(tab(name)).not.toHaveAttribute('data-preview'))
}

async function openRules() {
  const fs = await openRepo()
  fireEvent.click(item('.claude'))
  fireEvent.click(item('rules'))
  await keep('frontend.md', 'Frontend rules')
  return fs
}

function pressKey(key: string, options: { alt?: boolean; ctrl?: boolean } = {}) {
  fireEvent.keyDown(document.activeElement ?? window, {
    key,
    altKey: options.alt ?? false,
    ctrlKey: options.ctrl ?? false,
  })
}

describe('the preview tab (HLR-TS-02)', () => {
  it('a click opens the file in one reusable preview tab, in italics (DR-TS-02.1)', async () => {
    await openRepo()
    await preview('CLAUDE.md', 'Claude')
    expect(tabNames()).toEqual(['CLAUDE.md'])
    expect(tab('CLAUDE.md')).toHaveAttribute('data-preview', 'true')
    expect(within(tab('CLAUDE.md')).getByText('CLAUDE.md')).toHaveClass('italic')
    await preview('README.md', 'Readme')
    expect(tabNames()).toEqual(['README.md'])
  })

  it('settling on a file with the arrow keys previews it too (DR-TS-02.1)', async () => {
    await openRepo()
    await preview('CLAUDE.md', 'Claude')
    fireEvent.keyDown(tree(), { key: 'ArrowDown' })
    await waitFor(() => expect(editorText()).toContain('Readme'))
    expect(tabNames()).toEqual(['README.md'])
  })

  it('becomes permanent when its file is edited (DR-TS-02.2)', async () => {
    await openRepo()
    fireEvent.click(item('.claude'))
    fireEvent.click(item('rules'))
    await preview('frontend.md', 'Frontend rules')
    expect(tab('frontend.md')).toHaveAttribute('data-preview')
    editFrontmatter('paths: []')
    await waitFor(() => expect(tab('frontend.md')).not.toHaveAttribute('data-preview'))
    await preview('CLAUDE.md', 'Claude')
    expect(tabNames()).toEqual(['frontend.md', 'CLAUDE.md'])
  })

  it('becomes permanent on a double-click in the explorer or on the tab (DR-TS-02.2)', async () => {
    await openRepo()
    await keep('CLAUDE.md', 'Claude')
    await preview('README.md', 'Readme')
    fireEvent.doubleClick(tab('README.md'))
    expect(tab('README.md')).not.toHaveAttribute('data-preview')
    fireEvent.click(item('docs'))
    await preview('guide.md', 'Guide')
    expect(tabNames()).toEqual(['CLAUDE.md', 'README.md', 'guide.md'])
  })
})

describe('opening and switching tabs (HLR-TS-01)', () => {
  it('opening a file that has a tab activates it (FR-TS-001)', async () => {
    await openRepo()
    await keep('CLAUDE.md', 'Claude')
    await keep('README.md', 'Readme')
    await preview('CLAUDE.md', 'Claude')
    expect(tabNames()).toEqual(['CLAUDE.md', 'README.md'])
    expect(activeTabName()).toBe('CLAUDE.md')
  })

  it('a new tab opens to the right of the active one', async () => {
    await openRepo()
    await keep('CLAUDE.md', 'Claude')
    await keep('README.md', 'Readme')
    fireEvent.click(tab('CLAUDE.md'))
    await waitFor(() => expect(activeTabName()).toBe('CLAUDE.md'))
    fireEvent.click(item('docs'))
    await keep('guide.md', 'Guide')
    expect(tabNames()).toEqual(['CLAUDE.md', 'guide.md', 'README.md'])
  })

  it('keeps each tab’s editor while it’s open, hidden when not active (DR-TS-01.1)', async () => {
    await openRules()
    editFrontmatter('paths: []')
    const rulesEditor = document.querySelector('[data-active] .ProseMirror')
    await keep('CLAUDE.md', 'Claude')
    const hidden = rulesEditor?.closest('[role="tabpanel"]')
    expect(hidden).toHaveClass('invisible')
    expect(hidden).toHaveAttribute('inert')
    fireEvent.click(tab('frontend.md'))
    await waitFor(() => expect(activeTabName()).toBe('frontend.md'))
    // The same editor, with its edits: nothing was reloaded.
    expect(document.querySelector('[data-active] .ProseMirror')).toBe(rulesEditor)
    expect(activePanel().getByLabelText('Frontmatter YAML')).toHaveValue('paths: []')
  })

  it('Quick open gives a permanent tab (FR-TS-002)', async () => {
    await openRepo()
    await preview('CLAUDE.md', 'Claude')
    fireEvent.keyDown(window, { key: 'p', ctrlKey: true })
    const search = screen.getByRole('combobox', { name: 'Search files by name' })
    fireEvent.change(search, { target: { value: 'glossary' } })
    fireEvent.keyDown(search, { key: 'Enter' })
    await waitFor(() => expect(editorText()).toContain('Glossary'))
    expect(tab('glossary.md')).not.toHaveAttribute('data-preview')
    expect(tabNames()).toEqual(['CLAUDE.md', 'glossary.md'])
  })

  it('New file gives a permanent tab (FR-TS-002)', async () => {
    await openRepo()
    await preview('CLAUDE.md', 'Claude')
    fireEvent.keyDown(window, { key: 'n', altKey: true })
    const name = screen.getByRole('textbox', { name: 'New file name' })
    fireEvent.change(name, { target: { value: 'setup' } })
    fireEvent.keyDown(name, { key: 'Enter' })
    await waitFor(() => expect(activeTabName()).toBe('setup.md'))
    expect(tab('setup.md')).not.toHaveAttribute('data-preview')
    expect(tabNames()).toEqual(['CLAUDE.md', 'setup.md'])
  })

  it('shows a dot while edits are unsaved, and the path on hover (FR-TS-003)', async () => {
    await openRules()
    expect(tab('frontend.md')).toHaveAttribute('title', RULES_PATH)
    expect(within(tab('frontend.md')).queryByRole('img', { name: 'Unsaved changes' })).toBeNull()
    editFrontmatter('paths: []')
    await waitFor(() =>
      expect(
        within(tab('frontend.md')).getByRole('img', { name: 'Unsaved changes' }),
      ).toBeInTheDocument(),
    )
    await waitFor(() => expect(status()).toBe('Saved'), { timeout: 2000 })
    expect(within(tab('frontend.md')).queryByRole('img', { name: 'Unsaved changes' })).toBeNull()
  })

  it('shows a warning icon on a read-only tab (FR-TS-003)', async () => {
    const fs = await openRepo()
    fs.writeExternally('README.md', new Uint8Array([0x23, 0x20, 0xff, 0xfe, 0x0a]))
    await preview('README.md', '\ufffd')
    expect(within(tab('README.md')).getByRole('img', { name: 'Read-only' })).toBeInTheDocument()
  })

  it('reorders tabs by dragging (FR-TS-004)', async () => {
    await openRepo()
    await keep('CLAUDE.md', 'Claude')
    await keep('README.md', 'Readme')
    fireEvent.click(item('docs'))
    await keep('guide.md', 'Guide')
    fireEvent.dragStart(tab('guide.md'))
    fireEvent.dragOver(tab('CLAUDE.md'))
    fireEvent.drop(tab('CLAUDE.md'))
    expect(tabNames()).toEqual(['guide.md', 'CLAUDE.md', 'README.md'])
    // The active tab and its editor are unchanged.
    expect(activeTabName()).toBe('guide.md')
    expect(editorText()).toContain('Guide')
  })

  it('the explorer and the status bar follow the active tab (DR-TS-01.2)', async () => {
    await openRepo()
    await keep('CLAUDE.md', 'Claude')
    await keep('README.md', 'Readme')
    fireEvent.click(tab('CLAUDE.md'))
    await waitFor(() => expect(screen.getByTestId('file-path')).toHaveTextContent('CLAUDE.md'))
    expect(item('CLAUDE.md')).toHaveAttribute('aria-selected', 'true')
    expect(item('README.md')).toHaveAttribute('aria-selected', 'false')
  })

  it('Alt+PgDn and Alt+PgUp go to the next and previous tab, wrapping round (DR-TS-01.3)', async () => {
    await openRepo()
    await keep('CLAUDE.md', 'Claude')
    await keep('README.md', 'Readme')
    pressKey('PageDown', { alt: true })
    await waitFor(() => expect(activeTabName()).toBe('CLAUDE.md'))
    expect(editorText()).toContain('Claude')
    pressKey('PageUp', { alt: true })
    await waitFor(() => expect(activeTabName()).toBe('README.md'))
  })

  it('the tab strip works from the keyboard: arrows, Enter and Delete (DR-TS-01.3)', async () => {
    await openRepo()
    await keep('CLAUDE.md', 'Claude')
    await keep('README.md', 'Readme')
    act(() => tab('README.md').focus())
    fireEvent.keyDown(tab('README.md'), { key: 'ArrowLeft' })
    expect(tab('CLAUDE.md')).toHaveFocus()
    expect(activeTabName()).toBe('README.md')
    fireEvent.keyDown(tab('CLAUDE.md'), { key: 'Enter' })
    await waitFor(() => expect(activeTabName()).toBe('CLAUDE.md'))
    fireEvent.keyDown(tab('CLAUDE.md'), { key: 'Delete' })
    await waitFor(() => expect(tabNames()).toEqual(['README.md']))
    await waitFor(() => expect(tab('README.md')).toHaveFocus())
  })

  it('a newly opened tab starts at the top; an open tab keeps its scroll (DR-TS-01.4)', async () => {
    await openRepo()
    await keep('CLAUDE.md', 'Claude')
    const panel = document.querySelector<HTMLElement>('[data-active]')!
    panel.scrollTop = 120
    await keep('README.md', 'Readme')
    expect(document.querySelector<HTMLElement>('[data-active]')!.scrollTop).toBe(0)
    fireEvent.click(tab('CLAUDE.md'))
    await waitFor(() => expect(activeTabName()).toBe('CLAUDE.md'))
    expect(document.querySelector<HTMLElement>('[data-active]')).toBe(panel)
    expect(panel.scrollTop).toBe(120)
  })
})

describe('closing tabs (HLR-TS-03)', () => {
  it('closes from the close button, a middle-click and Alt+W (DR-TS-03.1)', async () => {
    await openRepo()
    await keep('CLAUDE.md', 'Claude')
    await keep('README.md', 'Readme')
    fireEvent.click(item('docs'))
    await keep('guide.md', 'Guide')
    fireEvent.click(within(tab('README.md')).getByRole('button', { name: 'Close README.md' }))
    await waitFor(() => expect(tabNames()).toEqual(['CLAUDE.md', 'guide.md']))
    fireEvent(tab('CLAUDE.md'), new MouseEvent('auxclick', { bubbles: true, button: 1 }))
    await waitFor(() => expect(tabNames()).toEqual(['guide.md']))
    pressKey('w', { alt: true })
    await waitFor(() => expect(tabNames()).toEqual([]))
  })

  it('File > Close tab closes the active tab (DR-TS-03.1)', async () => {
    await openRepo()
    await keep('CLAUDE.md', 'Claude')
    await keep('README.md', 'Readme')
    const trigger = within(screen.getByRole('menubar')).getByRole('menuitem', { name: 'File' })
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'Enter' })
    const closeItem = within(screen.getByRole('menu'))
      .getAllByRole('menuitem')
      .find((element) => element.textContent?.startsWith('Close tab'))!
    fireEvent.click(closeItem)
    await waitFor(() => expect(tabNames()).toEqual(['CLAUDE.md']))
  })

  it('the context menu has Close, Close others and Close all (DR-TS-03.1, OQ-03)', async () => {
    await openRepo()
    await keep('CLAUDE.md', 'Claude')
    await keep('README.md', 'Readme')
    fireEvent.click(item('docs'))
    await keep('guide.md', 'Guide')
    const menuOn = (name: string) => {
      fireEvent.contextMenu(tab(name))
      return within(screen.getByRole('menu'))
    }
    const menu = menuOn('README.md')
    expect(menu.getAllByRole('menuitem').map((element) => element.textContent)).toEqual([
      'CloseAlt+W',
      'Close others',
      'Close all',
    ])
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    fireEvent.click(menuOn('README.md').getByRole('menuitem', { name: 'Close others' }))
    await waitFor(() => expect(tabNames()).toEqual(['README.md']))
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    fireEvent.click(menuOn('README.md').getByRole('menuitem', { name: 'Close all' }))
    await waitFor(() => expect(tabNames()).toEqual([]))
  })

  it('saves a tab’s edits before closing it (DR-TS-03.2)', async () => {
    const fs = await openRules()
    editFrontmatter('paths: []')
    pressKey('w', { alt: true })
    await waitFor(() => expect(tabNames()).toEqual([]))
    expect(fs.writes).toEqual([RULES_PATH])
    expect(fs.read(RULES_PATH)).toContain('paths: []')
  })

  it('asks before closing a tab whose save fails, and writes nothing without a choice (DR-TS-03.2)', async () => {
    const fs = await openRules()
    fs.failWrites = 'NoModificationAllowedError'
    editFrontmatter('paths: []')
    pressKey('w', { alt: true })
    const dialog = await screen.findByRole('alertdialog', { name: 'Close without saving?' })
    expect(dialog).toHaveTextContent(`${RULES_PATH} couldn't be saved.`)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(tabNames()).toEqual(['frontend.md'])
    pressKey('w', { alt: true })
    const again = await screen.findByRole('alertdialog', { name: 'Close without saving?' })
    fireEvent.click(within(again).getByRole('button', { name: 'Close without saving' }))
    await waitFor(() => expect(tabNames()).toEqual([]))
    expect(fs.read(RULES_PATH)).toBe(RULES)
    expect(fs.writes).toEqual([])
  })

  it('asks before closing a tab with a conflict (DR-TS-03.2)', async () => {
    const fs = await openRules()
    editFrontmatter('paths: []')
    fs.writeExternally(RULES_PATH, '# Theirs\n')
    fireEvent.focus(window)
    await screen.findByRole('alertdialog', { name: 'Changed on disk' })
    fireEvent.click(within(tab('frontend.md')).getByRole('button', { name: 'Close frontend.md' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Close without saving?' })
    expect(dialog).toHaveTextContent('changed on disk while you had unsaved edits')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close without saving' }))
    await waitFor(() => expect(tabNames()).toEqual([]))
    expect(fs.read(RULES_PATH)).toBe('# Theirs\n')
  })

  it('activates the tab to the right, or the left for the last one; none left shows the empty state (DR-TS-03.3)', async () => {
    await openRepo()
    await keep('CLAUDE.md', 'Claude')
    await keep('README.md', 'Readme')
    fireEvent.click(item('docs'))
    await keep('guide.md', 'Guide')
    fireEvent.click(tab('README.md'))
    await waitFor(() => expect(activeTabName()).toBe('README.md'))
    pressKey('w', { alt: true })
    await waitFor(() => expect(activeTabName()).toBe('guide.md'))
    pressKey('w', { alt: true })
    await waitFor(() => expect(activeTabName()).toBe('CLAUDE.md'))
    expect(editorText()).toContain('Claude')
    pressKey('w', { alt: true })
    await waitFor(() =>
      expect(screen.getByText('Select a file in the explorer.')).toBeInTheDocument(),
    )
    expect(screen.queryByRole('tablist')).toBeNull()
  })

  it('opening another folder saves and closes every tab (DR-TS-03.4)', async () => {
    const fs = await openRules()
    editFrontmatter('paths: []')
    await keep('CLAUDE.md', 'Claude')
    fs.failWrites = null
    const other = new FakeFileSystem('other', { 'other.md': '# Other\n' })
    window.showDirectoryPicker = vi.fn(async () => other.rootHandle)
    fireEvent.keyDown(window, { key: 'o', ctrlKey: true })
    await waitFor(() => expect(item('other.md')).toBeInTheDocument())
    expect(tabNames()).toEqual([])
    expect(fs.read(RULES_PATH)).toContain('paths: []')
  })
})

describe('keeping every tab saved and up to date (HLR-TS-04)', () => {
  it('switching away from a tab saves its edits (DR-TS-04.1)', async () => {
    const fs = await openRules()
    editFrontmatter('paths: []')
    await keep('CLAUDE.md', 'Claude')
    await waitFor(() => expect(fs.writes).toEqual([RULES_PATH]))
    expect(tabNames()).toEqual(['frontend.md', 'CLAUDE.md'])
  })

  it('each tab autosaves after a pause in its own editing (DR-TS-04.1)', async () => {
    const fs = await openRules()
    fs.failWrites = 'NoModificationAllowedError'
    editFrontmatter('paths: []')
    // The save on switching fails, so the edits stay in the hidden tab.
    await keep('CLAUDE.md', 'Claude')
    await waitFor(() =>
      expect(within(tab('frontend.md')).getByRole('img', { name: 'Unsaved changes' })).toBeTruthy(),
    )
    fs.failWrites = null
    // Editing the hidden tab's frontmatter retries its own autosave.
    const hidden = document.querySelector<HTMLElement>('[role="tabpanel"]:not([data-active])')!
    fireEvent.change(within(hidden).getByLabelText('Frontmatter YAML'), {
      target: { value: 'paths: [x]' },
    })
    await waitFor(() => expect(fs.read(RULES_PATH)).toContain('paths: [x]'), { timeout: 2000 })
    expect(activeTabName()).toBe('CLAUDE.md')
  })

  it('reloads an unedited tab that changed on disk, and gives an edited one a conflict (DR-TS-04.2)', async () => {
    const fs = await openRules()
    fs.failWrites = 'NoModificationAllowedError'
    editFrontmatter('paths: []')
    fireEvent.click(item('docs'))
    await keep('guide.md', 'Guide')
    await keep('CLAUDE.md', 'Claude')
    fs.writeExternally('docs/guide.md', '# Guide by Claude Code\n')
    fs.writeExternally(RULES_PATH, '# Theirs\n')
    fireEvent.focus(window)
    await waitFor(() =>
      expect(within(tab('frontend.md')).getByRole('img', { name: 'Conflict' })).toBeTruthy(),
    )
    expect(screen.getByTestId('status-note')).toHaveTextContent(
      'Reloaded guide.md: changed on disk',
    )
    fireEvent.click(tab('guide.md'))
    await waitFor(() => expect(editorText()).toContain('Guide by Claude Code'))
    fireEvent.click(tab('frontend.md'))
    await screen.findByRole('alertdialog', { name: 'Changed on disk' })
    expect(fs.read(RULES_PATH)).toBe('# Theirs\n')
  })

  it('warns before the page closes if any tab has unsaved edits, and saves them on blur (DR-TS-04.3)', async () => {
    const fs = await openRules()
    fs.failWrites = 'NoModificationAllowedError'
    editFrontmatter('paths: []')
    await keep('CLAUDE.md', 'Claude')
    const unload = () => {
      const event = new Event('beforeunload', { cancelable: true })
      window.dispatchEvent(event)
      return event.defaultPrevented
    }
    expect(unload()).toBe(true)
    fs.failWrites = null
    fireEvent.blur(window)
    await waitFor(() => expect(fs.read(RULES_PATH)).toContain('paths: []'))
    expect(unload()).toBe(false)
  })

  it('renaming a folder keeps its tabs open under their new paths, without reloading (DR-TS-04.4)', async () => {
    const fs = await openRules()
    await keep('CLAUDE.md', 'Claude')
    const rulesPanel = document.querySelector('[role="tabpanel"]:not([data-active])')
    fireEvent.click(item('.claude'))
    fireEvent.keyDown(tree(), { key: 'F2' })
    const name = screen.getByRole('textbox', { name: 'New name' })
    fireEvent.change(name, { target: { value: 'config' } })
    fireEvent.keyDown(name, { key: 'Enter' })
    await waitFor(() =>
      expect(tab('frontend.md')).toHaveAttribute('title', 'config/rules/frontend.md'),
    )
    expect(fs.has('config/rules/frontend.md')).toBe(true)
    expect(document.querySelector('[role="tabpanel"]:not([data-active])')).toBe(rulesPanel)
  })

  it('deleting a file closes its tab (DR-TS-04.4)', async () => {
    await openRepo()
    await keep('CLAUDE.md', 'Claude')
    await keep('README.md', 'Readme')
    fireEvent.click(tab('CLAUDE.md'))
    await waitFor(() => expect(activeTabName()).toBe('CLAUDE.md'))
    fireEvent.keyDown(tree(), { key: 'ArrowDown' })
    await waitFor(() => expect(activeTabName()).toBe('README.md'))
    fireEvent.keyDown(tree(), { key: 'Delete' })
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete README.md?' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(tabNames()).toEqual(['CLAUDE.md']))
  })
})

describe('single files in tabs (DR-TS-05.2)', () => {
  it('files opened without a folder open in tabs of their own, once each (FR-TS-001, FR-TS-002)', async () => {
    const fs = new FakeFileSystem('files', { 'a.md': '# Alpha\n', 'b.md': '# Beta\n' })
    let next = 'a.md'
    window.showOpenFilePicker = vi.fn(async () => [fs.fileHandle(next)])
    render(<App />)
    const openFile = async (name: string) => {
      next = name
      const trigger = within(screen.getByRole('menubar')).getByRole('menuitem', { name: 'File' })
      trigger.focus()
      fireEvent.keyDown(trigger, { key: 'Enter' })
      const openItem = within(screen.getByRole('menu'))
        .getAllByRole('menuitem')
        .find((element) => element.textContent === 'Open file…')!
      fireEvent.click(openItem)
      await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
      await waitFor(() => expect(activeTabName()).toBe(name))
    }
    await openFile('a.md')
    expect(editorText()).toContain('Alpha')
    await openFile('b.md')
    expect(editorText()).toContain('Beta')
    expect(tabNames()).toEqual(['a.md', 'b.md'])
    expect(tab('a.md')).not.toHaveAttribute('data-preview')
    await openFile('a.md')
    expect(tabNames()).toEqual(['a.md', 'b.md'])
    expect(editorText()).toContain('Alpha')
  })
})

// The menu bar (KIMP-006) and the app's shortcuts (KIMP-017) through the whole app, against an
// in-memory file system.

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FakeFileSystem } from '@/test/fake-file-system'
import { App } from './App'

afterEach(() => {
  delete window.showDirectoryPicker
  vi.restoreAllMocks()
  localStorage.clear()
  delete document.documentElement.dataset.theme
})

const editorText = () => document.querySelector('[data-active] .ProseMirror')?.textContent ?? ''
const menuBar = () => screen.getByRole('menubar', { name: 'Menu bar' })
const trigger = (name: string) => within(menuBar()).getByRole('menuitem', { name })
const tree = () => screen.getByRole('tree')
const treeItem = (name: string) => within(tree()).getByRole('treeitem', { name })

/** Opens a menu from the keyboard, as Radix's trigger does with Enter. */
function openMenu(name: string) {
  trigger(name).focus()
  fireEvent.keyDown(trigger(name), { key: 'Enter' })
  return screen.getByRole('menu')
}

/** A menu's items: plain, checkbox or radio menu items. */
const menuItems = (menu: HTMLElement) => [
  ...menu.querySelectorAll<HTMLElement>('[role="menuitem"], [role="menuitemcheckbox"]'),
]

function menuItem(menu: HTMLElement, name: RegExp): HTMLElement {
  const found = menuItems(menu).find((item) => name.test(item.textContent ?? ''))
  if (!found) throw new Error(`No menu item ${name}`)
  return found
}

/** Opens View > Theme from the keyboard, and returns its submenu. */
function openThemeMenu() {
  const view = openMenu('View')
  const theme = menuItem(view, /^Theme$/)
  theme.focus()
  fireEvent.keyDown(theme, { key: 'ArrowRight' })
  const menus = screen.getAllByRole('menu')
  return menus[menus.length - 1]
}

/** Chooses an item; its action runs once the menu has closed. */
async function choose(menuName: string, itemName: RegExp) {
  fireEvent.click(menuItem(openMenu(menuName), itemName))
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
}

async function openWorkspace(files: Record<string, string> = { 'notes.md': 'First line.\n' }) {
  const fs = new FakeFileSystem('repo', files)
  window.showDirectoryPicker = vi.fn(async () => fs.rootHandle)
  render(<App />)
  fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: 'Open folder' }))
  await waitFor(() => expect(screen.queryByLabelText('Scanning folder')).toBeNull())
  return fs
}

async function openNotes() {
  const fs = await openWorkspace()
  fireEvent.click(treeItem('notes.md'))
  await waitFor(() => expect(editorText()).toContain('First line.'))
  return fs
}

describe('the menus (HLR-MN-01)', () => {
  it('has File, Edit, Format, Insert, View and Help (OQ-01)', () => {
    render(<App />)
    const names = within(menuBar())
      .getAllByRole('menuitem')
      .map((item) => item.textContent)
    expect(names).toEqual(['File', 'Edit', 'Format', 'Insert', 'View', 'Help'])
  })

  it('lists each menu’s items with their shortcuts (FR-MN-001 to 006, FR-MN-007)', async () => {
    await openNotes()
    const contents: Record<string, string[]> = {
      File: [
        'New fileAlt+N',
        'New folderAlt+Shift+N',
        'Open folder…Ctrl+O',
        'Open read-only folder…',
        'Open file…',
        'Quick open…Ctrl+P',
        'Close tabAlt+W',
        'Close folder',
        'SaveCtrl+S',
        'Save a copy…Ctrl+Shift+S',
        'RenameF2',
        'DeleteDelete',
      ],
      Edit: [
        'UndoCtrl+Z',
        'RedoCtrl+Y',
        'CutCtrl+X',
        'CopyCtrl+C',
        'PasteCtrl+V',
        'Paste as plain textCtrl+Shift+V',
        'Select allCtrl+A',
        'Delete blockCtrl+Shift+K',
        'FindCtrl+F',
        'ReplaceCtrl+H',
      ],
      Format: [
        'BoldCtrl+B',
        'ItalicCtrl+I',
        'StrikethroughCtrl+Alt+X',
        'Inline codeCtrl+E',
        'ParagraphCtrl+Alt+0',
        ...[1, 2, 3, 4, 5, 6].map((level) => `Heading ${level}Ctrl+Alt+${level}`),
        'BlockquoteCtrl+Shift+B',
      ],
      Insert: [
        'Link…Ctrl+K',
        'Image…',
        'Table',
        'Code blockCtrl+Alt+C',
        'Horizontal rule',
        'Bulleted listCtrl+Shift+8',
        'Numbered listCtrl+Shift+7',
        'Task listCtrl+Shift+9',
      ],
      View: [
        'ExplorerCtrl+Shift+E',
        'OutlineAlt+Shift+O',
        'Next tabAlt+PgDn',
        'Previous tabAlt+PgUp',
        'Go backAlt+Left',
        'Go forwardAlt+Right',
        'Theme',
      ],
      Help: ['Keyboard shortcutsCtrl+/', 'About Syntaxless'],
    }
    for (const [menuName, items] of Object.entries(contents)) {
      const menu = openMenu(menuName)
      const shown = menuItems(menu).map((item) => item.textContent)
      expect(shown, menuName).toEqual(items)
      fireEvent.keyDown(menu, { key: 'Escape' })
      await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    }
  })

  it('disables what can’t apply with nothing open (FR-MN-007)', () => {
    window.showDirectoryPicker = vi.fn()
    render(<App />)
    const file = openMenu('File')
    expect(menuItem(file, /^Save/)).toHaveAttribute('data-disabled')
    expect(menuItem(file, /^Rename/)).toHaveAttribute('data-disabled')
    expect(menuItem(file, /^Quick open/)).toHaveAttribute('data-disabled')
    expect(menuItem(file, /^Open folder/)).not.toHaveAttribute('data-disabled')
    fireEvent.keyDown(file, { key: 'Escape' })
    const format = openMenu('Format')
    for (const item of menuItems(format)) {
      expect(item, item.textContent!).toHaveAttribute('data-disabled')
    }
  })

  it('disables Undo and Redo with nothing to undo or redo, and checks the current block', async () => {
    await openNotes()
    const edit = openMenu('Edit')
    expect(menuItem(edit, /^Undo/)).toHaveAttribute('data-disabled')
    expect(menuItem(edit, /^Redo/)).toHaveAttribute('data-disabled')
    fireEvent.keyDown(edit, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    const format = openMenu('Format')
    expect(menuItem(format, /^Paragraph/)).toHaveAttribute('aria-checked', 'true')
    expect(menuItem(format, /^Heading 2/)).toHaveAttribute('aria-checked', 'false')
  })
})

describe('menu items run the shared commands (DR-MN-01.3)', () => {
  it('Format > Heading 2 changes the block, and Ctrl+S saves it', async () => {
    const fs = await openNotes()
    await choose('Format', /^Heading 2/)
    await waitFor(() =>
      expect(document.querySelector('[data-active] .ProseMirror h2')).not.toBeNull(),
    )
    // The focus is back in the editor.
    expect(document.activeElement).toBe(document.querySelector('[data-active] .ProseMirror'))
    fireEvent.keyDown(window, { key: 's', ctrlKey: true })
    await waitFor(() => expect(fs.read('notes.md')).toBe('## First line.\n'))
    expect(menuItem(openMenu('Format'), /^Heading 2/)).toHaveAttribute('aria-checked', 'true')
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    expect(menuItem(openMenu('Edit'), /^Undo/)).not.toHaveAttribute('data-disabled')
  })

  it('Edit > Undo takes the change back', async () => {
    const fs = await openNotes()
    await choose('Insert', /^Bulleted list/)
    await waitFor(() =>
      expect(document.querySelector('[data-active] .ProseMirror ul')).not.toBeNull(),
    )
    await choose('Edit', /^Undo/)
    await waitFor(() => expect(document.querySelector('[data-active] .ProseMirror ul')).toBeNull())
    fireEvent.keyDown(window, { key: 's', ctrlKey: true })
    await waitFor(() => expect(fs.read('notes.md')).toBe('First line.\n'))
  })

  it('Edit > Cut and Copy use the browser’s own cut and copy', async () => {
    await openNotes()
    const execCommand = vi.fn(() => true)
    document.execCommand = execCommand
    await choose('Edit', /^Copy/)
    expect(execCommand).toHaveBeenCalledWith('copy')
    await choose('Edit', /^Cut/)
    expect(execCommand).toHaveBeenCalledWith('cut')
  })

  it('File > Quick open and New file run the workspace commands', async () => {
    await openNotes()
    await choose('File', /^Quick open/)
    expect(await screen.findByRole('dialog', { name: /Quick open/i })).toBeInTheDocument()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await choose('File', /^New file/)
    expect(await screen.findByRole('textbox', { name: 'New file name' })).toHaveFocus()
  })

  it('File > Rename starts renaming the current file in the explorer', async () => {
    await openNotes()
    await choose('File', /^Rename/)
    const field = await screen.findByRole('textbox', { name: /name/i })
    expect(field).toHaveValue('notes.md')
  })

  it('File > Delete asks before deleting the current file', async () => {
    const fs = await openNotes()
    await choose('File', /^Delete/)
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('notes.md')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(fs.has('notes.md')).toBe(false))
  })

  it('View > Explorer hides and shows the explorer, with a check mark', async () => {
    await openNotes()
    expect(menuItem(openMenu('View'), /^Explorer/)).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(menuItem(screen.getByRole('menu'), /^Explorer/))
    await waitFor(() => expect(screen.queryByRole('tree')).toBeNull())
    expect(menuItem(openMenu('View'), /^Explorer/)).toHaveAttribute('aria-checked', 'false')
  })

  it('View > Outline hides and shows the outline, with a check mark (KIMP-030 DR-OL-03.1)', async () => {
    await openNotes()
    expect(screen.getByRole('complementary', { name: 'Outline' })).toBeInTheDocument()
    expect(menuItem(openMenu('View'), /^Outline/)).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(menuItem(screen.getByRole('menu'), /^Outline/))
    await waitFor(() => expect(screen.queryByRole('complementary', { name: 'Outline' })).toBeNull())
    expect(menuItem(openMenu('View'), /^Outline/)).toHaveAttribute('aria-checked', 'false')
  })

  it('View > Theme offers System, Light and Dark, System by default (KIMP-038 FR-TH-001)', async () => {
    await openNotes()
    const themes = openThemeMenu()
    const radios = within(themes).getAllByRole('menuitemradio')
    expect(radios.map((item) => item.textContent)).toEqual(['System', 'Light', 'Dark'])
    expect(within(themes).getByRole('menuitemradio', { name: 'System' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
  })

  it('View > Theme > Dark applies and remembers the dark theme (FR-TH-001, FR-TH-003)', async () => {
    await openNotes()
    fireEvent.click(within(openThemeMenu()).getByRole('menuitemradio', { name: 'Dark' }))
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('kimerumd.theme')).toBe('dark')
    expect(document.activeElement).toBe(document.querySelector('[data-active] .ProseMirror'))
    expect(within(openThemeMenu()).getByRole('menuitemradio', { name: 'Dark' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
  })

  it('Help > About shows what Syntaxless is', async () => {
    render(<App />)
    await choose('Help', /^About/)
    expect(await screen.findByRole('dialog', { name: 'Syntaxless' })).toBeInTheDocument()
  })
})

describe('the menus from the keyboard (HLR-MN-02)', () => {
  it('F10 focuses the menu bar, and Escape gives the focus back to the editor (DR-MN-02.1)', async () => {
    await openNotes()
    fireEvent.keyDown(window, { key: 'F10' })
    expect(trigger('File')).toHaveFocus()
    fireEvent.keyDown(trigger('File'), { key: 'Escape' })
    expect(document.activeElement).toBe(document.querySelector('[data-active] .ProseMirror'))
  })

  it('Alt pressed and released on its own focuses the menu bar (OQ-02)', async () => {
    await openNotes()
    fireEvent.keyDown(window, { key: 'Alt', altKey: true })
    const keyUp = new KeyboardEvent('keyup', { key: 'Alt', bubbles: true, cancelable: true })
    window.dispatchEvent(keyUp)
    expect(keyUp.defaultPrevented).toBe(true)
    expect(trigger('File')).toHaveFocus()
    // Alt again gives the focus back.
    fireEvent.keyDown(window, { key: 'Alt', altKey: true })
    fireEvent.keyUp(window, { key: 'Alt' })
    expect(document.activeElement).toBe(document.querySelector('[data-active] .ProseMirror'))
  })

  it('Alt with another key doesn’t focus the menu bar', async () => {
    await openNotes()
    fireEvent.keyDown(window, { key: 'Alt', altKey: true })
    fireEvent.keyDown(window, { key: 'ArrowLeft', altKey: true })
    fireEvent.keyUp(window, { key: 'Alt' })
    expect(menuBar()).not.toContainElement(document.activeElement as HTMLElement)
  })

  it('Escape in an open menu closes it and gives the focus back to the editor', async () => {
    await openNotes()
    const menu = openMenu('Format')
    fireEvent.keyDown(menu, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    expect(document.activeElement).toBe(document.querySelector('[data-active] .ProseMirror'))
  })
})

describe('app shortcuts (KIMP-017)', () => {
  it('Ctrl+/ shows every shortcut, grouped (DR-KS-03.1)', async () => {
    render(<App />)
    const event = new KeyboardEvent('keydown', {
      key: '/',
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    })
    window.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    const dialog = await screen.findByRole('dialog', { name: 'Keyboard shortcuts' })
    for (const group of ['File', 'Edit', 'Inline', 'Blocks', 'View', 'Help']) {
      expect(within(dialog).getByRole('region', { name: group })).toBeInTheDocument()
    }
    const blocks = within(dialog).getByRole('region', { name: 'Blocks' })
    expect(blocks).toHaveTextContent('BlockquoteCtrl+Shift+B')
    const edit = within(dialog).getByRole('region', { name: 'Edit' })
    expect(edit).toHaveTextContent('RedoCtrl+YCtrl+Shift+Z')
  })

  it('Ctrl+O opens a folder and never the browser’s Open file dialog (DR-KS-02.1)', async () => {
    const fs = new FakeFileSystem('repo', { 'a.md': '# A\n' })
    window.showDirectoryPicker = vi.fn(async () => fs.rootHandle)
    render(<App />)
    const event = new KeyboardEvent('keydown', {
      key: 'o',
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    })
    window.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    await waitFor(() => expect(treeItem('a.md')).toBeInTheDocument())
  })

  it('Ctrl+F, Ctrl+H, F3 and Shift+F3 work the find bar, never the browser’s find or History (KIMP-032)', async () => {
    await openNotes()
    const press = (init: KeyboardEventInit) => {
      const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
      window.dispatchEvent(event)
      return event.defaultPrevented
    }
    expect(press({ key: 'f', ctrlKey: true })).toBe(true)
    const find = await screen.findByRole('textbox', { name: 'Find' })
    expect(find).toHaveFocus()
    expect(screen.queryByRole('textbox', { name: 'Replace with' })).toBeNull()
    expect(press({ key: 'h', ctrlKey: true })).toBe(true)
    expect(await screen.findByRole('textbox', { name: 'Replace with' })).toBeInTheDocument()
    fireEvent.change(find, { target: { value: 'line' } })
    expect(screen.getByRole('status')).toHaveTextContent('1 of 1')
    expect(press({ key: 'F3' })).toBe(true)
    expect(press({ key: 'F3', shiftKey: true })).toBe(true)
    expect(screen.getByRole('status')).toHaveTextContent('1 of 1')
  })
})

describe('Edit > Find and Replace (KIMP-032 DR-FR-01.1, DR-FR-02.1)', () => {
  it('open the find bar, with the replace field for Replace', async () => {
    await openNotes()
    await choose('Edit', /^Find/)
    expect(await screen.findByRole('textbox', { name: 'Find' })).toHaveFocus()
    expect(screen.queryByRole('textbox', { name: 'Replace with' })).toBeNull()
    await choose('Edit', /^Replace/)
    expect(screen.getByRole('textbox', { name: 'Replace with' })).toBeInTheDocument()
  })
})

// Opening a folder read-only (KIMP-002 HLR-OP-04) through the whole app. jsdom has no folder
// upload, so the picker is replaced with one that gives the test's files.

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeFileSystem } from '@/test/fake-file-system'
import { App } from './App'

let picked: File[] | null = []

function file(path: string, text: string) {
  const made = new File([text], path.slice(path.lastIndexOf('/') + 1), { lastModified: 1 })
  Object.defineProperty(made, 'webkitRelativePath', { value: path })
  return made
}

const claudeFiles = () => [
  file('.claude/CLAUDE.md', '# My rules\n'),
  file('.claude/rules/style.md', '---\nx: 1\n---\n\n# Style\n'),
  file('.claude/.credentials.json', '{"secret":1}'),
  file('.claude/plugins/node_modules/lib/README.md', '# Lib\n'),
]

beforeEach(() => {
  Object.defineProperty(HTMLInputElement.prototype, 'webkitdirectory', {
    configurable: true,
    writable: true,
    value: false,
  })
  vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(function (
    this: HTMLInputElement,
  ) {
    expect(this.webkitdirectory).toBe(true)
    if (picked) Object.defineProperty(this, 'files', { value: picked })
    this.dispatchEvent(new Event(picked ? 'change' : 'cancel'))
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  Reflect.deleteProperty(HTMLInputElement.prototype, 'webkitdirectory')
  delete window.showSaveFilePicker
})

const main = () => within(screen.getByRole('main'))
const item = (name: string) => within(screen.getByRole('tree')).getByRole('treeitem', { name })
const editor = () => document.querySelector('[data-active] .ProseMirror')
const status = () => screen.getByTestId('save-status').textContent

async function openClaude(files = claudeFiles()) {
  picked = files
  render(<App />)
  fireEvent.click(main().getByRole('button', { name: 'Open read-only folder' }))
  await waitFor(() => expect(screen.getByRole('tree')).toBeInTheDocument())
  await waitFor(() => expect(screen.queryByLabelText('Scanning folder')).toBeNull())
}

async function openFile(name: string, expected: string) {
  fireEvent.click(item(name))
  await waitFor(() => expect(editor()?.textContent).toContain(expected))
}

describe('opening a folder read-only (KIMP-002 HLR-OP-04)', () => {
  it('shows only its Markdown files, and never reads the others (FR-OP-013, FR-OP-014)', async () => {
    const files = claudeFiles()
    const reads = vi.spyOn(files[2], 'arrayBuffer')
    await openClaude(files)
    expect(screen.getByTestId('explorer-title')).toHaveTextContent('.claude')
    const names = within(screen.getByRole('tree'))
      .getAllByRole('treeitem')
      .map((row) => row.textContent)
    expect(names).toEqual(['rules', 'CLAUDE.md'])
    expect(reads).not.toHaveBeenCalled()
  })

  it('opens a file that can’t be edited (FR-OP-015)', async () => {
    await openClaude()
    fireEvent.click(item('rules'))
    await openFile('style.md', 'Style')
    expect(editor()).toHaveAttribute('contenteditable', 'false')
    expect(status()).toBe('Read-only: the folder was opened read-only')
  })

  it('offers no way to create, rename, delete or move (FR-OP-015)', async () => {
    await openClaude()
    await openFile('CLAUDE.md', 'My rules')
    expect(screen.queryByRole('button', { name: 'New file' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'New folder' })).toBeNull()
    expect(item('CLAUDE.md')).toHaveAttribute('draggable', 'false')
    fireEvent.keyDown(screen.getByRole('tree'), { key: 'F2' })
    fireEvent.keyDown(screen.getByRole('tree'), { key: 'Delete' })
    fireEvent.keyDown(window, { key: 'n', altKey: true })
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(within(screen.getByRole('tree')).queryByRole('textbox')).toBeNull()
  })

  it('saves a copy elsewhere (FR-OP-015)', async () => {
    const fs = new FakeFileSystem('elsewhere', { 'copy.md': '' })
    const picker = vi.fn(async () => fs.fileHandle('copy.md'))
    window.showSaveFilePicker = picker
    await openClaude()
    await openFile('CLAUDE.md', 'My rules')
    fireEvent.click(screen.getByRole('button', { name: 'Save a copy' }))
    await waitFor(() => expect(fs.read('copy.md')).toBe('# My rules\n'))
    expect(picker).toHaveBeenCalledWith(expect.not.objectContaining({ startIn: expect.anything() }))
  })

  it('says when a file has changed since the folder was opened (FR-OP-016)', async () => {
    const files = claudeFiles()
    await openClaude(files)
    await openFile('CLAUDE.md', 'My rules')
    // What the browser does when a picked file's modified time is no longer the same.
    const changed = async () => {
      throw new DOMException('changed', 'NotReadableError')
    }
    files[0].arrayBuffer = changed
    files[1].arrayBuffer = changed
    fireEvent.focus(window)
    await waitFor(() =>
      expect(status()).toBe('Read-only: changed on disk, open the folder again to see it'),
    )
    expect(editor()?.textContent).toContain('My rules')
    fireEvent.click(item('rules'))
    fireEvent.click(item('style.md'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Open the folder again')
  })

  it('changes nothing when the picker is cancelled', () => {
    picked = null
    render(<App />)
    fireEvent.click(main().getByRole('button', { name: 'Open read-only folder' }))
    expect(screen.queryByRole('tree')).toBeNull()
    expect(document.querySelector('body > input')).toBeNull()
  })
})

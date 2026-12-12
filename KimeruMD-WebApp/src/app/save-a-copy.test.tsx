// Save a copy (KIMP-004) through the whole app, against an in-memory file system.

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AUTOSAVE_DELAY_MS } from '@/modules/document-management'
import { activePanel } from '@/test/active-tab'
import { FakeFileSystem } from '@/test/fake-file-system'
import { App } from './App'

// A BOM, CRLF line endings and a final newline: the copy must keep all three (FR-EX-002).
const RULES = '﻿---\r\npaths:\r\n  - "src/**"\r\n---\r\n\r\n# Frontend rules\r\n\r\nUse React.\r\n'
const RULES_PATH = '.claude/rules/frontend.md'

afterEach(() => {
  vi.restoreAllMocks()
  delete window.showDirectoryPicker
  delete window.showSaveFilePicker
})

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const tree = () => screen.getByRole('tree')
const item = (name: string) => within(tree()).getByRole('treeitem', { name })
const editorText = () => document.querySelector('[data-active] .ProseMirror')?.textContent ?? ''
const status = () => screen.getByTestId('save-status').textContent
const statusBar = () => screen.getByRole('contentinfo')
const editFrontmatter = (value: string) =>
  fireEvent.change(activePanel().getByLabelText('Frontmatter YAML'), { target: { value } })
const pressCtrlShiftS = () => fireEvent.keyDown(window, { key: 'S', ctrlKey: true, shiftKey: true })
const pressCtrlS = () => fireEvent.keyDown(window, { key: 's', ctrlKey: true })

async function openRules(extra: Record<string, string | Uint8Array> = {}) {
  const fs = new FakeFileSystem('repo', {
    'CLAUDE.md': '# Claude\n',
    '.claude': { rules: { 'frontend.md': RULES } },
    exports: {},
    ...extra,
  })
  window.showDirectoryPicker = vi.fn(async () => fs.rootHandle)
  render(<App />)
  fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: 'Open folder' }))
  await waitFor(() => expect(screen.queryByLabelText('Scanning folder')).toBeNull())
  await waitFor(() => expect(item('.claude')).toBeInTheDocument())
  fireEvent.click(item('.claude'))
  fireEvent.click(item('rules'))
  fireEvent.click(item('frontend.md'))
  await waitFor(() => expect(editorText()).toContain('Frontend rules'))
  return fs
}

/** Captures what the browser would download. */
function captureDownloads() {
  const downloads: { name: string; blob: Blob }[] = []
  let lastBlob: Blob | null = null
  URL.createObjectURL = vi.fn((blob: Blob) => {
    lastBlob = blob
    return 'blob:copy'
  })
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloads.push({ name: this.download, blob: lastBlob! })
  })
  return downloads
}

const bytesOf = async (blob: Blob) => Array.from(new Uint8Array(await blob.arrayBuffer()))

describe('Save a copy (KIMP-004 HLR-EX-01)', () => {
  it('Ctrl+Shift+S writes exactly what a save would, through the save dialog (FR-EX-001, FR-EX-002)', async () => {
    const fs = await openRules()
    const picker = vi.fn(async () => fs.fileHandle('exports/frontend-copy.md'))
    window.showSaveFilePicker = picker
    editFrontmatter('paths:\n  - "web/**"')
    await waitFor(() => expect(status()).toBe('Unsaved changes'))

    const event = pressCtrlShiftS()
    expect(event).toBe(false) // The browser's own action is prevented.
    await waitFor(() => expect(fs.writes).toEqual(['exports/frontend-copy.md']))
    expect(picker).toHaveBeenCalledWith(
      expect.objectContaining({ suggestedName: 'frontend.md', startIn: expect.anything() }),
    )
    expect(await screen.findByText('Saved a copy as frontend-copy.md.')).toBeInTheDocument()

    // A save of the file writes the same bytes.
    pressCtrlS()
    await waitFor(() => expect(fs.writes).toEqual(['exports/frontend-copy.md', RULES_PATH]))
    expect(fs.bytes('exports/frontend-copy.md')).toEqual(fs.bytes(RULES_PATH))
    expect(fs.read(RULES_PATH)).toBe(
      RULES.replace('paths:\r\n  - "src/**"', 'paths:\r\n  - "web/**"'),
    )
  })

  it('leaves the open file alone: not saved, still current, and the copy is not opened or autosaved (FR-EX-003)', async () => {
    const fs = await openRules()
    window.showSaveFilePicker = vi.fn(async () => fs.fileHandle('exports/frontend-copy.md'))
    editFrontmatter('paths: []')
    pressCtrlShiftS()
    await waitFor(() => expect(fs.writes).toEqual(['exports/frontend-copy.md']))
    expect(fs.read(RULES_PATH)).toBe(RULES)
    expect(screen.getByTestId('file-path')).toHaveTextContent(RULES_PATH)
    expect(item('frontend.md')).toHaveAttribute('aria-current', 'page')
    // The copy shows in the explorer, but isn't the current file.
    await waitFor(() => expect(item('exports')).toBeInTheDocument())
    fireEvent.click(item('exports'))
    await waitFor(() => expect(item('frontend-copy.md')).toBeInTheDocument())
    expect(item('frontend-copy.md')).not.toHaveAttribute('aria-current')
    // Autosave writes the original only.
    editFrontmatter('paths: [a]')
    await sleep(AUTOSAVE_DELAY_MS + 500)
    expect(fs.writes).toEqual(['exports/frontend-copy.md', RULES_PATH])
    expect(fs.read('exports/frontend-copy.md')).toContain('paths: []')
  })

  it('cancelling the dialog writes nothing and shows no error (FR-EX-004)', async () => {
    const fs = await openRules()
    const picker = vi.fn(async () => {
      throw new DOMException('cancelled', 'AbortError')
    })
    window.showSaveFilePicker = picker
    pressCtrlShiftS()
    await waitFor(() => expect(picker).toHaveBeenCalled())
    await act(async () => {})
    expect(fs.writes).toEqual([])
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('the status bar button saves a copy too (DR-EX-01.1)', async () => {
    const fs = await openRules()
    window.showSaveFilePicker = vi.fn(async () => fs.fileHandle('exports/copy.md'))
    fireEvent.click(within(statusBar()).getByRole('button', { name: 'Save a copy' }))
    await waitFor(() => expect(fs.writes).toEqual(['exports/copy.md']))
    expect(fs.read('exports/copy.md')).toBe(RULES)
  })

  it('choosing the open file itself is a save, with the external-change check', async () => {
    const fs = await openRules()
    window.showSaveFilePicker = vi.fn(async () => fs.fileHandle(RULES_PATH))
    editFrontmatter('paths: []')
    fs.writeExternally(RULES_PATH, '# Changed by Claude\n')
    pressCtrlShiftS()
    // Not overwritten: the conflict is shown instead.
    await waitFor(() => expect(status()).toBe('Changed on disk'))
    expect(fs.read(RULES_PATH)).toBe('# Changed by Claude\n')
  })

  it('reports a write that fails, and the open file is unaffected', async () => {
    const fs = await openRules()
    window.showSaveFilePicker = vi.fn(async () => fs.fileHandle('exports/copy.md'))
    fs.failWrites = 'QuotaExceededError'
    pressCtrlShiftS()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't save a copy: the disk is full.",
    )
    expect(status()).toBe('Saved')
  })

  it('downloads the copy in a browser without a save dialog (FR-EX-001, FR-EX-002)', async () => {
    await openRules()
    const downloads = captureDownloads()
    editFrontmatter('paths: []')
    pressCtrlShiftS()
    await waitFor(() => expect(downloads).toHaveLength(1))
    expect(downloads[0].name).toBe('frontend.md')
    const expected = Array.from(
      new TextEncoder().encode(RULES.replace('paths:\r\n  - "src/**"', 'paths: []')),
    )
    expect(await bytesOf(downloads[0].blob)).toEqual(expected)
  })

  it('keeps the changes to an uploaded file, which cannot be saved in place (KIMP-002 FR-OP-012)', async () => {
    render(<App />)
    const downloads = captureDownloads()
    const upload = new File(['# Uploaded\r\n'], 'uploaded.md', { lastModified: 1 })
    fireEvent.change(screen.getByTestId('upload-file'), { target: { files: [upload] } })
    await waitFor(() => expect(editorText()).toContain('Uploaded'))
    fireEvent.click(within(statusBar()).getByRole('button', { name: 'Save a copy' }))
    await waitFor(() => expect(downloads).toHaveLength(1))
    expect(downloads[0].name).toBe('uploaded.md')
    expect(await downloads[0].blob.text()).toBe('# Uploaded\r\n')
  })

  it('is not offered for a file that is not valid UTF-8 (DR-EX-01.1)', async () => {
    const latin1 = new Uint8Array([0x23, 0x20, 0x43, 0x61, 0x66, 0xe9, 0x0a])
    const fs = await openRules({ 'latin1.md': latin1 })
    const picker = vi.fn()
    window.showSaveFilePicker = picker
    fireEvent.click(item('latin1.md'))
    await waitFor(() => expect(status()).toBe('Read-only'))
    expect(within(statusBar()).queryByRole('button', { name: 'Save a copy' })).toBeNull()
    pressCtrlShiftS()
    await act(async () => {})
    expect(picker).not.toHaveBeenCalled()
    expect(fs.writes).toEqual([])
  })
})

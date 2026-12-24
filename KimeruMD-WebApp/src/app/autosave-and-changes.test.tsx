// Autosave (KIMP-031) and external changes (KIMP-026) through the whole app, against an
// in-memory file system. These use real timers: autosave waits 1 s and checks run every 2 s.

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AUTOSAVE_DELAY_MS, CHECK_INTERVAL_MS } from '@/modules/document-management'
import { activePanel } from '@/test/active-tab'
import { FakeFileSystem } from '@/test/fake-file-system'
import { App } from './App'

const RULES = '---\npaths:\n  - "src/**"\n---\n\n# Frontend rules\n\nUse React.\n'
const RULES_PATH = '.claude/rules/frontend.md'
const LONG = AUTOSAVE_DELAY_MS + CHECK_INTERVAL_MS + 1500

let visibility: DocumentVisibilityState = 'visible'
Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility })

afterEach(() => {
  visibility = 'visible'
  delete window.showDirectoryPicker
})

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const tree = () => screen.getByRole('tree')
const item = (name: string) => within(tree()).getByRole('treeitem', { name })
const editorText = () => document.querySelector('[data-active] .ProseMirror')?.textContent ?? ''
const status = () => screen.getByTestId('save-status').textContent
const editFrontmatter = (value: string) =>
  fireEvent.change(activePanel().getByLabelText('Frontmatter YAML'), { target: { value } })

async function openFile(name: string, expected: string) {
  fireEvent.click(item(name))
  await waitFor(() => expect(editorText()).toContain(expected))
}

async function openRules() {
  const fs = new FakeFileSystem('repo', {
    'CLAUDE.md': '# Claude\n',
    '.claude': { rules: { 'frontend.md': RULES } },
    docs: { 'guide.md': '# Guide\n' },
  })
  window.showDirectoryPicker = vi.fn(async () => fs.rootHandle)
  render(<App />)
  fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: 'Open folder' }))
  await waitFor(() => expect(screen.queryByLabelText('Scanning folder')).toBeNull())
  await waitFor(() => expect(screen.getByRole('treeitem', { name: '.claude' })).toBeInTheDocument())
  fireEvent.click(item('.claude'))
  fireEvent.click(item('rules'))
  await openFile('frontend.md', 'Frontend rules')
  return fs
}

describe('autosave (KIMP-031)', () => {
  it('saves once editing has paused for a second (DR-AS-01.1, DR-AS-01.3)', async () => {
    const fs = await openRules()
    editFrontmatter('paths: []')
    await waitFor(() => expect(status()).toBe('Unsaved changes'))
    await sleep(AUTOSAVE_DELAY_MS / 2)
    expect(fs.writes).toEqual([])
    await waitFor(() => expect(fs.writes).toEqual([RULES_PATH]), { timeout: 2000 })
    expect(fs.read(RULES_PATH)).toBe(RULES.replace('paths:\n  - "src/**"', 'paths: []'))
    expect(status()).toBe('Saved')
  })

  it('waits for the pause: each edit restarts it, and one write saves them all (DR-AS-01.1)', async () => {
    const fs = await openRules()
    editFrontmatter('paths: [a]')
    await sleep(AUTOSAVE_DELAY_MS * 0.6)
    editFrontmatter('paths: [b]')
    await sleep(AUTOSAVE_DELAY_MS * 0.6)
    expect(fs.writes).toEqual([])
    await waitFor(() => expect(fs.writes).toEqual([RULES_PATH]), { timeout: 2000 })
    expect(fs.read(RULES_PATH)).toContain('paths: [b]')
  })

  it('saves at once when the window loses focus (DR-AS-02.2)', async () => {
    const fs = await openRules()
    editFrontmatter('paths: []')
    fireEvent.blur(window)
    await waitFor(() => expect(fs.writes).toEqual([RULES_PATH]), { timeout: 300 })
  })

  it('saves at once when the window is hidden (DR-AS-02.2)', async () => {
    const fs = await openRules()
    editFrontmatter('paths: []')
    visibility = 'hidden'
    fireEvent(document, new Event('visibilitychange'))
    await waitFor(() => expect(fs.writes).toEqual([RULES_PATH]), { timeout: 300 })
  })

  it('asks before the tab closes only while edits are unsaved (DR-AS-02.3)', async () => {
    await openRules()
    const closeTab = () => {
      const event = new Event('beforeunload', { cancelable: true })
      window.dispatchEvent(event)
      return event.defaultPrevented
    }
    expect(closeTab()).toBe(false)
    editFrontmatter('paths: []')
    expect(closeTab()).toBe(true)
    await waitFor(() => expect(status()).toBe('Saved'), { timeout: 2000 })
    expect(closeTab()).toBe(false)
  })

  it('never writes an untouched file (DR-AS-03.1)', async () => {
    const fs = await openRules()
    fireEvent.blur(window)
    await sleep(AUTOSAVE_DELAY_MS + 300)
    expect(fs.writes).toEqual([])
  })

  it('retries a failed save on the next pause (DR-AS-03.3)', async () => {
    const fs = await openRules()
    fs.failWrites = 'NoModificationAllowedError'
    editFrontmatter('paths: []')
    await waitFor(() => expect(status()).toBe('Save failed: the file is locked'), { timeout: 2000 })
    fs.failWrites = null
    editFrontmatter('paths: [x]')
    expect(status()).toBe('Save failed: the file is locked')
    await waitFor(() => expect(status()).toBe('Saved'), { timeout: 2000 })
    expect(fs.read(RULES_PATH)).toContain('paths: [x]')
  })
})

describe('external changes (KIMP-026)', () => {
  it('reloads a file with no unsaved edits, with a note, without writing (DR-EC-02.1, FR-EC-004, FR-EC-005)', async () => {
    const fs = await openRules()
    fs.writeExternally(RULES_PATH, '# Rewritten by Claude Code\n')
    await waitFor(() => expect(editorText()).toContain('Rewritten by Claude Code'), {
      timeout: LONG,
    })
    expect(screen.getByTestId('status-note')).toHaveTextContent('Reloaded: changed on disk')
    expect(status()).toBe('Saved')
    await sleep(AUTOSAVE_DELAY_MS + 300)
    expect(fs.writes).toEqual([])
  })

  it('checks at once when the window regains focus (FR-EC-001)', async () => {
    const fs = await openRules()
    fs.writeExternally(RULES_PATH, '# Changed\n')
    fireEvent.focus(window)
    await waitFor(() => expect(editorText()).toContain('Changed'), { timeout: 500 })
  })

  it('treats a touched file as unchanged (FR-EC-002)', async () => {
    const fs = await openRules()
    fs.touch(RULES_PATH)
    fireEvent.focus(window)
    await sleep(300)
    expect(screen.queryByTestId('status-note')).toBeNull()
    editFrontmatter('paths: []')
    await waitFor(() => expect(fs.writes).toEqual([RULES_PATH]), { timeout: 2000 })
  })

  it('does not check while the window is hidden (DR-EC-01.2)', async () => {
    const fs = await openRules()
    visibility = 'hidden'
    fs.writeExternally(RULES_PATH, '# Changed while hidden\n')
    await sleep(CHECK_INTERVAL_MS + 500)
    expect(editorText()).toContain('Frontend rules')
    visibility = 'visible'
    fireEvent(document, new Event('visibilitychange'))
    await waitFor(() => expect(editorText()).toContain('Changed while hidden'), { timeout: 500 })
  }, 10_000)

  async function conflict() {
    const fs = await openRules()
    editFrontmatter('paths: []')
    fs.writeExternally(RULES_PATH, '# Theirs\n')
    fireEvent.focus(window)
    const banner = await screen.findByRole('alertdialog', { name: 'Changed on disk' })
    return { fs, banner: within(banner) }
  }

  it('stops autosave and asks when both sides changed (DR-EC-03.1, DR-EC-03.2)', async () => {
    const { fs, banner } = await conflict()
    expect(status()).toBe('Changed on disk')
    expect(banner.getByRole('button', { name: 'Reload from disk' })).toBeInTheDocument()
    expect(banner.getByRole('button', { name: 'Keep mine' })).toBeInTheDocument()
    expect(banner.getByRole('button', { name: 'Save mine as a copy' })).toBeInTheDocument()
    editFrontmatter('paths: [more]')
    fireEvent.blur(window)
    await sleep(AUTOSAVE_DELAY_MS + 300)
    expect(fs.writes).toEqual([])
    expect(fs.read(RULES_PATH)).toBe('# Theirs\n')
  })

  it('keeps the file open in its tab until the user chooses (DR-EC-03.3, KIMP-040 DR-TS-04.2)', async () => {
    const { fs } = await conflict()
    await openFile('CLAUDE.md', 'Claude')
    const rulesTab = screen.getByRole('tab', { name: 'frontend.md' })
    expect(within(rulesTab).getByRole('img', { name: 'Conflict' })).toBeInTheDocument()
    fireEvent.blur(window)
    await sleep(AUTOSAVE_DELAY_MS + 300)
    expect(fs.read(RULES_PATH)).toBe('# Theirs\n')
    fireEvent.click(rulesTab)
    await waitFor(() => expect(screen.getByTestId('file-path')).toHaveTextContent(RULES_PATH))
    expect(screen.getByRole('alertdialog', { name: 'Changed on disk' })).toBeInTheDocument()
  })

  it('Reload from disk discards my edits (FR-EC-006)', async () => {
    const { fs, banner } = await conflict()
    fireEvent.click(banner.getByRole('button', { name: 'Reload from disk' }))
    await waitFor(() => expect(editorText()).toContain('Theirs'))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(status()).toBe('Saved')
    expect(fs.writes).toEqual([])
  })

  it('Keep mine overwrites the file with my version (FR-EC-007)', async () => {
    const { fs, banner } = await conflict()
    fireEvent.click(banner.getByRole('button', { name: 'Keep mine' }))
    await waitFor(() => expect(status()).toBe('Saved'))
    expect(fs.read(RULES_PATH)).toBe(RULES.replace('paths:\n  - "src/**"', 'paths: []'))
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it('Save mine as a copy writes a copy next to the original and reloads it (FR-EC-008)', async () => {
    const { fs, banner } = await conflict()
    fireEvent.click(banner.getByRole('button', { name: 'Save mine as a copy' }))
    await waitFor(() => expect(editorText()).toContain('Theirs'))
    const copy = '.claude/rules/frontend.syntaxless-conflict.md'
    expect(fs.read(copy)).toBe(RULES.replace('paths:\n  - "src/**"', 'paths: []'))
    expect(fs.read(RULES_PATH)).toBe('# Theirs\n')
    expect(screen.getByText(`Your version was saved as ${copy}.`)).toBeInTheDocument()
    await waitFor(() => expect(item('frontend.syntaxless-conflict.md')).toBeInTheDocument())
  })

  it('numbers a second conflict copy (FR-EC-008)', async () => {
    const { fs, banner } = await conflict()
    fs.writeExternally('.claude/rules/frontend.syntaxless-conflict.md', 'older copy')
    fireEvent.click(banner.getByRole('button', { name: 'Save mine as a copy' }))
    await waitFor(() => expect(editorText()).toContain('Theirs'))
    expect(fs.read('.claude/rules/frontend.syntaxless-conflict-2.md')).toContain('paths: []')
    expect(fs.read('.claude/rules/frontend.syntaxless-conflict.md')).toBe('older copy')
  })

  async function deleted() {
    const fs = await openRules()
    editFrontmatter('paths: []')
    fs.remove(RULES_PATH)
    fireEvent.focus(window)
    const banner = await screen.findByRole('alertdialog', { name: 'File no longer exists' })
    return { fs, banner: within(banner) }
  }

  it('keeps a deleted file in the editor and can save it again (DR-EC-04.1)', async () => {
    const { fs, banner } = await deleted()
    expect(activePanel().getByLabelText('Frontmatter YAML')).toHaveValue('paths: []')
    fireEvent.click(banner.getByRole('button', { name: 'Save again' }))
    await waitFor(() => expect(status()).toBe('Saved'))
    expect(fs.read(RULES_PATH)).toBe(RULES.replace('paths:\n  - "src/**"', 'paths: []'))
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it('closes a deleted file (DR-EC-04.1)', async () => {
    const { fs, banner } = await deleted()
    fireEvent.click(banner.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(document.querySelector('[data-active] .ProseMirror')).toBeNull())
    expect(fs.writes).toEqual([])
    await waitFor(
      () => expect(screen.queryByRole('treeitem', { name: 'frontend.md' })).toBeNull(),
      {
        timeout: LONG,
      },
    )
  })

  it('shows files and folders other tools create or delete, keeping the tree as it was (DR-EC-04.2, KIMP-025 HLR-XP-04)', async () => {
    const fs = await openRules()
    fireEvent.click(item('docs'))
    fs.writeExternally('docs/new-doc.md', '# New\n')
    fs.remove('CLAUDE.md')
    await waitFor(() => expect(item('new-doc.md')).toBeInTheDocument(), { timeout: LONG })
    expect(screen.queryByRole('treeitem', { name: 'CLAUDE.md' })).toBeNull()
    expect(item('docs')).toHaveAttribute('aria-expanded', 'true')
    expect(item('.claude')).toHaveAttribute('aria-expanded', 'true')
    expect(item('frontend.md')).toHaveAttribute('aria-selected', 'true')
  }, 10_000)
})

// Quick open (KIMP-034) through the whole app, against an in-memory file system.

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { activePanel } from '@/test/active-tab'
import { FakeFileSystem } from '@/test/fake-file-system'
import { App } from './App'

afterEach(() => {
  delete window.showDirectoryPicker
})

const RULES = '---\npaths:\n  - "src/**"\n---\n\n# Frontend rules\n'

const tree = () => screen.getByRole('tree')
const item = (name: string) => within(tree()).getByRole('treeitem', { name })
const editorText = () => document.querySelector('[data-active] .ProseMirror')?.textContent ?? ''
const search = () => screen.getByRole('combobox', { name: 'Search files by name' })
const options = () =>
  within(screen.getByRole('listbox', { name: 'Files' }))
    .queryAllByRole('option')
    .map((option) => option.getAttribute('aria-label'))
const activeOption = () =>
  within(screen.getByRole('listbox', { name: 'Files' }))
    .getAllByRole('option')
    .find((option) => option.getAttribute('aria-selected') === 'true')
    ?.getAttribute('aria-label')

function pressCtrlP() {
  return fireEvent.keyDown(window, { key: 'p', ctrlKey: true })
}

async function openWorkspace() {
  const fs = new FakeFileSystem('repo', {
    'CLAUDE.md': '# Claude\n',
    'notes.txt': 'not markdown',
    '.claude': { rules: { 'frontend.md': RULES } },
    docs: {
      'glossary.md': '# Glossary\n',
      '03-design': { architecture: { 'tech-stack.md': '# Tech Stack\n' } },
    },
  })
  window.showDirectoryPicker = vi.fn(async () => fs.rootHandle)
  render(<App />)
  fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: 'Open folder' }))
  await waitFor(() => expect(screen.queryByLabelText('Scanning folder')).toBeNull())
  await waitFor(() => expect(item('docs')).toBeInTheDocument())
  return fs
}

async function quickOpen(query: string) {
  pressCtrlP()
  fireEvent.change(search(), { target: { value: query } })
  fireEvent.keyDown(search(), { key: 'Enter' })
}

describe('Quick open (KIMP-034 HLR-QO-01)', () => {
  it('Ctrl+P opens a search over every Markdown file in the workspace (DR-QO-01.1)', async () => {
    await openWorkspace()
    const event = pressCtrlP()
    expect(event).toBe(false) // The browser's Print dialog is prevented.
    expect(search()).toHaveFocus()
    expect(options()).toEqual([
      '.claude/rules/frontend.md',
      'CLAUDE.md',
      'docs/03-design/architecture/tech-stack.md',
      'docs/glossary.md',
    ])
  })

  it('does nothing without an open folder, and still prevents Print (DR-QO-01.1)', () => {
    render(<App />)
    const event = pressCtrlP()
    expect(event).toBe(false)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('matches fuzzily, highlights the matched characters and shows the folder (FR-QO-001)', async () => {
    await openWorkspace()
    pressCtrlP()
    fireEvent.change(search(), { target: { value: 'techst' } })
    expect(options()).toEqual(['docs/03-design/architecture/tech-stack.md'])
    const option = screen.getByRole('option', { name: 'docs/03-design/architecture/tech-stack.md' })
    expect(option).toHaveTextContent('tech-stack.md')
    expect(option).toHaveTextContent('docs/03-design/architecture')
    const marked = [...option.querySelectorAll('mark')].map((mark) => mark.textContent).join('')
    expect(marked).toBe('techst')
  })

  it('says so when nothing matches', async () => {
    await openWorkspace()
    pressCtrlP()
    fireEvent.change(search(), { target: { value: 'zzzz' } })
    expect(screen.getByText('No matching files.')).toBeInTheDocument()
  })

  it('lists files opened this session first, most recent first, without the current file (FR-QO-002)', async () => {
    await openWorkspace()
    await quickOpen('glossary')
    await waitFor(() => expect(editorText()).toContain('Glossary'))
    await quickOpen('techst')
    await waitFor(() => expect(editorText()).toContain('Tech Stack'))
    await quickOpen('claude.md')
    await waitFor(() => expect(editorText()).toContain('Claude'))
    pressCtrlP()
    expect(options()).toEqual([
      'docs/03-design/architecture/tech-stack.md',
      'docs/glossary.md',
      '.claude/rules/frontend.md',
    ])
    // So Ctrl+P, Enter goes back to the previous file.
    fireEvent.keyDown(search(), { key: 'Enter' })
    await waitFor(() => expect(editorText()).toContain('Tech Stack'))
  })

  it('arrow keys move through the results, wrapping around (DR-QO-01.2)', async () => {
    await openWorkspace()
    pressCtrlP()
    expect(activeOption()).toBe('.claude/rules/frontend.md')
    fireEvent.keyDown(search(), { key: 'ArrowDown' })
    expect(activeOption()).toBe('CLAUDE.md')
    fireEvent.keyDown(search(), { key: 'ArrowUp' })
    fireEvent.keyDown(search(), { key: 'ArrowUp' })
    expect(activeOption()).toBe('docs/glossary.md')
  })

  it('Escape closes the dialog without opening anything (DR-QO-01.2)', async () => {
    await openWorkspace()
    pressCtrlP()
    fireEvent.keyDown(search(), { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.querySelector('[data-active] .ProseMirror')).toBeNull()
  })

  it('a click opens the file', async () => {
    await openWorkspace()
    pressCtrlP()
    fireEvent.click(screen.getByRole('option', { name: 'docs/glossary.md' }))
    await waitFor(() => expect(editorText()).toContain('Glossary'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('Enter opens the file, makes it current and focuses it in the explorer (FR-QO-003)', async () => {
    await openWorkspace()
    await quickOpen('techst')
    await waitFor(() => expect(editorText()).toContain('Tech Stack'))
    await waitFor(() => expect(item('tech-stack.md')).toHaveAttribute('aria-current', 'page'))
    // Its folders are expanded and the explorer has the keyboard, with the cursor on it.
    expect(item('architecture')).toHaveAttribute('aria-expanded', 'true')
    await waitFor(() => expect(tree()).toHaveFocus())
    expect(tree().getAttribute('aria-activedescendant')).toBe(item('tech-stack.md').id)
  })

  it('autosaves the current file before opening the chosen one (FR-QO-003)', async () => {
    const fs = await openWorkspace()
    await quickOpen('frontend')
    await waitFor(() => expect(editorText()).toContain('Frontend rules'))
    fireEvent.change(activePanel().getByLabelText('Frontmatter YAML'), {
      target: { value: 'paths: []' },
    })
    await waitFor(() =>
      expect(screen.getByTestId('save-status').textContent).toBe('Unsaved changes'),
    )
    await quickOpen('glossary')
    await waitFor(() => expect(editorText()).toContain('Glossary'))
    expect(fs.writes).toEqual(['.claude/rules/frontend.md'])
    expect(fs.read('.claude/rules/frontend.md')).toBe(
      RULES.replace('paths:\n  - "src/**"', 'paths: []'),
    )
  })
})

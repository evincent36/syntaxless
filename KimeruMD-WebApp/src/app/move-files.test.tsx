// Moving files and folders by dragging them in the explorer (KIMP-042), through the whole app,
// against an in-memory file system.

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { activePanel } from '@/test/active-tab'
import { FakeFileSystem, type FakeTree } from '@/test/fake-file-system'
import { App } from './App'

const RULES = '---\npaths:\n  - "src/**"\n---\n\n# Frontend rules\n\nUse React.\n'
const GUIDE = '# Guide\r\n\r\nSee [the API](api/index.md).\r\n'
const DRAG_TYPE = 'application/x-kimeru-explorer-path'

afterEach(() => {
  delete window.showDirectoryPicker
})

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const tree = () => screen.getByRole('tree')
const item = (name: string) => within(tree()).getByRole('treeitem', { name })
const editorText = () => document.querySelector('[data-active] .ProseMirror')?.textContent ?? ''
const dialog = () => screen.getByRole('alertdialog')

const TREE: FakeTree = {
  'CLAUDE.md': '# Claude\n',
  '.claude': { rules: { 'frontend.md': RULES } },
  docs: { 'guide.md': GUIDE, api: { 'index.md': '# API\n' }, 'logo.png': 'png' },
}

async function openWorkspace(files: FakeTree = TREE) {
  const fs = new FakeFileSystem('repo', files)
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

/** A drag's data, as the browser gives it: types are readable while dragging, data isn't. */
function dataTransfer(types: string[] = []) {
  const data = new Map<string, string>()
  return {
    types,
    dropEffect: 'none',
    effectAllowed: 'all',
    setData(type: string, value: string) {
      data.set(type, value)
      if (!types.includes(type)) types.push(type)
    },
    getData: (type: string) => data.get(type) ?? '',
  }
}

/** Starts dragging `source` and moves over `target`. Returns whether the drop is allowed. */
function dragOver(source: HTMLElement, target: HTMLElement) {
  const transfer = dataTransfer()
  fireEvent.dragStart(source, { dataTransfer: transfer })
  // fireEvent returns false when the handler called preventDefault, which allows the drop.
  const allowed = !fireEvent.dragOver(target, { dataTransfer: transfer })
  return { transfer, allowed }
}

/** Drags `source` onto `target` and drops it. */
function drag(source: HTMLElement, target: HTMLElement) {
  const { transfer, allowed } = dragOver(source, target)
  fireEvent.drop(target, { dataTransfer: transfer })
  fireEvent.dragEnd(source, { dataTransfer: transfer })
  return allowed
}

async function confirmMove() {
  await waitFor(() => expect(dialog()).toBeInTheDocument())
  fireEvent.click(within(dialog()).getByRole('button', { name: 'Move' }))
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
}

describe('drag a file or folder onto a folder (KIMP-042 HLR-MV-01)', () => {
  it('a file dropped on a folder asks first, then moves with its bytes unchanged (DR-MV-01.1, DR-MV-01.2, DR-MV-02.4)', async () => {
    const fs = await openWorkspace()
    expect(drag(item('CLAUDE.md'), item('docs'))).toBe(true)
    await waitFor(() => expect(dialog()).toHaveTextContent('Move CLAUDE.md into docs?'))
    expect(dialog()).toHaveTextContent(
      'Links in the moved file, and links to it from other files, aren’t updated.',
    )
    expect(fs.has('CLAUDE.md')).toBe(true)
    await confirmMove()
    expect(fs.has('CLAUDE.md')).toBe(false)
    expect(fs.read('docs/CLAUDE.md')).toBe('# Claude\n')
    // The moved file is selected, in its expanded new folder.
    await waitFor(() => expect(item('CLAUDE.md')).toHaveAttribute('title', 'docs/CLAUDE.md'))
    expect(item('docs')).toHaveAttribute('aria-expanded', 'true')
    expect(tree()).toHaveAttribute('aria-activedescendant', item('CLAUDE.md').id)
  })

  it('a drop on a file row moves into that file’s folder; on the empty tree, to the top', async () => {
    const fs = await openWorkspace()
    fireEvent.click(item('docs'))
    drag(item('CLAUDE.md'), item('guide.md'))
    await waitFor(() => expect(dialog()).toHaveTextContent('Move CLAUDE.md into docs?'))
    await confirmMove()
    expect(fs.has('docs/CLAUDE.md')).toBe(true)

    drag(item('guide.md'), tree())
    // The top of the workspace is named by the workspace folder.
    await waitFor(() => expect(dialog()).toHaveTextContent('Move guide.md into repo?'))
    await confirmMove()
    expect(fs.read('guide.md')).toBe(GUIDE)
    expect(fs.list('docs')).toEqual(['CLAUDE.md', 'api', 'logo.png'])
  })

  it('a folder asks with its file count and moves with everything in it (DR-MV-01.2, FR-MV-004)', async () => {
    const fs = await openWorkspace()
    drag(item('docs'), item('.claude'))
    await waitFor(() => expect(dialog()).toHaveTextContent('Move docs into .claude?'))
    expect(dialog()).toHaveTextContent('The folder and the 3 files in it will move.')
    expect(dialog()).toHaveTextContent('Links in the moved files, and links to them')
    await confirmMove()
    expect(fs.list('.claude/docs')).toEqual(['api', 'guide.md', 'logo.png'])
    expect(fs.read('.claude/docs/guide.md')).toBe(GUIDE)
    expect(fs.has('docs')).toBe(false)
  })

  it('cancelling moves nothing', async () => {
    const fs = await openWorkspace()
    drag(item('CLAUDE.md'), item('docs'))
    await waitFor(() => expect(dialog()).toBeInTheDocument())
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(fs.list()).toEqual(['.claude', 'CLAUDE.md', 'docs'])
  })

  it('highlights the folder a drop moves into, or the whole tree for the top (FR-MV-001)', async () => {
    await openWorkspace()
    fireEvent.click(item('docs'))
    const { transfer } = dragOver(item('CLAUDE.md'), item('docs'))
    expect(item('docs')).toHaveAttribute('data-drop-target')
    // Over a file in docs: docs is still the target.
    fireEvent.dragOver(item('guide.md'), { dataTransfer: transfer })
    expect(item('docs')).toHaveAttribute('data-drop-target')
    expect(item('guide.md')).not.toHaveAttribute('data-drop-target')
    fireEvent.dragEnd(item('CLAUDE.md'), { dataTransfer: transfer })
    expect(item('docs')).not.toHaveAttribute('data-drop-target')

    dragOver(item('guide.md'), tree())
    expect(tree()).toHaveAttribute('data-drop-target')
  })

  it('refuses its own folder, itself and a folder inside it (FR-MV-001)', async () => {
    const fs = await openWorkspace()
    fireEvent.click(item('docs'))
    fireEvent.click(item('api'))
    // guide.md is already in docs: over docs, or over its own row, there's no drop.
    expect(drag(item('guide.md'), item('docs'))).toBe(false)
    expect(drag(item('guide.md'), item('index.md'))).toBe(true)
    await waitFor(() => expect(dialog()).toHaveTextContent('Move guide.md into api?'))
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(dragOver(item('guide.md'), item('guide.md')).allowed).toBe(false)
    // A folder can't go into itself or a folder inside it; CLAUDE.md is at the top already.
    expect(drag(item('docs'), item('docs'))).toBe(false)
    expect(drag(item('docs'), item('api'))).toBe(false)
    expect(drag(item('CLAUDE.md'), tree())).toBe(false)
    expect(item('docs')).not.toHaveAttribute('data-drop-target')
    await sleep(50)
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(fs.list('docs')).toEqual(['api', 'guide.md', 'logo.png'])
  })

  it('ignores files dragged in from outside the browser and text from the editor (FR-MV-003)', async () => {
    await openWorkspace()
    for (const types of [['Files'], ['text/plain', 'text/html']]) {
      const transfer = dataTransfer(types)
      expect(fireEvent.dragOver(item('docs'), { dataTransfer: transfer })).toBe(true)
      fireEvent.drop(item('docs'), { dataTransfer: transfer })
    }
    expect(item('docs')).not.toHaveAttribute('data-drop-target')
    await sleep(50)
    expect(screen.queryByRole('alertdialog')).toBeNull()
    // A row puts only its own type on the drag, so dropping it in the editor inserts nothing.
    const { transfer } = dragOver(item('CLAUDE.md'), item('docs'))
    expect(transfer.types).toEqual([DRAG_TYPE])
  })

  it('holding a drag over a collapsed folder expands it (FR-MV-002)', async () => {
    await openWorkspace()
    expect(item('docs')).toHaveAttribute('aria-expanded', 'false')
    dragOver(item('CLAUDE.md'), item('docs'))
    await sleep(400)
    expect(item('docs')).toHaveAttribute('aria-expanded', 'false')
    await waitFor(() => expect(item('docs')).toHaveAttribute('aria-expanded', 'true'), {
      timeout: 1000,
    })
  })

  it('refuses a name already in the target folder, ignoring case, and overwrites nothing (DR-MV-01.3)', async () => {
    const fs = await openWorkspace({ ...TREE, docs: { 'claude.md': '# Other\n' } })
    drag(item('CLAUDE.md'), item('docs'))
    await confirmMove()
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        "docs already has an item named CLAUDE.md, so CLAUDE.md wasn't moved.",
      ),
    )
    expect(fs.read('CLAUDE.md')).toBe('# Claude\n')
    expect(fs.read('docs/claude.md')).toBe('# Other\n')
  })
})

describe('move it safely (KIMP-042 HLR-MV-02)', () => {
  it('saves an open file first, and keeps it open under its new path (DR-MV-02.1)', async () => {
    const fs = await openWorkspace()
    fireEvent.click(item('.claude'))
    fireEvent.click(item('rules'))
    await openFile('frontend.md', 'Frontend rules')
    fireEvent.change(activePanel().getByLabelText('Frontmatter YAML'), {
      target: { value: 'paths: []' },
    })
    drag(item('frontend.md'), item('docs'))
    await confirmMove()
    await waitFor(() => expect(item('frontend.md')).toHaveAttribute('title', 'docs/frontend.md'))
    expect(item('frontend.md')).toHaveAttribute('aria-current', 'page')
    expect(fs.read('docs/frontend.md')).toContain('paths: []')
    expect(fs.has('.claude/rules/frontend.md')).toBe(false)
    expect(screen.getByTestId('save-status')).toHaveTextContent('Saved')
    // Still the same tab: more edits save at the new path, with no conflict.
    fireEvent.change(activePanel().getByLabelText('Frontmatter YAML'), {
      target: { value: 'paths: [x]' },
    })
    await waitFor(() => expect(fs.read('docs/frontend.md')).toContain('paths: [x]'), {
      timeout: 3000,
    })
  })

  it('moves the folder holding the open file by copying when move() fails (DR-MV-02.1, DR-MV-02.3)', async () => {
    const fs = await openWorkspace()
    fs.moveSupport = 'files'
    fireEvent.click(item('docs'))
    await openFile('guide.md', 'Guide')
    drag(item('docs'), item('.claude'))
    await confirmMove()
    await waitFor(() => expect(item('guide.md')).toHaveAttribute('title', '.claude/docs/guide.md'))
    expect(item('guide.md')).toHaveAttribute('aria-current', 'page')
    expect(fs.read('.claude/docs/guide.md')).toBe(GUIDE)
    // The next check finds the file where it now is: no "deleted" banner.
    fireEvent.focus(window)
    await sleep(300)
    expect(screen.getByTestId('save-status')).toHaveTextContent('Saved')
  })

  it('reports a partial folder copy and keeps the original (FR-MV-004)', async () => {
    const fs = await openWorkspace()
    fs.moveSupport = 'none'
    fs.writesLeft = 1
    drag(item('docs'), item('.claude'))
    await confirmMove()
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'partial copy was left at .claude/docs: delete it before trying again',
      ),
    )
    expect(fs.read('docs/guide.md')).toBe(GUIDE)
  })

  it('back and forward history follows the move (DR-MV-02.2)', async () => {
    const fs = await openWorkspace()
    await openFile('CLAUDE.md', 'Claude')
    fireEvent.click(item('docs'))
    await openFile('guide.md', 'Guide')
    drag(item('CLAUDE.md'), item('docs'))
    await confirmMove()
    await waitFor(() => expect(fs.has('docs/CLAUDE.md')).toBe(true))
    fireEvent.click(screen.getByRole('button', { name: 'Go back' }))
    await waitFor(() => expect(editorText()).toContain('Claude'))
    expect(item('CLAUDE.md')).toHaveAttribute('aria-current', 'page')
    expect(item('CLAUDE.md')).toHaveAttribute('title', 'docs/CLAUDE.md')
  })
})

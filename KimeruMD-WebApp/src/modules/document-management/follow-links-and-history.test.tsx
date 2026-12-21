// Following links (KIMP-029) and going back and forward (KIMP-035) in the workspace, against an
// in-memory file system. Each tab gets a stand-in editor that records where it was asked to go.
// The whole flow in a real browser, with Ctrl+click and the browser's own buttons, is in
// tests/e2e/follow-links.spec.ts.

import { act, render, waitFor } from '@testing-library/react'
import { useEffect } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { EditorViewState } from '@/modules/document-editing'
import { FakeFileSystem } from '@/test/fake-file-system'
import { SETTLE_DELAY_MS } from './explorer'
import { type MarkdownSource, type Workspace, useWorkspace } from './workspace'
import { WorkspaceProvider } from './workspace-context'

/** A tab's stand-in editor: its file's headings, where the user is, and what it was asked. */
interface FakeEditor extends MarkdownSource {
  path: string
  headings: string[]
  place: EditorViewState
  scrolledTo: string[]
  restored: EditorViewState[]
}

const at = (block: number): EditorViewState => ({ block, focused: false, scrollTop: block * 100 })

let editors: Map<number, FakeEditor>

beforeEach(() => {
  editors = new Map()
  // Each test starts on its own page entry.
  window.history.replaceState(null, '')
})

afterEach(() => {
  vi.restoreAllMocks()
  delete window.showDirectoryPicker
})

/** Renders the provider; each tab gets a fake editor. Returns a getter for the latest workspace. */
function renderWorkspace() {
  let latest: Workspace | null = null
  function Probe() {
    const workspace = useWorkspace()
    latest = workspace
    useEffect(() => {
      for (const tab of workspace.tabs) {
        const loaded = tab.file
        if (!loaded || editors.get(tab.id)?.path === tab.path) continue
        const editor: FakeEditor = {
          path: tab.path,
          headings: [...loaded.loadedText.matchAll(/^#+ (.*)$/gm)].map(([, text]) =>
            text.toLowerCase().replaceAll(' ', '-'),
          ),
          place: loaded.viewState ?? at(0),
          scrolledTo: loaded.heading ? [loaded.heading] : [],
          restored: [],
          getMarkdown: () => loaded.loadedText,
          getViewState: () => editor.place,
          setViewState: (state) => {
            editor.place = state
            editor.restored.push(state)
          },
          scrollToHeading: (fragment) => {
            if (!editor.headings.includes(fragment)) return false
            editor.scrolledTo.push(fragment)
            return true
          },
        }
        editors.set(tab.id, editor)
      }
    })
    return null
  }
  render(
    <WorkspaceProvider editors={{ current: editors as Map<number, MarkdownSource> }}>
      <Probe />
    </WorkspaceProvider>,
  )
  return () => latest!
}

const REPO = {
  'CLAUDE.md': '# Claude\n\n@docs/guide.md\n',
  'README.md': '# Readme\n',
  'tree_view.png': new Uint8Array([1]),
  docs: {
    'guide.md': '# Guide\n\n## Setup\n',
    'glossary.md': '# Glossary\n\n## Terms\n',
    decisions: { 'ADR-0001.md': '# ADR\n\n## Context\n', 'README.md': '# Decisions\n' },
    empty: { 'image.png': new Uint8Array([1]) },
  },
}

async function openRepo() {
  const fs = new FakeFileSystem('repo', REPO)
  window.showDirectoryPicker = vi.fn(async () => fs.rootHandle)
  const workspace = renderWorkspace()
  await act(() => workspace().openFolder())
  await waitFor(() => expect(workspace().scanning).toBe(false))
  return { fs, workspace }
}

async function open(workspace: () => Workspace, path: string) {
  await act(() => workspace().selectFile(path, 'preview'))
  await waitFor(() => expect(editorOf(workspace)?.path).toBe(path))
}

const editorOf = (workspace: () => Workspace) => {
  const id = workspace().activeTabId
  return id === null ? undefined : editors.get(id)
}

/** Follows a link from the active file and waits for the workspace to settle. */
async function follow(workspace: () => Workspace, href: string) {
  let result: string | null = null
  await act(async () => {
    result = await workspace().followLink(href)
  })
  return result
}

async function back(workspace: () => Workspace, expected: string) {
  act(() => workspace().goBack())
  await waitFor(() => expect(editorOf(workspace)?.path).toBe(expected))
}

async function forward(workspace: () => Workspace, expected: string) {
  act(() => workspace().goForward())
  await waitFor(() => expect(editorOf(workspace)?.path).toBe(expected))
}

describe('following a link (HLR-FL-01)', () => {
  it('opens a relative link’s file in the preview tab and scrolls to its heading (DR-FL-01.2, DR-FL-02.1)', async () => {
    const { workspace } = await openRepo()
    await open(workspace, 'docs/guide.md')
    await follow(workspace, 'decisions/ADR-0001.md#context')
    expect(workspace().file?.path).toBe('docs/decisions/ADR-0001.md')
    expect(workspace().tabs).toHaveLength(1)
    expect(workspace().tabs[0].preview).toBe(true)
    expect(editorOf(workspace)!.scrolledTo).toEqual(['context'])
    expect(workspace().notice).toBeNull()
  })

  it('activates the file’s tab if it has one, and scrolls there', async () => {
    const { workspace } = await openRepo()
    await act(() => workspace().selectFile('docs/glossary.md'))
    await open(workspace, 'docs/guide.md')
    await follow(workspace, '/docs/glossary.md#terms')
    expect(workspace().file?.path).toBe('docs/glossary.md')
    expect(workspace().tabs).toHaveLength(2)
    expect(editorOf(workspace)!.scrolledTo).toEqual(['terms'])
  })

  it('follows @path imports from CLAUDE.md the same way (DR-FL-01.3)', async () => {
    const { workspace } = await openRepo()
    await open(workspace, 'CLAUDE.md')
    await follow(workspace, 'docs/guide.md')
    expect(workspace().file?.path).toBe('docs/guide.md')
  })

  it('a link to a folder opens its README, or selects a folder without one (FR-FL-003)', async () => {
    const { workspace } = await openRepo()
    await open(workspace, 'docs/guide.md')
    expect(await follow(workspace, 'decisions/')).toBeNull()
    expect(workspace().file?.path).toBe('docs/decisions/README.md')
    expect(await follow(workspace, '../empty')).toBe('docs/empty')
    expect(workspace().file?.path).toBe('docs/decisions/README.md')
    expect(await follow(workspace, '/')).toBeNull()
    expect(workspace().file?.path).toBe('README.md')
  })

  it('a heading in the current file scrolls there (DR-FL-02.1)', async () => {
    const { workspace } = await openRepo()
    await open(workspace, 'docs/guide.md')
    await follow(workspace, '#setup')
    expect(editorOf(workspace)!.scrolledTo).toEqual(['setup'])
    expect(workspace().notice).toBeNull()
  })
})

describe('external and broken links (HLR-FL-03)', () => {
  it('web and mail links open in a new browser tab (DR-FL-03.1)', async () => {
    const opened = vi.spyOn(window, 'open').mockReturnValue(null)
    const { workspace } = await openRepo()
    await open(workspace, 'docs/guide.md')
    await follow(workspace, 'https://github.com')
    expect(opened).toHaveBeenCalledWith('https://github.com', '_blank', 'noopener,noreferrer')
    expect(workspace().file?.path).toBe('docs/guide.md')
  })

  it('a missing file or heading says so and changes nothing (DR-FL-03.2)', async () => {
    const { workspace } = await openRepo()
    await open(workspace, 'docs/guide.md')
    await follow(workspace, 'missing.md')
    expect(workspace().notice?.message).toBe('Not found: docs/missing.md')
    expect(workspace().file?.path).toBe('docs/guide.md')
    await follow(workspace, '#nowhere')
    expect(workspace().notice?.message).toBe('Not found: #nowhere')
    await follow(workspace, '/docs/glossary.md#nowhere')
    expect(workspace().file?.path).toBe('docs/glossary.md')
    // A missing heading in another file opens it at the top (OQ-03); the editor reports it.
    expect(workspace().tabs.find((tab) => tab.path === 'docs/glossary.md')?.file?.heading).toBe(
      'nowhere',
    )
  })

  it('a missing heading in a file with a tab says so (DR-FL-03.2)', async () => {
    const { workspace } = await openRepo()
    await act(() => workspace().selectFile('docs/glossary.md'))
    await open(workspace, 'docs/guide.md')
    await follow(workspace, 'glossary.md#nowhere')
    expect(workspace().file?.path).toBe('docs/glossary.md')
    expect(workspace().notice?.message).toBe('Not found: docs/glossary.md#nowhere')
  })

  it('a file that isn’t Markdown says it can’t be opened (FR-FL-004)', async () => {
    const { workspace } = await openRepo()
    await open(workspace, 'docs/guide.md')
    await follow(workspace, '../tree_view.png')
    expect(workspace().notice?.message).toBe(
      "Can't open tree_view.png: only Markdown files open in Kimeru-MarkDown.",
    )
    expect(workspace().file?.path).toBe('docs/guide.md')
  })

  it('a link outside the workspace says it can’t be opened (DR-FL-03.3)', async () => {
    const { workspace } = await openRepo()
    await open(workspace, 'CLAUDE.md')
    await follow(workspace, '~/.claude/my-instructions.md')
    expect(workspace().notice?.message).toBe(
      "Can't open ~/.claude/my-instructions.md: it's outside the workspace.",
    )
    await follow(workspace, '../other-repo/README.md')
    expect(workspace().notice?.message).toBe(
      "Can't open ../other-repo/README.md: it's outside the workspace.",
    )
    expect(workspace().file?.path).toBe('CLAUDE.md')
  })
})

describe('back and forward (KIMP-035)', () => {
  it('goes back and forward through followed links and opened files, each where it was left (DR-NV-01.1, FR-NV-001, DR-NV-02.2)', async () => {
    const { workspace } = await openRepo()
    await open(workspace, 'CLAUDE.md')
    expect(workspace().canGoBack).toBe(false)
    editorOf(workspace)!.place = at(2)
    await follow(workspace, 'docs/guide.md')
    editorOf(workspace)!.place = at(1)
    await act(() => workspace().selectFile('docs/glossary.md'))
    expect(workspace().canGoBack).toBe(true)
    expect(workspace().canGoForward).toBe(false)

    await back(workspace, 'docs/guide.md')
    // guide.md's preview tab was reused by glossary.md: guide.md is opened again, where it was left.
    expect(editorOf(workspace)!.place).toEqual(at(1))
    expect(workspace().canGoForward).toBe(true)
    await back(workspace, 'CLAUDE.md')
    expect(editorOf(workspace)!.place).toEqual(at(2))
    expect(workspace().canGoBack).toBe(false)

    await forward(workspace, 'docs/guide.md')
    await forward(workspace, 'docs/glossary.md')
    expect(workspace().canGoForward).toBe(false)
  })

  it('switching to an open tab adds an entry, and going back restores that tab’s place (DR-NV-01.1)', async () => {
    const { workspace } = await openRepo()
    await act(() => workspace().selectFile('docs/glossary.md'))
    editorOf(workspace)!.place = at(3)
    await act(() => workspace().selectFile('docs/guide.md'))
    const glossaryTab = workspace().tabs.find((tab) => tab.path === 'docs/glossary.md')!
    // The user scrolls elsewhere in glossary.md later; Back returns to where it was left.
    editors.get(glossaryTab.id)!.place = at(0)
    await back(workspace, 'docs/glossary.md')
    expect(editorOf(workspace)!.restored).toEqual([at(3)])
    expect(workspace().tabs).toHaveLength(2)
  })

  it('a closed tab’s file is reopened by going back (FR-NV-003)', async () => {
    const { workspace } = await openRepo()
    await act(() => workspace().selectFile('docs/glossary.md'))
    editorOf(workspace)!.place = at(1)
    await act(() => workspace().selectFile('docs/guide.md'))
    const glossaryTab = workspace().tabs.find((tab) => tab.path === 'docs/glossary.md')!
    await act(() => workspace().closeTabs([glossaryTab.id]))
    await back(workspace, 'docs/glossary.md')
    expect(editorOf(workspace)!.place).toEqual(at(1))
  })

  it('cycling through tabs adds only the tab settled on (FR-NV-002)', async () => {
    const { workspace } = await openRepo()
    for (const path of ['CLAUDE.md', 'README.md', 'docs/guide.md']) {
      await act(() => workspace().selectFile(path))
    }
    // Three entries; now Alt+PgDn twice, quickly: CLAUDE.md, then README.md.
    await act(() => workspace().activateNextTab(1))
    await act(() => workspace().activateNextTab(1))
    expect(workspace().file?.path).toBe('README.md')
    await act(() => new Promise((resolve) => setTimeout(resolve, SETTLE_DELAY_MS + 50)))
    await back(workspace, 'docs/guide.md')
    await back(workspace, 'README.md')
    await back(workspace, 'CLAUDE.md')
    expect(workspace().canGoBack).toBe(false)
  })

  it('a renamed file keeps its entries (FR-NV-003)', async () => {
    const { workspace } = await openRepo()
    await open(workspace, 'docs/glossary.md')
    await open(workspace, 'docs/guide.md')
    await act(() => workspace().renameItem('docs/glossary.md', 'terms.md'))
    await back(workspace, 'docs/terms.md')
  })

  it('a file that no longer exists is skipped, with a notice (DR-NV-02.3)', async () => {
    const { fs, workspace } = await openRepo()
    await open(workspace, 'CLAUDE.md')
    await open(workspace, 'docs/glossary.md')
    await open(workspace, 'docs/guide.md')
    fs.remove('docs/glossary.md')
    await back(workspace, 'CLAUDE.md')
    expect(workspace().statusNote).toBe('Skipped docs/glossary.md: it no longer exists')
  })

  it('a deleted file with nothing beyond it leaves the user where they were (DR-NV-02.3)', async () => {
    const { fs, workspace } = await openRepo()
    await open(workspace, 'docs/glossary.md')
    await open(workspace, 'docs/guide.md')
    fs.remove('docs/glossary.md')
    act(() => workspace().goBack())
    await waitFor(() =>
      expect(workspace().statusNote).toBe('Skipped docs/glossary.md: it no longer exists'),
    )
    await waitFor(() => expect(workspace().canGoForward).toBe(false))
    expect(workspace().file?.path).toBe('docs/guide.md')
  })

  it('another folder starts a new history (DR-NV-01.3)', async () => {
    const { workspace } = await openRepo()
    await open(workspace, 'CLAUDE.md')
    await open(workspace, 'docs/guide.md')
    expect(workspace().canGoBack).toBe(true)
    await act(() => workspace().openFolder())
    await waitFor(() => expect(workspace().scanning).toBe(false))
    expect(workspace().canGoBack).toBe(false)
    expect(workspace().canGoForward).toBe(false)
  })
})

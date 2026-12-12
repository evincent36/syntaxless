// The workspace's images service (KIMP-013): what the editor gets for reading and saving images,
// with a folder open and for a single file opened without one.

import { act, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MISSING_IMAGE_URL as MISSING } from '@/modules/document-editing'
import { FakeFileSystem } from '@/test/fake-file-system'
import { type Workspace, useWorkspace } from './workspace'
import { WorkspaceProvider } from './workspace-context'

const PNG = new Uint8Array([137, 80, 78, 71])
const png = (name: string) => new File([PNG], name, { type: 'image/png' })

afterEach(() => {
  vi.restoreAllMocks()
  delete window.showDirectoryPicker
})

/** Renders the provider and returns a getter for the latest workspace value. */
function renderWorkspace() {
  let latest: Workspace | null = null
  function Probe() {
    latest = useWorkspace()
    return null
  }
  render(
    <WorkspaceProvider editors={{ current: new Map() }}>
      <Probe />
    </WorkspaceProvider>,
  )
  return () => latest!
}

describe('the images service', () => {
  it('with a folder: saves into images/ next to the file, lists and resolves images', async () => {
    const fs = new FakeFileSystem('repo', {
      docs: { 'guide.md': '# Guide\n', 'tree.png': PNG },
      'logo.png': PNG,
    })
    window.showDirectoryPicker = vi.fn(async () => fs.rootHandle)
    URL.createObjectURL = vi.fn(() => 'blob:image')
    URL.revokeObjectURL = vi.fn()
    const workspace = renderWorkspace()
    await act(() => workspace().openFolder())
    await waitFor(() => expect(workspace().scanning).toBe(false))
    await act(() => workspace().selectFile('docs/guide.md'))
    await waitFor(() => expect(workspace().file?.path).toBe('docs/guide.md'))

    const { images } = workspace()
    // Sorted by path from the workspace root: docs/tree.png, then logo.png.
    expect(await images.list()).toEqual(['tree.png', '../logo.png'])
    expect(await images.resolve('tree.png')).toBe('blob:image')
    expect(await images.resolve('missing.png')).toBe(MISSING)
    expect(await images.resolve('https://example.com/a.png')).toBe('https://example.com/a.png')
    expect(await images.save(png('shot.png'), false)).toBe('images/shot.png')
    expect(fs.bytes('docs/images/shot.png')).toEqual(PNG)
    expect(workspace().notice).toBeNull()
  })

  it('a single file opened without a folder: saving shows a message and gives nothing (FR-IM-007)', async () => {
    const workspace = renderWorkspace()
    await act(() => workspace().openUploadedFile(new File(['# Notes\n'], 'notes.md')))
    await waitFor(() => expect(workspace().file?.name).toBe('notes.md'))

    expect(await act(() => workspace().images.save(png('image.png'), true))).toBeNull()
    expect(workspace().notice).toEqual({
      kind: 'warning',
      message: 'Images can be pasted or dropped only when a folder is open.',
    })
    expect(await workspace().images.resolve('tree.png')).toBe(MISSING)
  })
})

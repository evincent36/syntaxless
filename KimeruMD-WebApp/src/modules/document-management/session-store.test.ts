// The IndexedDB store fails quietly (KIMP-039 DR-SR-03.3). Storing and reading real handles needs
// a browser: see tests/e2e/session-restore.spec.ts.

import { afterEach, describe, expect, it, vi } from 'vitest'
import { canRemember, forgetWorkspace, loadWorkspace, rememberWorkspace } from './session-store'

afterEach(() => {
  vi.unstubAllGlobals()
})

const record = {
  kind: 'folder' as const,
  handle: { kind: 'directory', name: 'repo' } as FileSystemDirectoryHandle,
  currentPath: null,
  explorer: { open: true, width: 280, expanded: [] },
}

describe('session store (KIMP-039)', () => {
  it('remembers nothing where IndexedDB doesn’t exist', async () => {
    expect(canRemember()).toBe(false)
    expect(await loadWorkspace()).toBeNull()
    await expect(rememberWorkspace(record)).resolves.toBeUndefined()
    await expect(forgetWorkspace()).resolves.toBeUndefined()
  })

  it('starts with nothing remembered, and never fails, when storage is blocked (DR-SR-03.3)', async () => {
    vi.stubGlobal('indexedDB', {
      open: () => {
        throw new DOMException('blocked', 'SecurityError')
      },
    })
    expect(canRemember()).toBe(true)
    await expect(rememberWorkspace(record)).resolves.toBeUndefined()
    expect(await loadWorkspace()).toBeNull()
    await expect(forgetWorkspace()).resolves.toBeUndefined()
  })
})

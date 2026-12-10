import { describe, expect, it } from 'vitest'
import { FakeFileSystem } from '@/test/fake-file-system'
import { type SavedCopy, saveFile } from './save-file'

const ORIGINAL = '# Title\r\n\r\nFirst paragraph.\r\n'

function setup(content: string | Uint8Array = ORIGINAL) {
  const fs = new FakeFileSystem('repo', { 'doc.md': content })
  const handle = fs.fileHandle('doc.md')
  const saved: SavedCopy = { text: fs.read('doc.md'), lastModified: fs.lastModified('doc.md') }
  const save = (text: string, ask = false) =>
    saveFile(handle, text, saved, { accessHandle: fs.rootHandle, ask })
  return { fs, saved, save, handle }
}

describe('saveFile', () => {
  it('writes nothing when the text is unchanged, so the modified time stays (FR-SV-001)', async () => {
    const { fs, saved, save } = setup()
    expect(await save(ORIGINAL)).toEqual({ kind: 'unchanged' })
    expect(fs.writes).toEqual([])
    expect(fs.lastModified('doc.md')).toBe(saved.lastModified)
  })

  it('writes the new text exactly and returns the new saved copy (FR-SV-003, FR-SV-004)', async () => {
    const { fs, saved, save } = setup()
    const text = '# Title\r\n\r\nEdited paragraph.\r\n'
    const result = await save(text)
    expect(fs.read('doc.md')).toBe(text)
    expect(result).toEqual({
      kind: 'written',
      saved: { text, lastModified: fs.lastModified('doc.md') },
    })
    expect(fs.lastModified('doc.md')).toBeGreaterThan(saved.lastModified)
  })

  it('keeps a byte order mark that is part of the text (FR-SV-003)', async () => {
    const bom = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode('# A\n')])
    const { fs, saved, save } = setup(bom)
    await save(saved.text.replace('A', 'B'))
    expect(Array.from(fs.bytes('doc.md').slice(0, 3))).toEqual([0xef, 0xbb, 0xbf])
    expect(fs.read('doc.md')).toBe('﻿# B\n')
  })

  it('does not write when another tool changed the file (FR-SV-002)', async () => {
    const { fs, save } = setup()
    fs.writeExternally('doc.md', '# Changed by Claude Code\n')
    expect(await save('# Mine\n')).toEqual({ kind: 'changed-on-disk' })
    expect(fs.read('doc.md')).toBe('# Changed by Claude Code\n')
    expect(fs.writes).toEqual([])
  })

  it('writes when the file was only touched, not changed (KIMP-026 FR-EC-002)', async () => {
    const { fs, save } = setup()
    fs.touch('doc.md')
    expect((await save('# Mine\n')).kind).toBe('written')
    expect(fs.read('doc.md')).toBe('# Mine\n')
  })

  it('reports a deleted file as missing without recreating it (KIMP-026 DR-EC-04.1)', async () => {
    const { fs, save } = setup()
    fs.remove('doc.md')
    expect(await save('# Mine\n')).toEqual({ kind: 'missing' })
    expect(fs.entry('doc.md')).toBeUndefined()
  })

  it('overwrites a file changed on disk only when forced (KIMP-026 FR-EC-007)', async () => {
    const { fs, saved, handle } = setup()
    fs.writeExternally('doc.md', '# Theirs\n')
    const options = { accessHandle: fs.rootHandle, ask: true, force: true }
    expect((await saveFile(handle, '# Mine\n', saved, options)).kind).toBe('written')
    expect(fs.read('doc.md')).toBe('# Mine\n')
  })

  it('reports a failed write with its reason (FR-SV-005)', async () => {
    const { fs, save } = setup()
    fs.failWrites = 'NoModificationAllowedError'
    expect(await save('# Mine\n')).toEqual({ kind: 'failed', reason: 'the file is locked' })
    expect(fs.read('doc.md')).toBe(ORIGINAL)
  })

  it('needs access without asking, and asks only when allowed to (FR-SV-009)', async () => {
    const { fs, save } = setup()
    fs.permission = 'prompt'
    expect(await save('# Mine\n')).toEqual({ kind: 'access-needed' })
    expect(fs.permissionRequests).toBe(0)
    expect((await save('# Mine\n', true)).kind).toBe('written')
    expect(fs.permissionRequests).toBe(1)
  })

  it('stays access-needed when the user refuses the prompt', async () => {
    const { fs, save } = setup()
    fs.permission = 'prompt'
    fs.grantOnRequest = false
    expect(await save('# Mine\n', true)).toEqual({ kind: 'access-needed' })
    expect(fs.read('doc.md')).toBe(ORIGINAL)
  })
})

import { describe, expect, it } from 'vitest'
import { isReadOnlyHandle, readOnlyFolder } from './read-only-folder'

function file(path: string) {
  const made = new File(['x'], path.slice(path.lastIndexOf('/') + 1))
  Object.defineProperty(made, 'webkitRelativePath', { value: path })
  return made
}

describe('read-only folder handles (KIMP-002 FR-OP-015)', () => {
  it('refuse every write', async () => {
    const root = readOnlyFolder([file('.claude/a.md'), file('.claude/rules/b.md')])!
    const denied = { name: 'NotAllowedError' }
    await expect(root.getFileHandle('new.md', { create: true })).rejects.toMatchObject(denied)
    await expect(root.getDirectoryHandle('new', { create: true })).rejects.toMatchObject(denied)
    await expect(root.removeEntry('a.md')).rejects.toMatchObject(denied)
    const a = await root.getFileHandle('a.md')
    await expect(a.createWritable()).rejects.toMatchObject(denied)
    expect(isReadOnlyHandle(root)).toBe(true)
    expect(isReadOnlyHandle(a)).toBe(true)
  })

  it('report missing entries and the wrong kind as real handles do', async () => {
    const root = readOnlyFolder([file('.claude/a.md')])!
    await expect(root.getFileHandle('b.md')).rejects.toMatchObject({ name: 'NotFoundError' })
    await expect(root.getDirectoryHandle('a.md')).rejects.toMatchObject({
      name: 'TypeMismatchError',
    })
  })

  it('is null without files', () => expect(readOnlyFolder([])).toBeNull())
})

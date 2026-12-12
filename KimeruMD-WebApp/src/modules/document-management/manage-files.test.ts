// Creating, renaming, moving and deleting on disk (KIMP-001, KIMP-033, KIMP-042), against the in-memory file system.

import { describe, expect, it } from 'vitest'
import { FakeFileSystem } from '@/test/fake-file-system'
import {
  countFiles,
  createEmptyFile,
  createFolder as createFolderIn,
  isNameTaken,
  moveEntry,
  nameProblem,
  PartialCopyError,
  renameEntry,
  withMarkdownExtension,
} from './manage-files'

const files = () =>
  new FakeFileSystem('repo', {
    'CLAUDE.md': '# Claude\n',
    'notes.txt': 'not markdown',
    docs: {
      'guide.md': '# Guide\r\n\r\nKeep CRLF.\r\n',
      'logo.png': new Uint8Array([137, 80, 78, 71, 0, 255]),
      api: { 'index.md': '# API\n' },
    },
  })

async function dir(fs: FakeFileSystem, path: string) {
  let handle = fs.rootHandle
  for (const part of path.split('/')) handle = await handle.getDirectoryHandle(part)
  return handle
}

describe('names (KIMP-001 FR-CD-002, FR-CD-003)', () => {
  it('rejects empty names, characters invalid on Windows and a trailing dot', () => {
    expect(nameProblem('')).toBe('Enter a name.')
    for (const character of ['\\', '/', ':', '*', '?', '"', '<', '>', '|']) {
      expect(nameProblem(`a${character}b`)).toMatch(/can’t contain/)
    }
    expect(nameProblem('notes.')).toMatch(/dot/)
    expect(nameProblem('.claude')).toBeNull()
    expect(nameProblem('notes v2.md')).toBeNull()
  })

  it('adds .md only when there is no extension', () => {
    expect(withMarkdownExtension('notes')).toBe('notes.md')
    expect(withMarkdownExtension('notes.md')).toBe('notes.md')
    expect(withMarkdownExtension('notes.markdown')).toBe('notes.markdown')
    expect(withMarkdownExtension('notes.txt')).toBe('notes.txt')
    expect(withMarkdownExtension('.env')).toBe('.env.md')
  })

  it('finds a taken name ignoring case, including non-Markdown files and folders', async () => {
    const fs = files()
    expect(await isNameTaken(fs.rootHandle, 'claude.md')).toBe(true)
    expect(await isNameTaken(fs.rootHandle, 'notes.txt')).toBe(true)
    expect(await isNameTaken(fs.rootHandle, 'DOCS')).toBe(true)
    expect(await isNameTaken(fs.rootHandle, 'new.md')).toBe(false)
    expect(await isNameTaken(fs.rootHandle, 'claude.md', 'CLAUDE.md')).toBe(false)
  })
})

describe('creating (KIMP-001 FR-CD-005)', () => {
  it('creates an empty file', async () => {
    const fs = files()
    await createEmptyFile(await dir(fs, 'docs'), 'new.md')
    expect(fs.bytes('docs/new.md')).toHaveLength(0)
  })
})

describe('renaming (KIMP-033 DR-MF-02.3, FR-MF-003)', () => {
  for (const moveSupport of ['all', 'none'] as const) {
    describe(moveSupport === 'all' ? 'with move()' : 'by copy and delete', () => {
      it('renames a file and keeps its bytes exactly', async () => {
        const fs = files()
        fs.moveSupport = moveSupport
        const docs = await dir(fs, 'docs')
        const renamed = await renameEntry(docs, await docs.getFileHandle('guide.md'), 'intro.md')
        expect(renamed.name).toBe('intro.md')
        expect(fs.has('docs/guide.md')).toBe(false)
        expect(fs.read('docs/intro.md')).toBe('# Guide\r\n\r\nKeep CRLF.\r\n')
      })

      it('renames a folder with everything in it, including non-Markdown files', async () => {
        const fs = files()
        fs.moveSupport = moveSupport
        await renameEntry(fs.rootHandle, await dir(fs, 'docs'), 'documentation')
        expect(fs.has('docs')).toBe(false)
        expect(fs.list('documentation')).toEqual(['api', 'guide.md', 'logo.png'])
        expect(fs.bytes('documentation/logo.png')).toEqual(
          new Uint8Array([137, 80, 78, 71, 0, 255]),
        )
        expect(fs.read('documentation/api/index.md')).toBe('# API\n')
      })

      it('changes only the case of a name without losing the file', async () => {
        const fs = files()
        fs.moveSupport = moveSupport
        await renameEntry(
          fs.rootHandle,
          await fs.rootHandle.getFileHandle('CLAUDE.md'),
          'claude.md',
        )
        expect(fs.list()).toEqual(['claude.md', 'docs', 'notes.txt'])
        expect(fs.read('claude.md')).toBe('# Claude\n')
      })
    })
  }

  it('copies a folder when move() works only on files', async () => {
    const fs = files()
    fs.moveSupport = 'files'
    await renameEntry(fs.rootHandle, await dir(fs, 'docs'), 'documentation')
    expect(fs.has('docs')).toBe(false)
    expect(fs.read('documentation/guide.md')).toBe('# Guide\r\n\r\nKeep CRLF.\r\n')
  })

  it('keeps the original and reports the partial copy when copying a folder fails', async () => {
    const fs = files()
    fs.moveSupport = 'none'
    fs.writesLeft = 1
    const error = await renameEntry(fs.rootHandle, await dir(fs, 'docs'), 'documentation').catch(
      (caught: unknown) => caught,
    )
    expect(error).toBeInstanceOf(PartialCopyError)
    expect((error as PartialCopyError).copyName).toBe('documentation')
    expect(fs.list('docs')).toEqual(['api', 'guide.md', 'logo.png'])
    expect(fs.read('docs/guide.md')).toBe('# Guide\r\n\r\nKeep CRLF.\r\n')
    expect(fs.has('documentation')).toBe(true)
  })

  it('reports lost access instead of copying', async () => {
    const fs = files()
    const docs = await dir(fs, 'docs')
    const guide = await docs.getFileHandle('guide.md')
    fs.permission = 'denied'
    await expect(renameEntry(docs, guide, 'intro.md')).rejects.toThrow()
    fs.permission = 'granted'
    expect(fs.list('docs')).toEqual(['api', 'guide.md', 'logo.png'])
  })
})

describe('moving into another folder (KIMP-042 DR-MV-02.3, FR-MV-004)', () => {
  for (const moveSupport of ['all', 'files', 'none'] as const) {
    describe(`move() support: ${moveSupport}`, () => {
      it('moves a file down and up, keeping its name and bytes exactly', async () => {
        const fs = files()
        fs.moveSupport = moveSupport
        const docs = await dir(fs, 'docs')
        const moved = await moveEntry(
          docs,
          await docs.getFileHandle('guide.md'),
          await dir(fs, 'docs/api'),
        )
        expect(moved.name).toBe('guide.md')
        expect(fs.list('docs')).toEqual(['api', 'logo.png'])
        expect(fs.read('docs/api/guide.md')).toBe('# Guide\r\n\r\nKeep CRLF.\r\n')

        const api = await dir(fs, 'docs/api')
        await moveEntry(api, await api.getFileHandle('guide.md'), fs.rootHandle)
        expect(fs.list()).toEqual(['CLAUDE.md', 'docs', 'guide.md', 'notes.txt'])
        expect(fs.list('docs/api')).toEqual(['index.md'])
      })

      it('moves a folder with everything in it, including non-Markdown files', async () => {
        const fs = new FakeFileSystem('repo', {
          docs: {
            'guide.md': '# Guide\n',
            'logo.png': new Uint8Array([1, 2, 3]),
            sub: { 'a.md': 'A' },
          },
          archive: {},
        })
        fs.moveSupport = moveSupport
        await moveEntry(fs.rootHandle, await dir(fs, 'docs'), await dir(fs, 'archive'))
        expect(fs.list()).toEqual(['archive'])
        expect(fs.list('archive/docs')).toEqual(['guide.md', 'logo.png', 'sub'])
        expect(fs.bytes('archive/docs/logo.png')).toEqual(new Uint8Array([1, 2, 3]))
        expect(fs.read('archive/docs/sub/a.md')).toBe('A')
      })
    })
  }

  it('keeps the original and reports the partial copy when copying a folder fails', async () => {
    const fs = files()
    fs.moveSupport = 'none'
    fs.writesLeft = 1
    const target = await createFolderIn(fs.rootHandle, 'archive')
    const error = await moveEntry(fs.rootHandle, await dir(fs, 'docs'), target).catch(
      (caught: unknown) => caught,
    )
    expect(error).toBeInstanceOf(PartialCopyError)
    expect((error as PartialCopyError).copyName).toBe('docs')
    expect(fs.list('docs')).toEqual(['api', 'guide.md', 'logo.png'])
    expect(fs.has('archive/docs')).toBe(true)
  })

  it('reports lost access instead of copying', async () => {
    const fs = files()
    const docs = await dir(fs, 'docs')
    const guide = await docs.getFileHandle('guide.md')
    fs.permission = 'denied'
    await expect(moveEntry(docs, guide, fs.rootHandle)).rejects.toThrow()
    fs.permission = 'granted'
    expect(fs.list('docs')).toEqual(['api', 'guide.md', 'logo.png'])
    expect(fs.has('guide.md')).toBe(false)
  })
})

describe('counting (KIMP-033 DR-MF-03.2)', () => {
  it('counts every file at any depth', async () => {
    expect(await countFiles(await dir(files(), 'docs'))).toBe(3)
  })
})

// Images in the workspace (KIMP-013): resolving paths, listing image files and saving pasted
// images, against the in-memory file system.

import { describe, expect, it } from 'vitest'
import { FakeFileSystem } from '@/test/fake-file-system'
import {
  imageFileName,
  isImageName,
  linkPath,
  listImageFiles,
  readImageFile,
  relativePath,
  resolveImagePath,
  saveImageFile,
} from './workspace-images'

const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])

const files = () =>
  new FakeFileSystem('repo', {
    'README.md': '# Readme\n',
    'logo.svg': '<svg/>',
    docs: {
      'guide.md': '# Guide\n',
      'tree view.png': PNG,
      'notes.txt': 'not an image',
      images: { 'a.png': PNG, 'b.JPG': PNG },
    },
    node_modules: { 'skip.png': PNG },
    '.git': { 'skip.png': PNG },
  })

describe('resolving an image path from the current file (FR-IM-001)', () => {
  it.each([
    ['docs/guide.md', 'images/a.png', 'docs/images/a.png'],
    ['docs/guide.md', './images/a.png', 'docs/images/a.png'],
    ['docs/guide.md', '../logo.svg', 'logo.svg'],
    ['docs/guide.md', '/logo.svg', 'logo.svg'],
    ['README.md', 'docs/tree%20view.png', 'docs/tree view.png'],
    ['README.md', 'docs/tree view.png', 'docs/tree view.png'],
    ['README.md', 'logo.svg?raw=true#top', 'logo.svg'],
    ['README.md', 'bad%zzname.png', 'bad%zzname.png'],
  ])('%s → %s is %s', (file, src, expected) => {
    expect(resolveImagePath(file, src)).toBe(expected)
  })

  it.each([
    ['URLs (FR-IM-002)', 'https://example.com/a.png'],
    ['data URLs', 'data:image/png;base64,AAAA'],
    ['protocol-relative URLs', '//cdn.example.com/a.png'],
    ['a path outside the workspace', '../../outside.png'],
    ['an empty path', ''],
  ])('%s are not workspace paths', (_, src) => {
    expect(resolveImagePath('docs/guide.md', src)).toBeNull()
  })
})

describe('the path from the current file to a workspace image (FR-IM-004)', () => {
  it.each([
    ['docs/guide.md', 'docs/images/a.png', 'images/a.png'],
    ['docs/guide.md', 'logo.svg', '../logo.svg'],
    ['README.md', 'docs/images/a.png', 'docs/images/a.png'],
    ['docs/api/index.md', 'docs/images/a.png', '../images/a.png'],
  ])('from %s to %s is %s', (file, target, expected) => {
    expect(relativePath(file, target)).toBe(expected)
    expect(resolveImagePath(file, expected)).toBe(target)
  })

  it('spaces are written %20 in a link', () => {
    expect(linkPath('images/tree view.png')).toBe('images/tree%20view.png')
  })
})

describe('listing image files (FR-IM-004)', () => {
  it('finds every image type at any depth, skipping .git and node_modules', async () => {
    expect(await listImageFiles(files().rootHandle)).toEqual([
      'docs/images/a.png',
      'docs/images/b.JPG',
      'docs/tree view.png',
      'logo.svg',
    ])
  })

  it.each([
    ['a.png', true],
    ['a.JPEG', true],
    ['a.webp', true],
    ['a.gif', true],
    ['a.bmp', false],
    ['png', false],
    ['a.md', false],
  ])('%s is an image: %s', (name, expected) => {
    expect(isImageName(name)).toBe(expected)
  })
})

describe('reading an image', () => {
  it('returns the file, or null when it is missing', async () => {
    const fs = files()
    const image = await readImageFile(fs.rootHandle, 'docs/images/a.png')
    expect(new Uint8Array(await image!.arrayBuffer())).toEqual(PNG)
    expect(await readImageFile(fs.rootHandle, 'docs/images/none.png')).toBeNull()
    expect(await readImageFile(fs.rootHandle, 'nowhere/a.png')).toBeNull()
  })
})

describe('saving a pasted or dropped image (HLR-IM-03)', () => {
  const png = (name: string) => new File([PNG], name, { type: 'image/png' })

  it('saves into images/ next to the file, creating it, and returns the link (DR-IM-03.1)', async () => {
    const fs = files()
    expect(await saveImageFile(fs.rootHandle, 'README.md', png('shot.png'), false)).toBe(
      'images/shot.png',
    )
    expect(fs.bytes('images/shot.png')).toEqual(PNG)
    expect(fs.read('README.md')).toBe('# Readme\n')
  })

  it('never overwrites: -1, -2 are added, ignoring case (FR-IM-006)', async () => {
    const fs = files()
    expect(await saveImageFile(fs.rootHandle, 'docs/guide.md', png('A.png'), false)).toBe(
      'images/A-1.png',
    )
    expect(await saveImageFile(fs.rootHandle, 'docs/guide.md', png('a.png'), false)).toBe(
      'images/a-2.png',
    )
    expect(fs.bytes('docs/images/a.png')).toEqual(PNG)
    expect(fs.list('docs/images').sort()).toEqual(['A-1.png', 'a-2.png', 'a.png', 'b.JPG'])
  })

  it('a name with spaces is linked with %20', async () => {
    const fs = files()
    expect(await saveImageFile(fs.rootHandle, 'README.md', png('my shot.png'), false)).toBe(
      'images/my%20shot.png',
    )
  })

  it('clipboard data gets a timestamp name with its type (FR-IM-006)', () => {
    const at = new Date(2026, 11, 11, 9, 5, 7)
    expect(imageFileName(png('image.png'), true, at)).toBe('image-20261211-090507.png')
    expect(imageFileName(new File([PNG], 'image.jpg', { type: 'image/jpeg' }), true, at)).toBe(
      'image-20261211-090507.jpg',
    )
    expect(imageFileName(new File([PNG], '', { type: 'image/webp' }), false, at)).toBe(
      'image-20261211-090507.webp',
    )
    // A copied file keeps its name, and so does a dropped `image.png`.
    expect(imageFileName(png('diagram.png'), true, at)).toBe('diagram.png')
    expect(imageFileName(png('image.png'), false, at)).toBe('image.png')
  })
})

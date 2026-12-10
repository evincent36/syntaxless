import { describe, expect, it } from 'vitest'
import { FakeFileSystem } from '@/test/fake-file-system'
import {
  ancestorPaths,
  filterTree,
  findNode,
  isMarkdownName,
  listFolder,
  scanFolder,
  type TreeNode,
  typeAheadIndex,
  visibleRows,
} from './workspace-tree'

const repo = () =>
  new FakeFileSystem('Kimeru-md', {
    'CLAUDE.md': '# Claude',
    'readme.MD': 'x',
    'notes.markdown': 'x',
    'package.json': '{}',
    '.gitignore': 'dist',
    '.claude': { rules: { 'frontend.md': 'x', 'settings.json': '{}' } },
    '.github': { workflows: { 'ci.yml': 'x' } },
    '.git': { 'HEAD.md': 'x' },
    node_modules: { pkg: { 'README.md': 'x' } },
    docs: {
      'glossary.md': 'x',
      '02-requirements': { 'KIMP-025-explorer.md': 'x', 'tree_view.png': 'x' },
      '01-product': { 'project-scope.md': 'x' },
    },
    Assets: { 'logo.png': 'x' },
    src: { app: { 'App.tsx': 'x' } },
    apps: { 'Zeta.md': 'x', 'alpha.md': 'x', 'Beta.md': 'x' },
  })

/** The tree as indented lines, folders marked with `/`. */
function outline(nodes: TreeNode[], depth = 0): string[] {
  return nodes.flatMap((node) => [
    `${'  '.repeat(depth)}${node.name}${node.kind === 'folder' ? '/' : ''}`,
    ...(node.kind === 'folder' ? outline(node.children, depth + 1) : []),
  ])
}

describe('isMarkdownName', () => {
  it('accepts .md and .markdown in any case (DR-XP-01.2)', () => {
    expect(['a.md', 'b.MD', 'c.Markdown', 'd.markdown'].every(isMarkdownName)).toBe(true)
    expect(['a.txt', 'md', 'a.md.bak', 'a.mdx', 'tree_view.png'].some(isMarkdownName)).toBe(false)
  })
})

describe('scanFolder', () => {
  it('shows only Markdown files, dot-folders that hold them, and no empty folders', async () => {
    const tree = await scanFolder(repo().rootHandle)
    expect(outline(tree)).toEqual([
      '.claude/',
      '  rules/',
      '    frontend.md',
      'apps/',
      '  alpha.md',
      '  Beta.md',
      '  Zeta.md',
      'docs/',
      '  01-product/',
      '    project-scope.md',
      '  02-requirements/',
      '    KIMP-025-explorer.md',
      '  glossary.md',
      'CLAUDE.md',
      'notes.markdown',
      'readme.MD',
    ])
  })

  it('never shows .git or node_modules (FR-XP-002)', async () => {
    const paths = outline(await scanFolder(repo().rootHandle)).join('\n')
    expect(paths).not.toContain('.git/')
    expect(paths).not.toContain('node_modules')
  })

  it('gives paths relative to the workspace root', async () => {
    const tree = await scanFolder(repo().rootHandle)
    expect(findNode(tree, 'docs/02-requirements/KIMP-025-explorer.md')?.name).toBe(
      'KIMP-025-explorer.md',
    )
    expect(findNode(tree, 'docs/missing.md')).toBeNull()
  })
})

describe('listFolder', () => {
  it('lists the top level before the scan, with folders whose contents are unknown (FR-XP-003)', async () => {
    const top = await listFolder(repo().rootHandle)
    expect(top.map((node) => node.name)).toEqual([
      '.claude',
      '.github',
      'apps',
      'Assets',
      'docs',
      'src',
      'CLAUDE.md',
      'notes.markdown',
      'readme.MD',
    ])
    expect(top.every((node) => node.kind === 'file' || !node.scanned)).toBe(true)
  })
})

describe('tree helpers', () => {
  it('filters on name or path, case-insensitive, keeping parent folders (DR-XP-03.1, FR-XP-006)', async () => {
    const tree = await scanFolder(repo().rootHandle)
    expect(outline(filterTree(tree, 'EXPLORER'))).toEqual([
      'docs/',
      '  02-requirements/',
      '    KIMP-025-explorer.md',
    ])
    expect(outline(filterTree(tree, 'rules/front'))).toEqual([
      '.claude/',
      '  rules/',
      '    frontend.md',
    ])
    expect(filterTree(tree, '  ')).toBe(tree)
    expect(filterTree(tree, 'nothing-matches')).toEqual([])
  })

  it('lists only rows inside expanded folders', async () => {
    const tree = await scanFolder(repo().rootHandle)
    const rows = visibleRows(tree, (folder) => folder.path === 'docs')
    expect(rows.map((row) => `${row.depth}:${row.node.name}`)).toEqual([
      '0:.claude',
      '0:apps',
      '0:docs',
      '1:01-product',
      '1:02-requirements',
      '1:glossary.md',
      '0:CLAUDE.md',
      '0:notes.markdown',
      '0:readme.MD',
    ])
  })

  it('finds parent folders', () => {
    expect(ancestorPaths('a/b/c.md')).toEqual(['a', 'a/b'])
    expect(ancestorPaths('c.md')).toEqual([])
  })

  it('jumps to the next name starting with a letter, wrapping (DR-XP-02.3)', async () => {
    const rows = visibleRows(await scanFolder(repo().rootHandle), () => false)
    const names = rows.map((row) => row.node.name)
    expect(names[typeAheadIndex(rows, 0, 'c')]).toBe('CLAUDE.md')
    expect(names[typeAheadIndex(rows, names.indexOf('notes.markdown'), 'a')]).toBe('apps')
    expect(typeAheadIndex(rows, 2, 'q')).toBe(2)
  })
})

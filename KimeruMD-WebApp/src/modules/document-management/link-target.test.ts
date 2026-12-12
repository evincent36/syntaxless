import { describe, expect, it } from 'vitest'
import { linkSuggestions, readmeOf, resolveLink } from './link-target'
import type { TreeNode } from './workspace-tree'

// Where a followed link leads (KIMP-029).

const FROM = 'docs/03-design/architecture/tech-stack.md'

describe('resolveLink', () => {
  it('resolves a relative path from the current file’s folder (FR-FL-001)', () => {
    expect(resolveLink('../decisions/ADR-0001-client-side-web-app.md', FROM)).toEqual({
      kind: 'workspace',
      path: 'docs/03-design/decisions/ADR-0001-client-side-web-app.md',
      fragment: null,
    })
    expect(resolveLink('./notes.md', FROM)).toMatchObject({
      path: 'docs/03-design/architecture/notes.md',
    })
    expect(resolveLink('notes.md', 'CLAUDE.md')).toMatchObject({ path: 'notes.md' })
  })

  it('resolves a path starting with / from the workspace root (FR-FL-001)', () => {
    expect(resolveLink('/docs/glossary.md', FROM)).toMatchObject({ path: 'docs/glossary.md' })
  })

  it('decodes URL-encoded characters (FR-FL-002)', () => {
    expect(resolveLink('my%20notes.md#caf%C3%A9-menu', 'a/b.md')).toEqual({
      kind: 'workspace',
      path: 'a/my notes.md',
      fragment: 'café-menu',
    })
    // Not valid encoding: kept as written.
    expect(resolveLink('100%.md', 'b.md')).toMatchObject({ path: '100%.md' })
  })

  it('keeps the heading fragment and drops a query (DR-FL-02.1)', () => {
    expect(resolveLink('../glossary.md?plain=1#terms', 'docs/a/x.md')).toEqual({
      kind: 'workspace',
      path: 'docs/glossary.md',
      fragment: 'terms',
    })
  })

  it('a link with only a fragment is a heading in the current file (DR-FL-02.1)', () => {
    expect(resolveLink('#open-questions', FROM)).toEqual({
      kind: 'heading',
      fragment: 'open-questions',
    })
    expect(resolveLink('', FROM)).toEqual({ kind: 'none' })
  })

  it('web and mail links open in the browser (DR-FL-03.1)', () => {
    expect(resolveLink('https://github.com', FROM)).toEqual({
      kind: 'external',
      url: 'https://github.com',
    })
    expect(resolveLink('mailto:me@example.com', FROM)).toMatchObject({ kind: 'external' })
  })

  it('anything outside the workspace can’t be opened (DR-FL-03.3)', () => {
    expect(resolveLink('../../../../outside.md', FROM)).toEqual({ kind: 'outside' })
    expect(resolveLink('../x.md', 'CLAUDE.md')).toEqual({ kind: 'outside' })
    // `@~/.claude/my-instructions.md` in CLAUDE.md, without its `@` (DR-FL-01.3).
    expect(resolveLink('~/.claude/my-instructions.md', 'CLAUDE.md')).toEqual({ kind: 'outside' })
    expect(resolveLink('file:///C:/notes.md', FROM)).toEqual({ kind: 'outside' })
    expect(resolveLink('C:\\notes.md', FROM)).toEqual({ kind: 'outside' })
    expect(resolveLink('//server/share.md', FROM)).toEqual({ kind: 'outside' })
  })

  it('a link to a folder keeps the folder’s path', () => {
    expect(resolveLink('../decisions/', FROM)).toMatchObject({ path: 'docs/03-design/decisions' })
    expect(resolveLink('/', FROM)).toMatchObject({ path: '' })
  })
})

const file = (path: string): TreeNode => ({
  kind: 'file',
  name: path.slice(path.lastIndexOf('/') + 1),
  path,
  handle: null as never,
})

describe('readmeOf (FR-FL-003)', () => {
  it('finds the folder’s README in any case', () => {
    const readme = file('docs/Readme.md')
    expect(readmeOf([file('docs/a.md'), readme])).toBe(readme)
    expect(readmeOf([file('docs/a.md')])).toBeNull()
  })
})

describe('linkSuggestions (DR-FL-01.6)', () => {
  it('gives every other Markdown file relative to the current one, spaces encoded', () => {
    const tree: TreeNode[] = [
      {
        kind: 'folder',
        name: 'docs',
        path: 'docs',
        handle: null as never,
        scanned: true,
        children: [
          {
            kind: 'folder',
            name: 'decisions',
            path: 'docs/decisions',
            handle: null as never,
            scanned: true,
            children: [file('docs/decisions/ADR-0001.md')],
          },
          file('docs/guide.md'),
          file('docs/my notes.md'),
        ],
      },
      file('CLAUDE.md'),
    ]
    expect(linkSuggestions(tree, 'docs/guide.md')).toEqual([
      '../CLAUDE.md',
      'decisions/ADR-0001.md',
      'my%20notes.md',
    ])
    expect(linkSuggestions(tree, 'docs/decisions/ADR-0001.md')).toEqual([
      '../../CLAUDE.md',
      '../guide.md',
      '../my%20notes.md',
    ])
    expect(linkSuggestions(tree, 'CLAUDE.md')).toEqual([
      'docs/decisions/ADR-0001.md',
      'docs/guide.md',
      'docs/my%20notes.md',
    ])
  })
})

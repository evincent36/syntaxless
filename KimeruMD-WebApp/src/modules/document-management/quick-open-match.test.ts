import { describe, expect, it } from 'vitest'
import { emptyQueryPaths, matchPath, normaliseQuery, searchPaths } from './quick-open-match'

const highlighted = (path: string, positions: number[]) =>
  positions.map((index) => path[index]).join('')

describe('matchPath (KIMP-034 FR-QO-001)', () => {
  it('matches the characters in order anywhere in the path', () => {
    const path = 'docs/03-design/architecture/tech-stack.md'
    const match = matchPath(path, 'techst')
    expect(match).not.toBeNull()
    expect(highlighted(path, match!.positions)).toBe('techst')
  })

  it('prefers matching word starts and runs in the file name to scattered letters', () => {
    const path = 'docs/03-design/architecture/tech-stack.md'
    const match = matchPath(path, 'techst')!
    // `tech` then `st` of tech-stack.md, not letters from "architecture".
    expect(match.positions).toEqual([28, 29, 30, 31, 33, 34])
  })

  it('returns null when a character is missing or out of order', () => {
    expect(matchPath('docs/glossary.md', 'xyz')).toBeNull()
    expect(matchPath('docs/glossary.md', 'yg')).toBeNull()
  })

  it('is case-insensitive and ignores spaces in the query', () => {
    const match = matchPath('CLAUDE.md', normaliseQuery('cl md'))
    expect(match).not.toBeNull()
    expect(match!.positions).toEqual([0, 1, 7, 8])
  })

  it('reads a backslash in the query as a folder separator', () => {
    expect(matchPath('.claude/rules/frontend.md', normaliseQuery('rules\\front'))).not.toBeNull()
  })

  it('matches folder names in the path', () => {
    expect(matchPath('.claude/rules/frontend.md', normaliseQuery('rulesfront'))).not.toBeNull()
  })
})

describe('searchPaths', () => {
  const paths = [
    'docs/02-requirements/KIMP-034-quick-open.md',
    'docs/03-design/architecture/tech-stack.md',
    'docs/glossary.md',
    'CLAUDE.md',
    'docs/04-development/workflow.md',
  ]

  it('lists only matching files, the best match first', () => {
    const results = searchPaths(paths, 'techst').map((match) => match.path)
    expect(results[0]).toBe('docs/03-design/architecture/tech-stack.md')
    expect(results).not.toContain('docs/glossary.md')
  })

  it('ranks a match in the file name above one spread across folders', () => {
    const results = searchPaths(['docs/glossary/readme.md', 'docs/glossary.md'], 'glossary')
    expect(results[0].path).toBe('docs/glossary.md')
  })

  it('ranks the shorter path first when the scores tie', () => {
    const results = searchPaths(['a/b/readme.md', 'readme.md'], 'readme')
    expect(results.map((match) => match.path)).toEqual(['readme.md', 'a/b/readme.md'])
  })

  it('finds a file by part of its name', () => {
    expect(searchPaths(paths, 'quick').map((match) => match.path)).toEqual([
      'docs/02-requirements/KIMP-034-quick-open.md',
    ])
  })

  it('searches 2,000 files well within 100 ms (DR-QO-01.3)', () => {
    const many: string[] = []
    for (let i = 0; i < 2000; i++) {
      many.push(`docs/section-${i % 40}/sub-folder-${i % 7}/requirement-${i}-some-longer-name.md`)
    }
    for (const query of ['r', 'req12', 'sectsubreq', 'docssection3subfolder2requirement1999']) {
      const start = performance.now()
      searchPaths(many, query)
      expect(performance.now() - start).toBeLessThan(100)
    }
  })
})

describe('emptyQueryPaths (FR-QO-002)', () => {
  const paths = ['b.md', 'docs/a.md', 'A.md', 'c.md']

  it('lists recent files first, most recent first, without the current file', () => {
    expect(emptyQueryPaths(paths, ['c.md', 'docs/a.md', 'b.md'], 'c.md')).toEqual([
      'docs/a.md',
      'b.md',
      'A.md',
    ])
  })

  it('then the other files sorted by path, case-insensitive', () => {
    expect(emptyQueryPaths(paths, [], null)).toEqual(['A.md', 'b.md', 'c.md', 'docs/a.md'])
  })

  it('leaves out recent files that no longer exist', () => {
    expect(emptyQueryPaths(['a.md'], ['gone.md', 'a.md'], null)).toEqual(['a.md'])
  })
})

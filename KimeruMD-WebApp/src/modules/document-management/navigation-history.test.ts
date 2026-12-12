import { describe, expect, it } from 'vitest'
import { NavigationHistory } from './navigation-history'

// The back and forward history's entries (KIMP-035). Its use through the browser's history is
// tested in follow-links-and-history.test.tsx and the Playwright tests.

const paths = (history: NavigationHistory) => history.entries.map((entry) => entry.path)

describe('NavigationHistory', () => {
  it('adds an entry for each file, not for the same file again (DR-NV-01.1)', () => {
    const history = new NavigationHistory()
    expect(history.canGoBack).toBe(false)
    expect(history.visit('a.md')).toBe(true)
    expect(history.visit('a.md')).toBe(false)
    history.visit('b.md')
    expect(paths(history)).toEqual(['a.md', 'b.md'])
    expect(history.index).toBe(1)
    expect(history.canGoBack).toBe(true)
    expect(history.canGoForward).toBe(false)
  })

  it('a file opened after going back drops the entries ahead, as a browser does', () => {
    const history = new NavigationHistory()
    for (const path of ['a.md', 'b.md', 'c.md']) history.visit(path)
    history.index = 0
    expect(history.canGoForward).toBe(true)
    history.visit('d.md')
    expect(paths(history)).toEqual(['a.md', 'd.md'])
    expect(history.canGoForward).toBe(false)
  })

  it('a renamed file or folder updates its entries (FR-NV-003)', () => {
    const history = new NavigationHistory()
    for (const path of ['docs/a.md', 'docs-old.md', 'docs/sub/b.md', 'c.md']) history.visit(path)
    history.rename('docs', 'guides')
    expect(paths(history)).toEqual(['guides/a.md', 'docs-old.md', 'guides/sub/b.md', 'c.md'])
    history.rename('c.md', 'd.md')
    expect(history.current?.path).toBe('d.md')
  })
})

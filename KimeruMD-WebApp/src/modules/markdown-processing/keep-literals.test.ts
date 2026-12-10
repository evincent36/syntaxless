import { describe, expect, it } from 'vitest'
import { AT_PATH_PATTERN, keepLiterals } from './keep-literals'

const matches = (text: string) => [...text.matchAll(AT_PATH_PATTERN)].map(([token]) => token)

describe('@path imports (KIMP-027 DR-FM-02.1)', () => {
  it('finds Claude Code imports', () => {
    expect(matches('@docs/04-development/workflow.md')).toEqual([
      '@docs/04-development/workflow.md',
    ])
    expect(matches('See @~/.claude/my-instructions.md, and @README.md.')).toEqual([
      '@~/.claude/my-instructions.md',
      '@README.md',
    ])
    expect(matches('@.claude/rules/a_b.md')).toEqual(['@.claude/rules/a_b.md'])
  })

  it('ignores emails and mentions', () => {
    expect(matches('me@example.com, @someone and @ alone')).toEqual([])
  })
})

describe('keepLiterals', () => {
  // String.raw keeps the backslashes the serialiser writes.
  it('undoes escaping inside @path imports only', () => {
    expect(keepLiterals(String.raw`\*a @\~/x\_y.md \*b`, '*a @~/x_y.md *b', false)).toBe(
      String.raw`\*a @~/x_y.md \*b`,
    )
  })

  it('handles the same import twice', () => {
    expect(keepLiterals(String.raw`@\~/a.md and @\~/a.md`, '@~/a.md and @~/a.md', false)).toBe(
      '@~/a.md and @~/a.md',
    )
  })

  it('keeps wiki links', () => {
    expect(keepLiterals(String.raw`see \[\[wiki link]]`, 'see [[wiki link]]', false)).toBe(
      'see [[wiki link]]',
    )
  })

  it('keeps an alert marker only at the start of a blockquote', () => {
    expect(keepLiterals(String.raw`\[!NOTE]`, '[!NOTE]', true)).toBe('[!NOTE]')
    expect(keepLiterals(String.raw`\[!NOTE]`, '[!NOTE]', false)).toBe(String.raw`\[!NOTE]`)
    expect(keepLiterals(String.raw`a \[!NOTE]`, 'a [!NOTE]', true)).toBe(String.raw`a \[!NOTE]`)
  })
})

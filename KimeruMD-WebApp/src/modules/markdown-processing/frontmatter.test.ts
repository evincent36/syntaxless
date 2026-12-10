import { describe, expect, it } from 'vitest'
import { joinFrontmatter, splitFrontmatter, withFrontmatterYaml, yamlError } from './frontmatter'

const yaml = 'paths:\n  - "src/**" # comment\nname: \'quoted\''

describe('frontmatter (KIMP-027)', () => {
  it('reads a --- block on the first line as frontmatter, not a rule (DR-FM-01.1)', () => {
    const text = `---\n${yaml}\n---\n\n# Title\n`
    const { frontmatter, body } = splitFrontmatter(text)
    expect(frontmatter?.yaml).toBe(yaml)
    expect(body).toBe('\n# Title\n')
  })

  it.each([
    ['LF', `---\n${yaml}\n---\n\nBody\n`],
    ['CRLF', `---\r\n${yaml.replace(/\n/g, '\r\n')}\r\n---\r\n\r\nBody\r\n`],
    ['BOM', `\uFEFF---\n${yaml}\n---\nBody`],
    ['trailing spaces on the fences', `---  \n${yaml}\n--- \nBody`],
    ['closed with ...', `---\n${yaml}\n...\nBody`],
    ['empty', '---\n---\nBody'],
    ['frontmatter only, no final newline', `---\n${yaml}\n---`],
  ])('joins back byte for byte when not edited: %s (FR-FM-001)', (_, text) => {
    const { frontmatter, body } = splitFrontmatter(text)
    expect(frontmatter).not.toBeNull()
    expect(joinFrontmatter(frontmatter, body)).toBe(text)
    expect(joinFrontmatter(withFrontmatterYaml(frontmatter!, frontmatter!.yaml), body)).toBe(text)
  })

  it.each([
    ['a rule that is not on the first line', '\n---\na: 1\n---\n'],
    ['no closing fence', '---\na: 1\n'],
    ['a closing fence inside a line', '---\na: 1 ---\n'],
    ['a thematic break followed by text', '--- \nText'],
  ])('leaves text without frontmatter alone: %s', (_, text) => {
    expect(splitFrontmatter(text)).toEqual({ frontmatter: null, body: text })
  })

  it('writes edited YAML with the file line endings and keeps the fences (FR-FM-001)', () => {
    const text = '\uFEFF---\r\na: 1\r\n--- \r\nBody\r\n'
    const { frontmatter, body } = splitFrontmatter(text)
    const edited = withFrontmatterYaml(frontmatter!, 'a: 2\nb: 3')
    expect(joinFrontmatter(edited, body)).toBe('\uFEFF---\r\na: 2\r\nb: 3\r\n--- \r\nBody\r\n')
    expect(edited.yaml).toBe('a: 2\nb: 3')
  })

  it('saves invalid YAML as typed and reports it (FR-FM-002)', () => {
    const { frontmatter, body } = splitFrontmatter('---\na: 1\n---\n')
    const invalid = 'a: [1, 2\nb: : c'
    expect(yamlError(invalid)).not.toBeNull()
    expect(joinFrontmatter(withFrontmatterYaml(frontmatter!, invalid), body)).toBe(
      `---\n${invalid}\n---\n`,
    )
    expect(yamlError(yaml)).toBeNull()
  })
})

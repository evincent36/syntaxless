import { parseDocument } from 'yaml'

// YAML frontmatter (KIMP-027). Milkdown has no frontmatter support and would read the block as a
// horizontal rule, a paragraph and a list, so it is split off before the body reaches the editor
// and joined back on save. Its bytes are kept exactly until the user edits the YAML.

export interface Frontmatter {
  /** The exact original text: an optional BOM, the opening `---` line, the YAML and the closing line. */
  readonly source: string
  /** The YAML between the fences as shown for editing: LF line endings, no final newline. */
  readonly yaml: string
  /** The line ending the file uses, for writing edited YAML back. */
  readonly eol: '\n' | '\r\n'
}

export interface SplitDocument {
  frontmatter: Frontmatter | null
  /** Everything after the frontmatter, or the whole text when there is none. */
  body: string
}

// The opening `---` on the first line (after an optional BOM), then any lines, then a closing
// `---` or `...` line. Without a closing line there is no frontmatter.
const FRONTMATTER = /^(\uFEFF?---[ \t]*(\r?\n))([\s\S]*?)((?:---|\.\.\.)[ \t]*(?:\r?\n|$))/

export function splitFrontmatter(text: string): SplitDocument {
  const match = FRONTMATTER.exec(text)
  if (!match) return { frontmatter: null, body: text }

  const [source, , eol, inner] = match
  // The closing fence must start a line: the inner text is empty or ends with a line ending.
  if (inner !== '' && !/\n$/.test(inner)) return { frontmatter: null, body: text }

  return {
    frontmatter: {
      source,
      yaml: inner.replace(/\r\n/g, '\n').replace(/\n$/, ''),
      eol: eol as Frontmatter['eol'],
    },
    body: text.slice(source.length),
  }
}

export function joinFrontmatter(frontmatter: Frontmatter | null, body: string): string {
  return (frontmatter?.source ?? '') + body
}

/** Returns the frontmatter with its YAML replaced by `yaml`, as typed. Unchanged YAML keeps the original bytes. */
export function withFrontmatterYaml(frontmatter: Frontmatter, yaml: string): Frontmatter {
  if (yaml === frontmatter.yaml) return frontmatter

  const { source, eol } = frontmatter
  const match = FRONTMATTER.exec(source)!
  const [, open, , , close] = match
  const lines = yaml.replace(/\r\n/g, '\n')
  const inner = lines === '' ? '' : lines.replace(/\n/g, eol) + eol
  return { source: open + inner + close, yaml: lines, eol }
}

/** The first YAML error in `yaml`, or null when it parses. Only used to warn: the text is saved as typed. */
export function yamlError(yaml: string): string | null {
  const [error] = parseDocument(yaml).errors
  return error ? error.message : null
}

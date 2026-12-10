// Syntax that the serialiser would escape, changing what it means to Claude Code or GitHub
// (KIMP-027 DR-FM-02.1, KIMP-028 DR-MD-04.2). Milkdown keeps it when a block is not edited
// (preserveSource), but an edited block is written again and its text escaped: `@~/a.md`
// becomes `@\~/a.md`, `> [!NOTE]` becomes `> \[!NOTE]` and `[[wiki]]` becomes `\[\[wiki]]`.
// These tokens are written back as typed.

/**
 * A Claude Code `@path` import: `@` at the start of a line or after whitespace, then a path with
 * a `/` or a `.` in it, not ending in punctuation. Matches `@docs/a.md`, `@~/.claude/x.md` and
 * `@README.md`; not `me@example.com` or `@name`.
 */
export const AT_PATH_PATTERN = /(?<=^|\s)@(?=[\w.~-]*[/.])[\w.~/-]*[\w~/-]/gu

/** A wiki link, kept as unsupported content (KIMP-022 HLR-CM-03, KIMP-023 DR-UC-01.2). */
const WIKI_LINK = /\[\[[^\]\n]+\]\]/g

/** A GitHub alert marker at the start of a blockquote's text. */
const ALERT_MARKER = /^\[!(?:NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/i

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Finds `token` in `output`, where the serialiser may have put a backslash before any character. */
function escapedForm(token: string, flags: string) {
  return new RegExp(
    token
      .split('')
      .map((char) => `\\\\?${escapeRegExp(char)}`)
      .join(''),
    flags,
  )
}

function restore(output: string, tokens: string[]): string {
  let result = output
  let from = 0
  for (const token of tokens) {
    const pattern = escapedForm(token, 'g')
    pattern.lastIndex = from
    const match = pattern.exec(result)
    if (!match) continue
    result = result.slice(0, match.index) + token + result.slice(match.index + match[0].length)
    from = match.index + token.length
  }
  return result
}

/**
 * Takes the serialiser's output for a text node and its raw text, and undoes the escaping inside
 * `@path` imports and wiki links, and inside an alert marker when the text is in a blockquote.
 */
export function keepLiterals(output: string, text: string, inBlockquote: boolean): string {
  const tokens = [...text.matchAll(AT_PATH_PATTERN), ...text.matchAll(WIKI_LINK)]
    .sort((a, b) => a.index - b.index)
    .map(([token]) => token)
  let result = tokens.length > 0 ? restore(output, tokens) : output

  const alert = inBlockquote ? ALERT_MARKER.exec(text) : null
  if (alert) {
    const match = escapedForm(alert[0], 'y').exec(result)
    if (match) result = alert[0] + result.slice(match[0].length)
  }
  return result
}

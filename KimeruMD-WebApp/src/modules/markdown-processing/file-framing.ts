// The file's framing, kept when every block was edited (KIMP-028 DR-MD-02.1).
//
// preserveSource writes the file's line endings, its BOM and the blank lines before the first block
// and after the last one from the original text. But when no block is left unedited, Milkdown
// 7.25's preserveSource has nothing to reuse and returns null, and the whole document is
// serialised fresh: LF line endings, no BOM, no leading blank lines and always a final newline.
// That's easy to reach in a short file, or with Replace all (KIMP-032). This puts the framing back.
// When preserveSource did run the framing is already the original's, so this changes nothing.

/** A BOM and blank lines at the start, as preserveSource reads them. */
const LEADING = /^\uFEFF?(?:[ \t]*(?:\r\n|\n|\r))*/

const trailingBlank = (text: string) => text.slice(text.trimEnd().length)

/** `markdown` (the editor's output for `source`) with `source`'s line endings, BOM and blank ends. */
export function keepFileFraming(source: string, markdown: string): string {
  // A new or blank file has no framing to keep, and an emptied document is written as it is.
  if (!source.trim() || !markdown.trim()) return markdown
  let text = markdown
  if (source.includes('\r\n') && !text.includes('\r\n')) text = text.replace(/\n/g, '\r\n')
  const lead = LEADING.exec(source)![0]
  text = lead + text.slice(LEADING.exec(text)![0].length)
  return text.trimEnd() + trailingBlank(source)
}

// Converting a file's bytes to text and back (KIMP-019 DR-PR-02, KIMP-028 DR-MD-02.1).
// A UTF-8 byte order mark stays in the text as U+FEFF, so it is written back unchanged.

export interface DecodedFile {
  text: string
  /** False when the bytes aren't valid UTF-8: the file opens read-only with a warning and is never saved. */
  isUtf8: boolean
}

export function decodeMarkdownFile(bytes: BufferSource): DecodedFile {
  try {
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
    return { text, isUtf8: true }
  } catch {
    const text = new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes)
    return { text, isUtf8: false }
  }
}

export function encodeMarkdownFile(text: string): Uint8Array {
  return new TextEncoder().encode(text)
}

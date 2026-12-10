import { describe, expect, it } from 'vitest'
import { decodeMarkdownFile, encodeMarkdownFile } from './file-text'

describe('file text (KIMP-019, KIMP-028)', () => {
  it('decodes UTF-8 and keeps a byte order mark in the text (DR-PR-01.3, DR-MD-02.1)', () => {
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode('# Café\r\n')])
    const { text, isUtf8 } = decodeMarkdownFile(bytes)
    expect(isUtf8).toBe(true)
    expect(text).toBe('\uFEFF# Café\r\n')
    expect(Array.from(encodeMarkdownFile(text))).toEqual(Array.from(bytes))
  })

  it('flags text that is not valid UTF-8, so it opens read-only (DR-PR-02.2)', () => {
    // "Café" in Windows-1252.
    const { text, isUtf8 } = decodeMarkdownFile(new Uint8Array([0x43, 0x61, 0x66, 0xe9]))
    expect(isUtf8).toBe(false)
    expect(text).toBe('Caf�')
  })
})

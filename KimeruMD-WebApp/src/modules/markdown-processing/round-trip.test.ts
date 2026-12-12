import { describe, expect, it } from 'vitest'
import { editorViewCtx } from '@milkdown/kit/core'
import { splitFrontmatter } from './frontmatter'
import {
  blockEnds,
  blockLines,
  changedLines,
  fixtures,
  modelOf,
  openDocument,
  type,
  variants,
  withDocument,
} from './test-helpers'

// The foundation round-trip proof (KIMP-018, 019, 021, 027, 028; also KIMP-020, 022, 023) on
// real repository files and on a fixture with every element.

const fixtureNames = Object.keys(fixtures)

describe('opening and saving without edits', () => {
  // KIMP-019 FR-PR-001, KIMP-028 FR-MD-001 / DR-MD-02.1 / DR-MD-03.1, KIMP-027 FR-FM-001 /
  // DR-FM-03.2, KIMP-023 FR-UC-001: nothing is lost or changed, line endings, the final newline
  // and the BOM included.
  for (const name of fixtureNames) {
    for (const [variant, apply] of Object.entries(variants)) {
      it(`gives back identical bytes: ${name}, ${variant}`, async () => {
        const text = apply(fixtures[name])
        await withDocument(text, ({ save }) => expect(save()).toBe(text))
      })
    }
  }
})

describe('generating Markdown in the serialiser’s normal form', () => {
  for (const name of fixtureNames) {
    const body = splitFrontmatter(fixtures[name]).body

    // KIMP-018 FR-GN-001, KIMP-021 FR-PS-001: parse → generate → parse gives the same document.
    it(`parses back to the same document: ${name}`, async () => {
      await withDocument(
        body,
        ({ crepe, doc, parse }) => {
          expect(modelOf(parse(crepe.getMarkdown()))).toEqual(modelOf(doc()))
        },
        { preserveSource: false },
      )
    })

    // KIMP-028 FR-MD-002: once generated, generating again gives exactly the same text.
    it(`is stable: ${name}`, async () => {
      const once = await withDocument(body, ({ crepe }) => crepe.getMarkdown(), {
        preserveSource: false,
      })
      await withDocument(once, ({ save }) => expect(save()).toBe(once), { preserveSource: false })
      await withDocument(once, ({ save }) => expect(save()).toBe(once))
    })
  }
})

describe('editing one block', () => {
  // KIMP-021 FR-PS-002 / DR-PS-01.2, KIMP-028 FR-MD-003 / DR-MD-03.2, KIMP-023 FR-UC-001: an edit
  // to any block changes only that block, in the document and in the file's lines.
  const cases = [
    ...fixtureNames.map((name) => [name, fixtures[name]] as const),
    ['elements.md, CRLF', variants.CRLF(fixtures['elements.md'])] as const,
    [
      'elements.md, no final newline',
      variants['no final newline'](fixtures['elements.md']),
    ] as const,
  ]

  for (const [name, text] of cases) {
    it(`changes only the edited block: ${name}`, async () => {
      const { frontmatter, body } = splitFrontmatter(text)
      const probe = await openDocument(text)
      const ends = blockEnds(probe.doc())
      const lines = blockLines(probe, body)
      const original = probe.doc()
      await probe.close()

      let edited = 0
      for (const [index, end] of ends.entries()) {
        if (end === null) continue
        await withDocument(text, (opened) => {
          const { crepe, doc, parse, save } = opened
          type(opened, end, '!')
          const after = doc()
          const saved = save()

          // The edit is there, and the generated Markdown parses back to the edited document.
          expect(after.child(index).textContent).toBe(original.child(index).textContent + '!')
          expect(modelOf(parse(crepe.getMarkdown()))).toEqual(modelOf(after))

          // Every other block is unchanged in the document.
          after.forEach((node, _, i) => {
            if (i !== index) expect(node.toJSON()).toEqual(original.child(i).toJSON())
          })

          // The file is unchanged outside the edited block's lines, frontmatter included.
          expect(saved.startsWith(frontmatter?.source ?? '')).toBe(true)
          const changed = changedLines(body, crepe.getMarkdown())
          expect(changed).not.toBeNull()
          const [from, to] = changed!
          // Reference definitions may go too, once the edited link that used them is inline.
          const touched = lines.filter(({ start, end }) => start <= to && from <= end)
          const blocks = touched.filter(({ type }) => type !== 'definition')
          expect(blocks.length, `lines ${from}-${to} after editing block ${index}`).toBe(1)
          expect(from >= touched[0].start && to <= touched.at(-1)!.end).toBe(true)
        })
        edited++
      }
      expect(edited).toBeGreaterThan(0)
    }, 120_000)
  }
})

/** Opens `text`, types `!` at the end of block `index` and returns the saved text. */
async function editAndSave(text: string, index: number) {
  return withDocument(text, (opened) => {
    type(opened, blockEnds(opened.doc())[index]!, '!')
    return opened.save()
  })
}

describe('content that an edit must not change', () => {
  // KIMP-027 DR-FM-02.1: @path imports are written exactly as typed, not escaped or linked.
  it('keeps @path imports unescaped in an edited paragraph', async () => {
    const text = 'See @~/.claude/my-instructions.md and @docs/my_file.md here\n'
    expect(await editAndSave(text, 0)).toBe(
      'See @~/.claude/my-instructions.md and @docs/my_file.md here!\n',
    )
    await withDocument('@docs/04-development/workflow.md\n', ({ doc }) => {
      const marks = doc().firstChild!.firstChild!.marks
      expect(marks).toEqual([])
    })
  })

  // KIMP-022 HLR-CM-03, KIMP-023 DR-UC-01.2: unsupported inline content stays as written.
  it('keeps unsupported inline content in an edited paragraph', async () => {
    const text = 'A [^1] ref, $x^2$ math, <kbd>K</kbd> HTML, [[wiki]] and :smile: here\n\n[^1]: n\n'
    expect(await editAndSave(text, 0)).toBe(text.replace('here', 'here!'))
  })

  it('keeps a GitHub alert marker in an edited alert', async () => {
    expect(await editAndSave('> [!WARNING]\n> Careful\n\nNext\n', 0)).toBe(
      '> [!WARNING]\n> Careful!\n\nNext\n',
    )
  })

  // KIMP-023 DR-UC-01.1, KIMP-027 DR-FM-03.1: HTML blocks, comments and XML-style tags are kept,
  // with their blank lines, when a nearby block is edited.
  it('keeps HTML blocks, comments and XML-style tags next to an edited block', async () => {
    const text =
      '<!-- note -->\n\n<example>\nuser: do *this*\n</example>\n\nEdit me\n\n<details>\n<summary>S</summary>\n\nBody\n\n</details>\n'
    const saved = await editAndSave(text, 2)
    expect(saved).toBe(text.replace('Edit me', 'Edit me!'))
  })

  // KIMP-023 DR-UC-02.2: the raw text of an HTML block, edited in place, is saved as typed and
  // changes only that block's lines.
  it('saves an edited HTML block as typed, changing only its lines', async () => {
    const text = fixtures['elements.md']
    const { body } = splitFrontmatter(text)
    const htmlBlocks = await withDocument(text, ({ doc }) => {
      const found: number[] = []
      doc().forEach((node, _, index) => {
        if (node.childCount === 1 && node.firstChild!.type.name === 'html') found.push(index)
      })
      return found
    })
    expect(htmlBlocks.length).toBeGreaterThanOrEqual(4)

    for (const index of htmlBlocks) {
      await withDocument(text, ({ crepe, doc, save }) => {
        let pos = 0
        for (let i = 0; i < index; i++) pos += doc().child(i).nodeSize
        const html = doc().child(index).firstChild!
        const value = `${html.attrs.value} <!-- *edited* \\_ -->`
        crepe.editor.action((ctx) => {
          const view = ctx.get(editorViewCtx)
          view.dispatch(view.state.tr.setNodeMarkup(pos + 1, undefined, { value }))
        })
        const lines = body.split('\n')
        const changed = changedLines(body, crepe.getMarkdown())!
        const original = html.attrs.value as string
        const start = lines.findIndex((_, i) => lines.slice(i).join('\n').startsWith(original))
        expect(start).toBeGreaterThanOrEqual(0)
        const [from, to] = changed
        expect(from).toBeGreaterThanOrEqual(start + 1)
        expect(to).toBeLessThanOrEqual(start + original.split('\n').length)
        expect(save()).toContain(value)
      })
    }
  })

  // KIMP-018 DR-GN-01.2: escaping only where needed, never inside code.
  it('escapes only where needed, and never inside code', async () => {
    const saved = await editAndSave('Plain `a*b_c` text\n\n```\n*not* escaped\n```\n', 0)
    expect(saved).toBe('Plain `a*b_c` text!\n\n```\n*not* escaped\n```\n')
    expect(await editAndSave('```\n*not* escaped\n```\n', 0)).toBe('```\n*not* escaped!\n```\n')
  })

  // KIMP-021 DR-PS-01.3: hard breaks, code indentation and loose lists survive an edit.
  it('keeps whitespace that matters', async () => {
    const text = 'Line one  \nline two\n\n```\n  indented\n\tand tab\n```\n\n- loose\n\n- list\n'
    const saved = await editAndSave(text, 0)
    expect(saved).toBe(
      'Line one\\\nline two!\n\n```\n  indented\n\tand tab\n```\n\n- loose\n\n- list\n',
    )
    const code = await editAndSave(text, 1)
    expect(code).toContain('```\n  indented\n\tand tab!\n```')
    const list = await editAndSave(text, 2)
    expect(list).toContain('- loose\n\n- list!\n')
  })
})

describe('parsing (KIMP-019)', () => {
  // DR-PR-01.1: the CommonMark and GFM elements (KIMP-022) become editable nodes.
  it('parses every supported element into editable nodes', async () => {
    await withDocument(splitFrontmatter(fixtures['elements.md']).body, ({ doc }) => {
      const nodes = new Set<string>()
      const marks = new Set<string>()
      doc().descendants((node) => {
        nodes.add(node.type.name)
        node.marks.forEach((mark) => marks.add(mark.type.name))
      })
      for (const name of [
        'heading',
        'paragraph',
        'hardbreak',
        'bullet_list',
        'ordered_list',
        'list_item',
        'blockquote',
        'code_block',
        'hr',
        'table',
        'table_cell',
        'image-block',
        'html',
      ]) {
        expect(nodes, name).toContain(name)
      }
      for (const name of ['strong', 'emphasis', 'strike_through', 'inlineCode', 'link']) {
        expect(marks, name).toContain(name)
      }
      let checked = 0
      doc().descendants((node) => {
        if (node.type.name === 'list_item' && node.attrs.checked === true) checked++
      })
      expect(checked).toBeGreaterThan(0)
    })
  })

  // DR-PR-02.1: any text opens; what the parser can't map is kept, not dropped.
  it.each([
    ['unclosed fence', '```\nnever closed'],
    ['stray markup', '**a _b ~~c `d [e](f <g> ![h'],
    ['control characters', 'a\u0000b\u0007c\n'],
    ['only whitespace', '  \n\t\n'],
    ['empty', ''],
  ])('opens and keeps %s', async (_, text) => {
    await withDocument(text, ({ save }) => expect(save()).toBe(text))
  })

  // DR-PR-02.3: a typical repository doc (under 100 KB) parses in under 500 ms.
  it('parses a 100 KB document in under 500 ms', async () => {
    let text = ''
    while (text.length < 100_000) text += Object.values(fixtures).join('\n')
    const body = splitFrontmatter(text.slice(0, 100_000)).body
    await withDocument('', ({ parse }) => {
      parse(body) // warm up
      const start = performance.now()
      parse(body)
      expect(performance.now() - start).toBeLessThan(500)
    })
  })
})

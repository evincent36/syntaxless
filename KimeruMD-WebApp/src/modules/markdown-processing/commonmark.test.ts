import { describe, expect, it } from 'vitest'
import type { Node as ProseNode } from '@milkdown/kit/prose/model'
import { withDocument } from './test-helpers'

// KIMP-022: a curated sample of CommonMark and GFM (FR-CM-001, OQ-02), one case or more per
// element, checking what each becomes in the editor and that it saves unchanged. The real-file
// fixtures and elements.md are covered by round-trip.test.ts.

/** The first top-level block of `markdown`, checking the file saves back unchanged. */
async function firstBlock(markdown: string): Promise<ProseNode> {
  return withDocument(markdown, ({ doc, save }) => {
    expect(save()).toBe(markdown)
    return doc().firstChild!
  })
}

/** Each text run of `node` with its marks, as `text[mark=attr]`. */
function runs(node: ProseNode): string[] {
  const out: string[] = []
  node.descendants((child) => {
    if (child.isText) {
      const marks = child.marks.map(
        (mark) => mark.type.name + (mark.attrs.href ? `=${mark.attrs.href}` : ''),
      )
      out.push(marks.length ? `${child.text}[${marks.join(',')}]` : child.text!)
    } else if (child.isInline) {
      // Milkdown holds a soft break as a hard break marked `isInline`, and writes it back as one.
      out.push(
        child.type.name === 'hardbreak' && child.attrs.isInline
          ? '<soft break>'
          : `<${child.type.name}>`,
      )
    }
  })
  return out
}

describe('CommonMark blocks (KIMP-022 DR-CM-01.1)', () => {
  it.each([
    ['ATX heading', '## Two\n', 'heading', { level: 2 }],
    ['ATX heading with a closing sequence', '### Three ###\n', 'heading', { level: 3 }],
    ['setext heading, level 1', 'One\n===\n', 'heading', { level: 1 }],
    ['setext heading, level 2', 'Two\n---\n', 'heading', { level: 2 }],
    ['paragraph', 'Just text\n', 'paragraph', {}],
    [
      'backtick fence with a language',
      '```ts\nconst a = 1\n```\n',
      'code_block',
      { language: 'ts' },
    ],
    ['tilde fence', '~~~\ncode\n~~~\n', 'code_block', { language: '' }],
    ['indented code', '    code\n', 'code_block', { language: '' }],
    ['blockquote', '> quoted\n', 'blockquote', {}],
    ['thematic break ***', '***\n', 'hr', {}],
    ['thematic break ___', '___\n', 'hr', {}],
    ['bullet list', '- a\n- b\n', 'bullet_list', {}],
    ['ordered list starting at 3', '3) a\n4) b\n', 'ordered_list', { order: 3 }],
  ])('%s', async (_, markdown, typeName, attrs) => {
    const block = await firstBlock(markdown)
    expect(block.type.name).toBe(typeName)
    expect(block.attrs).toMatchObject(attrs)
  })

  it('an HTML block is kept as its text (unsupported, KIMP-023)', async () => {
    const block = await firstBlock('<div align="center">\nHi\n</div>\n')
    expect(runs(block)).toEqual(['<html>'])
    expect(block.firstChild!.attrs.value).toBe('<div align="center">\nHi\n</div>')
  })
})

describe('CommonMark inlines (KIMP-022 DR-CM-01.1)', () => {
  it.each([
    ['emphasis', '*a* and _b_\n', ['a[emphasis]', ' and ', 'b[emphasis]']],
    ['strong', '**a** and __b__\n', ['a[strong]', ' and ', 'b[strong]']],
    ['code span', 'a `b*c` d\n', ['a ', 'b*c[inlineCode]', ' d']],
    ['code span with backticks inside', '`` a`b ``\n', ['a`b[inlineCode]']],
    ['hard break with spaces', 'a  \nb\n', ['a', '<hardbreak>', 'b']],
    ['hard break with a backslash', 'a\\\nb\n', ['a', '<hardbreak>', 'b']],
    ['soft break', 'a\nb\n', ['a', '<soft break>', 'b']],
    ['inline link', '[t](https://e.com "T")\n', ['t[link=https://e.com]']],
    ['reference link', '[t][r]\n\n[r]: https://e.com\n', ['t[link=https://e.com]']],
    ['autolink', '<https://e.com>\n', ['https://e.com[link=https://e.com]']],
    ['email autolink', '<me@e.com>\n', ['me@e.com[link=mailto:me@e.com]']],
    ['entities', '&copy; &amp; &#35;\n', ['© & #']],
    ['backslash escapes', '\\* \\_ \\# \\[\n', ['* _ # [']],
    ['inline HTML', 'a <kbd>K</kbd>\n', ['a ', '<html>', 'K', '<html>']],
  ])('%s', async (_, markdown, expected) => {
    expect(runs(await firstBlock(markdown))).toEqual(expected)
  })

  it('image', async () => {
    const block = await firstBlock('![Alt](./a%20b.png "T")\n')
    const image = block.type.name === 'image-block' ? block : block.firstChild!
    expect(image.attrs).toMatchObject({ src: './a%20b.png', alt: 'Alt', caption: 'T' })
  })
})

describe('GFM extensions (KIMP-022 DR-CM-02.1)', () => {
  it('table', async () => {
    const block = await firstBlock('| a | b |\n| :- | -: |\n| 1 | 2 |\n')
    expect(block.type.name).toBe('table')
    expect(block.childCount).toBe(2)
    expect(block.firstChild!.firstChild!.attrs.alignment).toBe('left')
  })

  it('task list items', async () => {
    const block = await firstBlock('- [ ] open\n- [x] done\n')
    expect([block.child(0).attrs.checked, block.child(1).attrs.checked]).toEqual([false, true])
  })

  it('strikethrough', async () => {
    expect(runs(await firstBlock('~~gone~~\n'))).toEqual(['gone[strike_through]'])
  })

  it('extended autolinks: bare URLs', async () => {
    expect(runs(await firstBlock('See https://e.com/x and www.e.com\n'))).toEqual([
      'See ',
      'https://e.com/x[link=https://e.com/x]',
      ' and ',
      'www.e.com[link=http://www.e.com]',
    ])
  })
})

describe('unsupported syntax stays as written (KIMP-022 DR-CM-03.1)', () => {
  it.each([
    ['math', 'Costs $x^2$ here\n\n$$\nx^2\n$$\n'],
    ['definition list', 'Term\n: Definition\n'],
    ['GitHub alert', '> [!WARNING]\n> Careful\n'],
    ['emoji shortcode', 'Nice :smile: one\n'],
    ['wiki link', 'See [[Other page]]\n'],
    ['footnote', 'Text[^1]\n\n[^1]: The note.\n'],
    ['Obsidian-style highlight', 'A ==marked== word\n'],
  ])('%s', async (_, markdown) => {
    await withDocument(markdown, ({ save }) => expect(save()).toBe(markdown))
  })
})

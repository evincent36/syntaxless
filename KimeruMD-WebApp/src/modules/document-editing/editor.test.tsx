import { createRef } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Crepe } from '@milkdown/crepe'
import { AT_PATH_CLASS } from './at-path-decorations'
import { editorFeatures, placeholderText } from './create-editor'
import { Editor, type EditorHandle } from './editor'

const file =
  '---\r\npaths:\r\n  - "src/**" # c\r\n---\r\n\r\n# Rules\r\n\r\nSee @docs/workflow.md\r\n'

async function renderEditor(markdown: string, readOnly = false) {
  const ref = createRef<EditorHandle>()
  const view = render(<Editor markdown={markdown} readOnly={readOnly} ref={ref} />)
  await waitFor(() => expect(view.container.querySelector('.ProseMirror')).not.toBeNull())
  return { ref, view }
}

describe('Editor', () => {
  it('shows frontmatter in a Properties block, not as a rule (KIMP-027 DR-FM-01.1, DR-FM-01.2)', async () => {
    const { view } = await renderEditor(file)
    expect(screen.getByLabelText('Frontmatter YAML')).toHaveValue('paths:\n  - "src/**" # c')
    expect(view.container.querySelector('.ProseMirror hr')).toBeNull()
  })

  it('gives back the file unchanged when nothing was edited (KIMP-020, KIMP-028)', async () => {
    const { ref } = await renderEditor(file)
    expect(ref.current!.getMarkdown()).toBe(file)
  })

  it('writes edited frontmatter with the file line endings (KIMP-027 FR-FM-001)', async () => {
    const { ref } = await renderEditor(file)
    fireEvent.change(screen.getByLabelText('Frontmatter YAML'), { target: { value: 'paths: []' } })
    expect(ref.current!.getMarkdown()).toBe(file.replace('paths:\r\n  - "src/**" # c', 'paths: []'))
  })

  it('styles @path imports as references (KIMP-027 DR-FM-02.2)', async () => {
    const { view } = await renderEditor(file)
    const reference = view.container.querySelector(`.${AT_PATH_CLASS}`)
    expect(reference).toHaveTextContent('@docs/workflow.md')
  })

  it('opens read-only (KIMP-019 DR-PR-02.2)', async () => {
    const { view } = await renderEditor(file, true)
    await waitFor(() =>
      expect(view.container.querySelector('.ProseMirror')).toHaveAttribute(
        'contenteditable',
        'false',
      ),
    )
    expect(screen.getByLabelText('Frontmatter YAML')).toHaveAttribute('readonly')
  })
})

const elements = [
  '# Heading',
  '',
  'Some **bold**, *italic*, ~~struck~~ and `code` text with a [link](docs/a.md).',
  '',
  '- one',
  '- two',
  '',
  '1. first',
  '',
  '> quoted',
  '',
  '---',
  '',
  '| a | b |',
  '| - | - |',
  '| 1 | 2 |',
  '',
  '```ts',
  'const x = 1',
  '```',
  '',
].join('\n')

describe('Editor: WYSIWYG editing (KIMP-005)', () => {
  it('sets every Crepe feature as agreed: Latex and AI off, the rest on (DR-WY-03.1)', () => {
    expect(editorFeatures).toEqual({
      [Crepe.Feature.TopBar]: true,
      [Crepe.Feature.Toolbar]: true,
      [Crepe.Feature.BlockEdit]: true,
      [Crepe.Feature.ListItem]: true,
      [Crepe.Feature.Table]: true,
      [Crepe.Feature.LinkTooltip]: true,
      [Crepe.Feature.ImageBlock]: true,
      [Crepe.Feature.CodeMirror]: true,
      [Crepe.Feature.Cursor]: true,
      [Crepe.Feature.Placeholder]: true,
      [Crepe.Feature.Latex]: false,
      [Crepe.Feature.AI]: false,
    })
  })

  it('shows the fixed top bar, without a maths item (DR-WY-03.1)', async () => {
    const { view } = await renderEditor('Text\n')
    await waitFor(() =>
      expect(view.container.querySelector('.milkdown-top-bar .top-bar-inner')).not.toBeNull(),
    )
    // Heading selector, 7 inline and list items, 3 insert items, code block, quote and rule.
    expect(
      view.container.querySelectorAll('.milkdown-top-bar .top-bar-inner .top-bar-item'),
    ).toHaveLength(13)
  })

  it('hides the top bar when read-only (DR-WY-03.1)', async () => {
    const { view } = await renderEditor('Text\n', true)
    await waitFor(() =>
      expect(view.container.querySelector('.milkdown-top-bar')).toHaveStyle({ display: 'none' }),
    )
  })

  it('renders each element formatted, without its Markdown syntax (DR-WY-01.1, FR-WY-001)', async () => {
    const { view } = await renderEditor(elements)
    const pm = view.container.querySelector('.ProseMirror')!
    expect(pm.querySelector('h1')).toHaveTextContent(/^Heading$/)
    expect(pm.querySelector('strong')).toHaveTextContent(/^bold$/)
    expect(pm.querySelector('em')).toHaveTextContent(/^italic$/)
    expect(pm.querySelector('del')).toHaveTextContent(/^struck$/)
    expect(pm.querySelector('p code')).toHaveTextContent(/^code$/)
    expect(pm.querySelector('a')).toHaveAttribute('href', 'docs/a.md')
    expect(pm.querySelectorAll('ul li')).toHaveLength(2)
    expect(pm.querySelector('ol li')).toHaveTextContent('first')
    expect(pm.querySelector('blockquote')).toHaveTextContent(/^quoted$/)
    expect(pm.querySelector('hr')).not.toBeNull()
    expect(pm.querySelector('table')).not.toBeNull()
    // The code block is a CodeMirror view, which jsdom can't lay out: see tests/e2e/editing.spec.ts.
    // No syntax characters of the supported elements in the rendered prose.
    const prose = [...pm.querySelectorAll('h1, p, li, blockquote, td, th')]
      .map((el) => el.textContent)
      .join('\n')
    expect(prose).not.toMatch(/^#|\*\*|~~|`|\]\(|^- |^> /m)
  })

  it('shows unsupported content as its text, never hidden (FR-WY-002)', async () => {
    const unsupported = [
      '<!-- a comment -->',
      '',
      '<div align="center">centred</div>',
      '',
      'Costs $5 and $x^2$ maths stays text.',
      '',
      'Inline <kbd>Ctrl</kbd> HTML.',
      '',
    ].join('\n')
    const { view, ref } = await renderEditor(unsupported)
    const text = view.container.querySelector('.ProseMirror')!.textContent
    expect(text).toContain('<!-- a comment -->')
    expect(text).toContain('<div align="center">centred</div>')
    expect(text).toContain('Costs $5 and $x^2$ maths stays text.')
    expect(text).toContain('<kbd>')
    expect(ref.current!.getMarkdown()).toBe(unsupported)
  })

  it('shows a placeholder in an empty document (DR-WY-03.1 Placeholder)', async () => {
    const { view } = await renderEditor('')
    await waitFor(() =>
      expect(
        view.container.querySelector(`[data-placeholder="${placeholderText}"]`),
      ).not.toBeNull(),
    )
  })

  it('puts the Crepe editor in the themed, readable column (DR-WY-03.2, DR-WY-02.3)', async () => {
    const { view } = await renderEditor('Text\n')
    expect(view.container.querySelector('.kimeru-editor .milkdown .ProseMirror')).not.toBeNull()
  })
})

describe('Editor: undo and redo (KIMP-016)', () => {
  const button = (name: string) => screen.findByRole('button', { name })

  it('shows Undo and Redo first in the top bar, disabled with nothing to undo (DR-UR-01.1, DR-UR-01.4)', async () => {
    const { view } = await renderEditor('Text\n')
    const undo = await button('Undo')
    expect(view.container.querySelector('.milkdown-top-bar')!.firstElementChild).toContainElement(
      undo,
    )
    expect(undo).toBeDisabled()
    expect(await button('Redo')).toBeDisabled()
  })

  it('undoes and redoes from the buttons, enabling each when it applies (DR-UR-01.1, DR-UR-01.4)', async () => {
    const { ref, view } = await renderEditor('# Title\n\nText\n')
    const pm = view.container.querySelector('.ProseMirror')!
    // Enter splits the cursor's block: an edit made through the editor's keymap.
    fireEvent.keyDown(pm, { key: 'Enter', keyCode: 13 })
    const edited = ref.current!.getMarkdown()
    expect(edited).not.toBe('# Title\n\nText\n')
    await waitFor(async () => expect(await button('Undo')).toBeEnabled())
    expect(await button('Redo')).toBeDisabled()

    fireEvent.click(await button('Undo'))
    expect(ref.current!.getMarkdown()).toBe('# Title\n\nText\n')
    await waitFor(async () => expect(await button('Undo')).toBeDisabled())
    expect(await button('Redo')).toBeEnabled()

    fireEvent.click(await button('Redo'))
    expect(ref.current!.getMarkdown()).toBe(edited)
    await waitFor(async () => expect(await button('Redo')).toBeDisabled())
  })

  it('hides Undo and Redo with the top bar when read-only (DR-UR-01.4)', async () => {
    const { view } = await renderEditor('Text\n', true)
    const undo = await screen.findByRole('button', { name: 'Undo', hidden: true })
    await waitFor(() =>
      expect(view.container.querySelector('.milkdown-top-bar')).toHaveStyle({ display: 'none' }),
    )
    expect(view.container.querySelector('.milkdown-top-bar')).toContainElement(undo)
  })

  it('a new document starts with an empty history (DR-UR-02.2, DR-UR-02.3)', async () => {
    const ref = createRef<EditorHandle>()
    const view = render(<Editor markdown={'One\n'} ref={ref} />)
    await waitFor(() => expect(view.container.querySelector('.ProseMirror')).not.toBeNull())
    fireEvent.keyDown(view.container.querySelector('.ProseMirror')!, { key: 'Enter', keyCode: 13 })
    await waitFor(async () => expect(await button('Undo')).toBeEnabled())

    view.rerender(<Editor markdown={'Two\n'} ref={ref} />)
    await waitFor(() =>
      expect(view.container.querySelector('.ProseMirror')).toHaveTextContent('Two'),
    )
    await waitFor(async () => expect(await button('Undo')).toBeDisabled())
    expect(await button('Redo')).toBeDisabled()
  })
})

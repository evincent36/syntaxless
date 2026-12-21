import { createRef } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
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

describe('Editor: content changed signal (KIMP-020 HLR-SY-02)', () => {
  it('reports an edit, and getMarkdown has it (DR-SY-02.1, DR-SY-01.1)', async () => {
    const onChange = vi.fn()
    const ref = createRef<EditorHandle>()
    render(<Editor markdown={'Text\n'} onChange={onChange} ref={ref} />)
    await waitFor(() => expect(ref.current!.commandState()).not.toBeNull())
    ref.current!.runCommand('heading2')
    expect(ref.current!.getMarkdown()).toBe('## Text\n')
    await waitFor(() => expect(onChange).toHaveBeenCalled())
  })

  it('does not report loading or reloading a file as an edit (DR-SY-02.2)', async () => {
    const onChange = vi.fn()
    const ref = createRef<EditorHandle>()
    const view = render(<Editor markdown={file} onChange={onChange} ref={ref} />)
    await waitFor(() => expect(ref.current!.commandState()).not.toBeNull())
    // A reload from disk gives the editor new text, with the view state from before.
    view.rerender(
      <Editor
        markdown={file.replace('Rules', 'New rules')}
        viewState={{ block: 1, focused: false, scrollTop: 0 }}
        onChange={onChange}
        ref={ref}
      />,
    )
    await waitFor(() => expect(view.container.textContent).toContain('New rules'))
    await new Promise((resolve) => setTimeout(resolve, 400)) // past the listener's 200 ms pause
    expect(onChange).not.toHaveBeenCalled()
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
  it('sets every Crepe feature as agreed: TopBar, Latex and AI off, the rest on (DR-WY-03.1)', () => {
    expect(editorFeatures).toEqual({
      [Crepe.Feature.TopBar]: false,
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

  it("doesn't show Crepe's top bar: Kimeru-MarkDown's formatting toolbar replaces it (KIMP-007, ADR-0004)", async () => {
    const { view } = await renderEditor('Text\n')
    expect(view.container.querySelector('.milkdown-top-bar')).toBeNull()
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
    // HTML blocks and comments are raw text you can edit (KIMP-023 DR-UC-02.2).
    expect(screen.getByDisplayValue('<!-- a comment -->')).toBeInTheDocument()
    expect(screen.getByDisplayValue('<div align="center">centred</div>')).toBeInTheDocument()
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

import { createRef } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Editor, type EditorHandle } from './editor'
import { RAW_BLOCK_CLASS, RAW_COMMENT_CLASS, RAW_INLINE_CLASS } from './unsupported-content'

// KIMP-023 HLR-UC-02: unsupported content is shown raw, labelled, and editable as text. That it's
// saved byte for byte (HLR-UC-01) is in markdown-processing's round-trip tests.

async function renderEditor(markdown: string, readOnly = false) {
  const ref = createRef<EditorHandle>()
  const view = render(<Editor markdown={markdown} readOnly={readOnly} ref={ref} />)
  await waitFor(() => expect(ref.current!.commandState()).not.toBeNull())
  const labels = () =>
    [...view.container.querySelectorAll(`.${RAW_BLOCK_CLASS}`)].map(
      (block) => (block as HTMLElement).dataset.rawLabel,
    )
  return { ref, view, labels }
}

/** Types `value` into a raw textarea, as the browser does. */
function typeInto(textarea: HTMLElement, value: string) {
  ;(textarea as HTMLTextAreaElement).value = value
  fireEvent.input(textarea)
}

const DOC = [
  '# Title',
  '',
  '<div align="center">',
  '  <img src="logo.png">',
  '</div>',
  '',
  'A paragraph with <kbd>K</kbd> inline[^1].',
  '',
  '[^1]: The note.',
  '',
  '$$',
  'x^2',
  '$$',
  '',
  'Term',
  ': Definition',
  '',
  'Last.',
  '',
].join('\n')

describe('unsupported blocks are shown raw and labelled (DR-UC-02.1)', () => {
  it('labels HTML, footnote, math and definition list blocks', async () => {
    const { labels } = await renderEditor(DOC)
    expect(labels()).toEqual(['HTML', 'Footnote', 'Math', 'Definition list'])
  })

  it('shows an HTML block as its text in a monospace block', async () => {
    await renderEditor(DOC)
    const raw = screen.getByRole('textbox', { name: 'Raw HTML' })
    expect(raw).toHaveValue('<div align="center">\n  <img src="logo.png">\n</div>')
    expect(raw.closest(`.${RAW_BLOCK_CLASS}`)).not.toBeNull()
  })

  it('keeps inline HTML as raw text inside its paragraph (DR-UC-01.2)', async () => {
    const { view } = await renderEditor(DOC)
    const inline = view.container.querySelectorAll(`p > .${RAW_INLINE_CLASS}`)
    expect([...inline].map((span) => span.textContent)).toEqual(['<kbd>', '</kbd>', '[^1]'])
  })

  it('shows footnotes as their syntax (KIMP-022 OQ-01)', async () => {
    const { view } = await renderEditor(DOC)
    expect(view.container.querySelector('dl')!.textContent).toBe('[^1]:The note.')
  })
})

describe('the raw text of an unsupported block can be edited (DR-UC-02.2)', () => {
  it('saves what is typed into an HTML block as is, and nothing else changes', async () => {
    const { ref } = await renderEditor(DOC)
    typeInto(
      screen.getByRole('textbox', { name: 'Raw HTML' }),
      '<div align="left">\n  <img src="logo.png" *keep*>\n</div>',
    )
    expect(ref.current!.getMarkdown()).toBe(
      DOC.replace('<div align="center">', '<div align="left">').replace(
        '<img src="logo.png">',
        '<img src="logo.png" *keep*>',
      ),
    )
  })

  it('shows the old text again on undo', async () => {
    const { ref } = await renderEditor(DOC)
    const raw = screen.getByRole('textbox', { name: 'Raw HTML' })
    typeInto(raw, '<p>new</p>')
    ref.current!.runCommand('undo')
    await waitFor(() => expect(raw).toHaveValue(DOC.split('\n').slice(2, 5).join('\n')))
    expect(ref.current!.getMarkdown()).toBe(DOC)
  })

  it('is read-only when the file is', async () => {
    await renderEditor(DOC, true)
    expect(screen.getByRole('textbox', { name: 'Raw HTML' })).toHaveAttribute('readonly')
  })
})

describe('HTML comments (DR-UC-02.3)', () => {
  it('shows a one-line comment as a muted, editable line', async () => {
    const { ref, view } = await renderEditor('<!-- note -->\n\nText\n')
    const comment = screen.getByRole('textbox', { name: 'HTML comment' })
    expect(comment).toHaveValue('<!-- note -->')
    expect(comment.closest(`.${RAW_COMMENT_CLASS}`)).not.toBeNull()
    expect(view.container.querySelector(`.${RAW_BLOCK_CLASS}`)).toBeNull()
    typeInto(comment, '<!-- changed -->')
    expect(ref.current!.getMarkdown()).toBe('<!-- changed -->\n\nText\n')
  })

  it('collapses a longer comment to its first line, and expands it', async () => {
    const text = '<!--\nTODO: one\nTODO: two\n-->\n\nText\n'
    const { ref, view } = await renderEditor(text)
    const comment = view.container.querySelector(`.${RAW_COMMENT_CLASS}`)!
    expect(comment).toHaveTextContent('<!-- …')
    expect(screen.queryByRole('textbox', { name: 'HTML comment' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Expand comment' }))
    const textarea = screen.getByRole('textbox', { name: 'HTML comment' })
    expect(textarea).toHaveValue('<!--\nTODO: one\nTODO: two\n-->')
    typeInto(textarea, '<!--\nTODO: one\n-->')
    expect(ref.current!.getMarkdown()).toBe('<!--\nTODO: one\n-->\n\nText\n')

    fireEvent.click(screen.getByRole('button', { name: 'Collapse comment' }))
    expect(screen.queryByRole('textbox', { name: 'HTML comment' })).toBeNull()
  })
})

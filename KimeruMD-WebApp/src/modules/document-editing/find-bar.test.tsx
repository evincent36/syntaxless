import { act, createRef } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Editor, type EditorHandle } from './editor'
import { FIND_CURRENT_CLASS, FIND_MATCH_CLASS } from './find-replace'

// The find bar (KIMP-032) in the Editor, in jsdom. Code block highlights, scrolling and the real
// keyboard are covered by tests/e2e/find-replace.spec.ts.

const file = '---\ntitle: old notes\n---\n\n# The old plan\n\nAn **old** idea, and old.\n'

async function renderEditor(markdown = file, readOnly = false) {
  const ref = createRef<EditorHandle>()
  const view = render(<Editor markdown={markdown} readOnly={readOnly} ref={ref} />)
  await waitFor(() => expect(ref.current!.commandState()).not.toBeNull())
  return { ref, view }
}

const open = (ref: React.RefObject<EditorHandle | null>, replace = false) =>
  act(() => ref.current!.openFind(replace))

const search = (text: string) =>
  fireEvent.change(screen.getByRole('textbox', { name: 'Find' }), { target: { value: text } })

const status = () => screen.getByRole('status')

describe('find bar (KIMP-032)', () => {
  it('opens with the focus in the search field, and counts matches in the frontmatter first (DR-FR-01.1, FR-FR-001, FR-FR-008)', async () => {
    const { ref, view } = await renderEditor()
    open(ref)
    const input = screen.getByRole('textbox', { name: 'Find' })
    expect(input).toHaveFocus()
    search('old')
    // One in the frontmatter, three in the document; the cursor is at the start of the document.
    expect(status()).toHaveTextContent('2 of 4')
    expect(view.container.querySelectorAll(`.${FIND_MATCH_CLASS}`)).toHaveLength(2)
    expect(view.container.querySelector(`.${FIND_CURRENT_CLASS}`)).toHaveTextContent('old')
  })

  it('steps with Enter and Shift+Enter, wrapping round, and selects a frontmatter match in its field (FR-FR-002, FR-FR-008)', async () => {
    const { ref } = await renderEditor()
    open(ref)
    search('old')
    const input = screen.getByRole('textbox', { name: 'Find' })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(status()).toHaveTextContent('3 of 4')
    fireEvent.keyDown(input, { key: 'Enter' })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(status()).toHaveTextContent('1 of 4')
    const yaml = screen.getByLabelText('Frontmatter YAML') as HTMLTextAreaElement
    expect(yaml.value.slice(yaml.selectionStart, yaml.selectionEnd)).toBe('old')
    expect(screen.getByRole('region', { name: 'Properties' })).toHaveAttribute('data-find-current')
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true })
    expect(status()).toHaveTextContent('4 of 4')
    act(() => ref.current!.findNext(false))
    expect(status()).toHaveTextContent('1 of 4')
  })

  it('shows the toggles, No results and an invalid regular expression (FR-FR-001, FR-FR-003)', async () => {
    const { ref } = await renderEditor()
    open(ref)
    search('OLD')
    expect(status()).toHaveTextContent('of 4')
    fireEvent.click(screen.getByRole('button', { name: 'Match case' }))
    expect(screen.getByRole('button', { name: 'Match case' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(status()).toHaveTextContent('No results')
    search('ol(')
    fireEvent.click(screen.getByRole('button', { name: 'Regular expression' }))
    expect(status()).toHaveTextContent('Invalid regular expression')
    search('o.d')
    fireEvent.click(screen.getByRole('button', { name: 'Match case' }))
    expect(status()).toHaveTextContent('of 4')
    fireEvent.click(screen.getByRole('button', { name: 'Whole word' }))
    search('ol')
    expect(status()).toHaveTextContent('No results')
  })

  it('replaces in the document but not the frontmatter, and Escape clears the highlights (FR-FR-004, FR-FR-009, DR-FR-01.3)', async () => {
    const { ref, view } = await renderEditor()
    open(ref, true)
    search('old')
    expect(screen.getByText('1 in Properties not replaced')).toBeInTheDocument()
    fireEvent.change(screen.getByRole('textbox', { name: 'Replace with' }), {
      target: { value: 'new' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Replace' }))
    expect(ref.current!.getMarkdown()).toBe(file.replace('The old plan', 'The new plan'))
    expect(status()).toHaveTextContent('2 of 3')
    fireEvent.click(screen.getByRole('button', { name: 'Replace all' }))
    expect(ref.current!.getMarkdown()).toBe(
      '---\ntitle: old notes\n---\n\n# The new plan\n\nAn **new** idea, and new.\n',
    )
    expect(status()).toHaveTextContent('1 of 1')
    // Only the frontmatter match is left: Replace has nothing to do.
    expect(screen.getByRole('button', { name: 'Replace' })).toBeDisabled()

    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Find' }), { key: 'Escape' })
    expect(screen.queryByRole('search')).toBeNull()
    expect(view.container.querySelector(`.${FIND_MATCH_CLASS}`)).toBeNull()
    expect(view.container.querySelector(`.${FIND_CURRENT_CLASS}`)).toBeNull()
    // The current match was in the frontmatter: the focus goes there.
    expect(screen.getByLabelText('Frontmatter YAML')).toHaveFocus()
  })

  it('Replace from a frontmatter match moves to the first match in the document (FR-FR-009)', async () => {
    const { ref } = await renderEditor()
    open(ref, true)
    search('old')
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Find' }), {
      key: 'Enter',
      shiftKey: true,
    })
    expect(status()).toHaveTextContent('1 of 4')
    fireEvent.click(screen.getByRole('button', { name: 'Replace' }))
    expect(status()).toHaveTextContent('2 of 4')
    expect(ref.current!.getMarkdown()).toBe(file)
  })

  it('disables Replace in a read-only file (FR-FR-010)', async () => {
    const { ref } = await renderEditor(file, true)
    open(ref, true)
    search('old')
    expect(screen.getByRole('button', { name: 'Replace' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Replace all' })).toBeDisabled()
  })

  it('Ctrl+H on an open find bar shows the replace field (DR-FR-02.1)', async () => {
    const { ref } = await renderEditor()
    open(ref)
    expect(screen.queryByRole('textbox', { name: 'Replace with' })).toBeNull()
    open(ref, true)
    expect(screen.getByRole('textbox', { name: 'Replace with' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Find' })).toHaveFocus()
  })
})

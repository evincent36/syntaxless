import { createRef } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AT_PATH_CLASS } from './at-path-decorations'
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

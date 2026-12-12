import { EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The preview Crepe's code blocks show for Mermaid blocks (KIMP-037). jsdom can't lay out SVG, so
// Mermaid is replaced here; drawing real diagrams, the toggle and the theme are checked in the
// browser by tests/e2e/mermaid.spec.ts.

const mermaid = vi.hoisted(() => ({
  initialize: vi.fn(),
  render: vi.fn(),
}))
vi.mock('mermaid', () => ({
  default: { initialize: mermaid.initialize, render: mermaid.render },
}))

type Module = typeof import('./mermaid-diagrams')
let renderMermaidPreview: Module['renderMermaidPreview']
let redrawDelay: number

beforeEach(async () => {
  vi.resetModules()
  mermaid.initialize.mockReset()
  mermaid.render.mockReset()
  let theme = 'default'
  mermaid.initialize.mockImplementation((config: { theme: string }) => (theme = config.theme))
  mermaid.render.mockImplementation(async (_id: string, source: string) => {
    if (source.includes('oops')) throw new Error('Parse error on line 2: <oops>')
    return { svg: `<svg data-theme="${theme}">${source}</svg>` }
  })
  ;({ renderMermaidPreview, redrawDelay } = await import('./mermaid-diagrams'))
})

afterEach(() => {
  vi.useRealTimers()
  document.body.innerHTML = ''
})

/** Calls the preview hook as Crepe does, and waits for the diagram it applies. */
async function preview(language: string, source: string) {
  const apply = vi.fn()
  const result = renderMermaidPreview(language, source, apply)
  await vi.waitFor(() => expect(apply).toHaveBeenCalled())
  return { result, html: apply.mock.calls.at(-1)![0] as string }
}

describe('Mermaid diagrams (KIMP-037)', () => {
  it('draws a mermaid block in the light and the dark theme (DR-MM-01.1, DR-MM-01.2)', async () => {
    const { result, html } = await preview('mermaid', 'graph TD\n  A --> B')
    // Undefined tells Crepe the preview comes later: it shows "Loading" until then.
    expect(result).toBeUndefined()
    const box = document.createElement('div')
    box.innerHTML = html
    expect(box.querySelector('.kimeru-mermaid-light svg')).toHaveAttribute('data-theme', 'default')
    expect(box.querySelector('.kimeru-mermaid-dark svg')).toHaveAttribute('data-theme', 'dark')
    expect(box.querySelector('.kimeru-mermaid-light svg')).toHaveTextContent('A --> B')
    expect(mermaid.initialize).toHaveBeenCalledWith(
      expect.objectContaining({ startOnLoad: false, suppressErrorRendering: true }),
    )
  })

  it('accepts the language in any case', async () => {
    const { html } = await preview('Mermaid', 'graph TD\n  A --> B')
    expect(html).toContain('kimeru-mermaid-light')
  })

  it('a syntax error shows the message and the source, escaped (FR-MM-001)', async () => {
    const source = 'graph TD\n  A -- oops <b>'
    const { html } = await preview('mermaid', source)
    const box = document.createElement('div')
    box.innerHTML = html
    expect(box.querySelector('[role="alert"]')).not.toBeNull()
    expect(box.querySelector('.kimeru-mermaid-error-message')).toHaveTextContent(
      'Parse error on line 2: <oops>',
    )
    expect(box.querySelector('.kimeru-mermaid-error-source')!.textContent).toBe(source)
    expect(box.querySelector('b')).toBeNull()
  })

  it('other blocks and empty mermaid blocks have no preview, so their source shows', () => {
    const apply = vi.fn()
    expect(renderMermaidPreview('ts', 'const a = 1', apply)).toBeNull()
    expect(renderMermaidPreview('', 'plain', apply)).toBeNull()
    expect(renderMermaidPreview('mermaid', '  \n', apply)).toBeNull()
    expect(apply).not.toHaveBeenCalled()
  })

  // That the library isn't even downloaded is checked in the browser (tests/e2e/mermaid.spec.ts).
  it('uses Mermaid only when a mermaid block needs drawing (DR-MM-01.3)', async () => {
    renderMermaidPreview('ts', 'const a = 1', vi.fn())
    renderMermaidPreview('mermaid', '', vi.fn())
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(mermaid.initialize).not.toHaveBeenCalled()
    expect(mermaid.render).not.toHaveBeenCalled()
  })

  it('a block being edited is redrawn once, after a pause, with its latest source (DR-MM-02.1)', async () => {
    const view = new EditorView({
      state: EditorState.create({ doc: 'graph TD\n  A --> B' }),
      parent: document.body,
    })
    view.contentDOM.focus()
    vi.useFakeTimers()
    const applies = ['graph TD\n  A --> B', 'graph TD\n  A --> BC'].map((text) => {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } })
      const apply = vi.fn()
      expect(renderMermaidPreview('mermaid', text, apply)).toBeUndefined()
      return apply
    })
    await vi.advanceTimersByTimeAsync(redrawDelay - 1)
    expect(mermaid.render).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    vi.useRealTimers()
    await vi.waitFor(() => expect(applies[1]).toHaveBeenCalled())
    expect(applies[0]).not.toHaveBeenCalled()
    expect(applies[1].mock.calls[0][0]).toContain('A --> BC')
    // One drawing in each theme, of the latest source only.
    expect(mermaid.render).toHaveBeenCalledTimes(2)
    view.destroy()
  })

  it('a block that is not being edited is drawn at once, as when a file opens', async () => {
    vi.useFakeTimers()
    const apply = vi.fn()
    renderMermaidPreview('mermaid', 'graph TD\n  A --> B', apply)
    await vi.advanceTimersByTimeAsync(0)
    expect(apply).toHaveBeenCalled()
  })
})

// Mermaid diagrams (KIMP-037), drawn in the preview of Crepe's code blocks through its
// `renderPreview` hook. Crepe shows the toggle between the diagram and the source, and opens
// blocks showing only the diagram (`previewOnlyByDefault`, OQ-01). Drawing only reads the block's
// text, so the Markdown is saved unchanged (DR-MM-02.2).
import { EditorView } from '@codemirror/view'
import type { Mermaid } from 'mermaid'

/** How long the source must be left alone before the diagram is redrawn (DR-MM-02.1). */
export const redrawDelay = 300

type ApplyPreview = (value: null | string | HTMLElement) => void

let loading: Promise<Mermaid> | null = null

/**
 * Loads Mermaid the first time a block needs drawing, so files without a Mermaid block never
 * download it (DR-MM-01.3).
 */
function loadMermaid(): Promise<Mermaid> {
  loading ??= import('mermaid').then(({ default: mermaid }) => mermaid)
  return loading
}

let diagramCount = 0
/** Drawing goes through one queue: Mermaid's theme is global, and set before each drawing. */
let queue: Promise<unknown> = Promise.resolve()

async function drawInTheme(mermaid: Mermaid, source: string, theme: 'default' | 'dark') {
  mermaid.initialize({ startOnLoad: false, suppressErrorRendering: true, theme })
  const { svg } = await mermaid.render(`kimeru-mermaid-${++diagramCount}`, source)
  return svg
}

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** A syntax error's message and the source, never a blank block (FR-MM-001). */
function errorPreview(error: unknown, source: string): string {
  const message = error instanceof Error ? error.message : String(error)
  return (
    `<div class="kimeru-mermaid-error" role="alert">` +
    `<p>Mermaid couldn't draw this diagram:</p>` +
    `<pre class="kimeru-mermaid-error-message">${escapeHtml(message)}</pre>` +
    `<pre class="kimeru-mermaid-error-source">${escapeHtml(source)}</pre>` +
    `</div>`
  )
}

/**
 * The diagram in the light and the dark theme; CSS shows the one the app's theme picks, so a
 * theme change needs no redraw (DR-MM-01.2).
 */
function draw(source: string): Promise<string> {
  const drawing = queue.then(async () => {
    const mermaid = await loadMermaid()
    try {
      const light = await drawInTheme(mermaid, source, 'default')
      const dark = await drawInTheme(mermaid, source, 'dark')
      return (
        `<div class="kimeru-mermaid kimeru-mermaid-light">${light}</div>` +
        `<div class="kimeru-mermaid kimeru-mermaid-dark">${dark}</div>`
      )
    } catch (error) {
      return errorPreview(error, source)
    }
  })
  queue = drawing.catch(() => undefined)
  return drawing
}

/**
 * The code block being typed in: the focused CodeMirror, if this call is about its text. Crepe
 * doesn't say which block a preview is for, and only a block being edited needs the pause.
 */
function blockBeingEdited(source: string): EditorView | null {
  const editor = document.activeElement?.closest<HTMLElement>('.cm-editor')
  const view = editor ? EditorView.findFromDOM(editor) : null
  return view && view.state.doc.toString() === source ? view : null
}

/** Each edited block's latest request: a redraw waiting for the pause, or one being drawn. */
const latest = new WeakMap<EditorView, symbol>()

/**
 * Crepe's `renderPreview` for code blocks. A Mermaid block's diagram is drawn asynchronously:
 * Crepe shows "Loading" the first time, and keeps the previous diagram while a redraw is waiting.
 * Other blocks, and an empty Mermaid block, have no preview, so their source shows.
 */
export function renderMermaidPreview(
  language: string,
  source: string,
  applyPreview: ApplyPreview,
): null | undefined {
  const view = blockBeingEdited(source)
  const request = Symbol()
  if (view) latest.set(view, request)
  const current = () => !view || latest.get(view) === request

  if (language.toLowerCase() !== 'mermaid' || source.trim() === '') return null

  const start = () => {
    if (!current()) return
    void draw(source).then((html) => {
      if (current()) applyPreview(html)
    })
  }
  if (view) setTimeout(start, redrawDelay)
  else start()
  return undefined
}

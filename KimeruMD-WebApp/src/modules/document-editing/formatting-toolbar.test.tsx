// The formatting toolbar (KIMP-007) with the real editor: its buttons, their tooltips and states,
// and that each runs the menu's command. The block type dropdown, focus and wrapping need a real
// browser: see tests/e2e/toolbar.spec.ts. The commands' round-trips are in
// markdown-processing/menu-commands.test.ts.

import { useRef, useState, useSyncExternalStore } from 'react'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { Crepe } from '@milkdown/crepe'
import { editorViewCtx } from '@milkdown/kit/core'
import { TextSelection } from '@milkdown/kit/prose/state'
import { createEditor } from './create-editor'
import { Editor, type EditorHandle } from './editor'
import { type EditorCommandState, runEditorCommand } from './editor-commands'
import { FormattingToolbar } from './formatting-toolbar'

/** The toolbar and the Editor component, wired as App.tsx wires them. */
function AppLike({ markdown, readOnly = false }: { markdown: string | null; readOnly?: boolean }) {
  const ref = useRef<EditorHandle>(null)
  const [state, setState] = useState<EditorCommandState | null>(null)
  return (
    <>
      <FormattingToolbar
        state={markdown === null ? null : state}
        onRun={(id) => ref.current?.runCommand(id)}
      />
      {markdown !== null && (
        <Editor
          key={markdown}
          markdown={markdown}
          readOnly={readOnly}
          onCommandStateChange={setState}
          ref={ref}
        />
      )}
    </>
  )
}

const toolbar = () => screen.getByRole('toolbar', { name: 'Formatting' })
const button = (name: string) => within(toolbar()).getByRole('button', { name })
const blockType = () => within(toolbar()).getByRole('combobox', { name: 'Block type' })

const labels = [
  'Undo',
  'Redo',
  'Bold',
  'Italic',
  'Strikethrough',
  'Inline code',
  'Bulleted list',
  'Numbered list',
  'Task list',
  'Link',
  'Image',
  'Table',
  'Code block',
  'Blockquote',
  'Horizontal rule',
]

describe('formatting toolbar in the app (KIMP-007)', () => {
  async function renderApp(markdown: string | null, readOnly = false) {
    const view = render(<AppLike markdown={markdown} readOnly={readOnly} />)
    if (markdown !== null) {
      await waitFor(() => expect(view.container.querySelector('.ProseMirror')).not.toBeNull())
    }
    return view
  }

  it('shows the groups in order, each button labelled, with its shortcut in the tooltip (DR-TB-01.1, FR-TB-001)', async () => {
    await renderApp('Text\n')
    const buttons = within(toolbar()).getAllByRole('button')
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual(labels)
    expect(blockType()).toHaveAttribute('title', 'Block type')
    expect(button('Bold')).toHaveAttribute('title', 'Bold (Ctrl+B)')
    expect(button('Undo')).toHaveAttribute('title', 'Undo (Ctrl+Z)')
    expect(button('Bulleted list')).toHaveAttribute('title', 'Bulleted list (Ctrl+Shift+8)')
    expect(button('Link')).toHaveAttribute('title', 'Link (Ctrl+K)')
    expect(button('Code block')).toHaveAttribute('title', 'Code block (Ctrl+Alt+C)')
    // No shortcut: the label alone.
    expect(button('Table')).toHaveAttribute('title', 'Table')
    // Crepe's own top bar is off (ADR-0004).
    expect(document.querySelector('.milkdown-top-bar')).toBeNull()
  })

  it('disables every button and the dropdown with no file open, and stays visible (DR-TB-03.2)', async () => {
    await renderApp(null)
    expect(toolbar()).toBeVisible()
    for (const name of labels) expect(button(name)).toBeDisabled()
    expect(blockType()).toBeDisabled()
  })

  it('disables every button and the dropdown when the file is read-only (DR-TB-03.2, KIMP-016 DR-UR-01.4)', async () => {
    await renderApp('Text\n', true)
    await waitFor(() => expect(blockType()).toBeDisabled())
    for (const name of labels) expect(button(name)).toBeDisabled()
  })

  it('undoes and redoes from the buttons, and a new document starts with an empty history (KIMP-016 DR-UR-01.1, DR-UR-01.4, DR-UR-02.2)', async () => {
    const view = await renderApp('# Title\n\nText\n')
    await waitFor(() => expect(button('Bold')).toBeEnabled())
    expect(button('Undo')).toBeDisabled()
    expect(button('Redo')).toBeDisabled()
    // Enter splits the cursor's block: an edit made through the editor's keymap.
    fireEvent.keyDown(view.container.querySelector('.ProseMirror')!, { key: 'Enter', keyCode: 13 })
    await waitFor(() => expect(button('Undo')).toBeEnabled())
    expect(button('Redo')).toBeDisabled()

    fireEvent.click(button('Undo'))
    await waitFor(() => expect(button('Undo')).toBeDisabled())
    expect(button('Redo')).toBeEnabled()
    fireEvent.click(button('Redo'))
    await waitFor(() => expect(button('Redo')).toBeDisabled())
    expect(button('Undo')).toBeEnabled()

    view.rerender(<AppLike markdown={'Two\n'} />)
    await waitFor(() =>
      expect(view.container.querySelector('.ProseMirror')).toHaveTextContent('Two'),
    )
    await waitFor(() => expect(button('Bold')).toBeEnabled())
    expect(button('Undo')).toBeDisabled()
    expect(button('Redo')).toBeDisabled()
  })
})

describe('formatting toolbar at the cursor (KIMP-007)', () => {
  let crepe: Crepe | null = null

  afterEach(async () => {
    await crepe?.destroy()
    crepe = null
  })

  /** An editor built as the app builds it, with the toolbar showing its state. */
  async function open(body: string) {
    // The reported state, as a store the toolbar subscribes to.
    const listeners = new Set<() => void>()
    let latest: EditorCommandState | null = null
    const subscribe = (listener: () => void) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    }
    crepe = createEditor({
      root: document.body.appendChild(document.createElement('div')),
      body,
      onCommandStateChange: (state) => {
        latest = state
        listeners.forEach((listener) => listener())
      },
    })
    await crepe.create()
    const editor = crepe
    function Live() {
      const state = useSyncExternalStore(subscribe, () => latest)
      return (
        <FormattingToolbar
          state={state}
          onRun={(id) => editor.editor.action((ctx) => runEditorCommand(ctx, id))}
        />
      )
    }
    render(<Live />)
    const view = () => editor.editor.action((ctx) => ctx.get(editorViewCtx))
    /** Selects `text`, or puts the cursor at its start with `collapsed`. */
    const select = (text: string, collapsed = false) => {
      const { state } = view()
      let from = -1
      state.doc.descendants((node, pos) => {
        if (from < 0 && node.isText && node.text!.includes(text)) {
          from = pos + node.text!.indexOf(text)
        }
      })
      expect(from).toBeGreaterThanOrEqual(0)
      const to = collapsed ? from : from + text.length
      act(() => view().dispatch(state.tr.setSelection(TextSelection.create(state.doc, from, to))))
    }
    return { view, select, markdown: () => editor.getMarkdown() }
  }

  it('shows the formats and block type at the cursor (DR-TB-03.1)', async () => {
    const { select } = await open('## Title\n\nSome **bold** text.\n\n- item\n')
    select('old', true)
    await waitFor(() => expect(button('Bold')).toHaveAttribute('aria-pressed', 'true'))
    expect(button('Italic')).toHaveAttribute('aria-pressed', 'false')
    expect(blockType()).toHaveTextContent('Paragraph')

    select('Title', true)
    await waitFor(() => expect(blockType()).toHaveTextContent('Heading 2'))
    expect(button('Bold')).toHaveAttribute('aria-pressed', 'false')

    select('item', true)
    await waitFor(() => expect(button('Bulleted list')).toHaveAttribute('aria-pressed', 'true'))
    expect(button('Numbered list')).toHaveAttribute('aria-pressed', 'false')
    // Buttons that aren't toggles have no pressed state.
    expect(button('Table')).not.toHaveAttribute('aria-pressed')
  })

  it("disables the buttons whose command can't apply at the cursor (DR-TB-03.2)", async () => {
    // Text after the code block: Crepe adds an empty paragraph after a code block that ends the
    // document, which would make Undo available.
    const { select } = await open('Text\n\n```ts\nconst x = 1\n```\n\nEnd.\n')
    select('Text', true)
    await waitFor(() => expect(button('Bold')).toBeEnabled())
    expect(button('Undo')).toBeDisabled()
    select('const', true)
    await waitFor(() => expect(button('Bold')).toBeDisabled())
    expect(button('Link')).toBeDisabled()
    expect(blockType()).toHaveTextContent('Block type')
  })

  it("labels the floating toolbar's buttons with the shortcut map's shortcuts (DR-TB-02.1)", async () => {
    const { select, view } = await open('Some words here.\n')
    act(() => view().focus())
    select('words')
    const item = (key: string) =>
      document.querySelector(`.milkdown-toolbar [data-toolbar-item="${key}"]`)
    await waitFor(() => expect(item('bold')).not.toBeNull())
    expect(item('bold')).toHaveAttribute('title', 'Bold (Ctrl+B)')
    expect(item('italic')).toHaveAttribute('title', 'Italic (Ctrl+I)')
    expect(item('strikethrough')).toHaveAttribute('title', 'Strikethrough (Ctrl+Alt+X)')
    expect(item('code')).toHaveAttribute('title', 'Inline code (Ctrl+E)')
    expect(item('link')).toHaveAttribute('title', 'Link (Ctrl+K)')
    expect(item('link')).toHaveAttribute('aria-label', 'Link')
  })

  it("runs the menu's command and keeps the selection (DR-TB-01.3, FR-TB-002)", async () => {
    const { select, view, markdown } = await open('Some words here.\n')
    select('words')
    const { from, to } = view().state.selection
    fireEvent.click(button('Bold'))
    expect(markdown()).toBe('Some **words** here.\n')
    expect(view().state.selection).toMatchObject({ from, to })
    expect(view().hasFocus()).toBe(true)
    await waitFor(() => expect(button('Bold')).toHaveAttribute('aria-pressed', 'true'))

    // A list button switches the list like its shortcut (KIMP-010 OQ-04).
    fireEvent.click(button('Numbered list'))
    expect(markdown()).toBe('1. Some **words** here.\n')
    fireEvent.click(button('Bulleted list'))
    expect(markdown()).toBe('- Some **words** here.\n')
  })
})

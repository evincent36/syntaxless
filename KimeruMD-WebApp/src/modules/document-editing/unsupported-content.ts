import type { Editor } from '@milkdown/kit/core'
import type { Node } from '@milkdown/kit/prose/model'
import { Plugin, PluginKey } from '@milkdown/kit/prose/state'
import { Decoration, DecorationSet, type EditorView, type NodeView } from '@milkdown/kit/prose/view'
import { htmlSchema } from '@milkdown/kit/preset/commonmark'
import { footnoteDefinitionSchema, footnoteReferenceSchema } from '@milkdown/kit/preset/gfm'
import { $prose, $view } from '@milkdown/kit/utils'

// Shows unsupported content (KIMP-022 HLR-CM-03) raw, so it's clear it isn't formatted (KIMP-023
// HLR-UC-02). Display only: the document keeps the content as Milkdown parsed it, and the
// serialiser writes it back unchanged (preserveSource), so nothing here touches the Markdown.
//
// - An HTML block (a paragraph holding one `html` node) is a labelled monospace block whose text
//   can be edited in place. An HTML comment is a muted line, collapsed to its first line when it
//   has more than one.
// - Inline HTML stays an uneditable piece of raw text inside its paragraph (DR-UC-01.2).
// - Footnotes show their `[^label]` syntax, and a definition is a labelled block.
// - Math (`$$`) and definition lists are already plain paragraph text; they get the same label.

export const RAW_BLOCK_CLASS = 'kimeru-raw-block'
export const RAW_COMMENT_CLASS = 'kimeru-raw-comment'
export const RAW_INLINE_CLASS = 'kimeru-raw-inline'

const isComment = (value: string) => /^<!--[\s\S]*-->$/.test(value.trim())

/** Whether the `html` node at `pos` is the only thing in its paragraph: an HTML block. */
function isHtmlBlock(view: EditorView, pos: number | undefined) {
  if (pos === undefined) return false
  const { parent } = view.state.doc.resolve(pos)
  return parent.type.name === 'paragraph' && parent.childCount === 1
}

class HtmlView implements NodeView {
  dom: HTMLElement
  private readonly block: boolean
  private readonly comment: boolean
  private textarea: HTMLTextAreaElement | null = null
  private collapsed = false
  private node: Node
  private readonly view: EditorView
  private readonly getPos: () => number | undefined

  constructor(node: Node, view: EditorView, getPos: () => number | undefined) {
    this.node = node
    this.view = view
    this.getPos = getPos
    const value = node.attrs.value as string
    this.block = isHtmlBlock(view, getPos())
    this.comment = isComment(value)
    this.dom = document.createElement('span')
    if (!this.block) {
      this.dom.className = RAW_INLINE_CLASS
      this.dom.textContent = value
      return
    }
    this.dom.contentEditable = 'false'
    this.collapsed = this.comment && value.includes('\n')
    this.render()
  }

  /** Builds the block: a textarea, or for a collapsed comment its first line and a toggle. */
  private render() {
    const value = this.node.attrs.value as string
    this.dom.replaceChildren()
    this.dom.className = this.comment ? RAW_COMMENT_CLASS : RAW_BLOCK_CLASS
    if (!this.comment) this.dom.dataset.rawLabel = 'HTML'
    this.textarea = null

    if (this.comment && value.includes('\n')) {
      const toggle = document.createElement('button')
      toggle.type = 'button'
      toggle.className = 'kimeru-raw-toggle'
      toggle.textContent = this.collapsed ? '▸' : '▾'
      toggle.setAttribute('aria-label', this.collapsed ? 'Expand comment' : 'Collapse comment')
      toggle.setAttribute('aria-expanded', String(!this.collapsed))
      toggle.addEventListener('click', () => {
        this.collapsed = !this.collapsed
        this.render()
        this.textarea?.focus()
      })
      this.dom.append(toggle)
    }
    if (this.collapsed) {
      const line = document.createElement('span')
      line.className = 'kimeru-raw-collapsed'
      line.textContent = value.split('\n')[0] + ' …'
      this.dom.append(line)
      return
    }

    const textarea = document.createElement('textarea')
    textarea.spellcheck = false
    textarea.value = value
    textarea.rows = value.split('\n').length
    textarea.setAttribute('aria-label', this.comment ? 'HTML comment' : 'Raw HTML')
    textarea.readOnly = !this.view.editable
    textarea.addEventListener('focus', () => (textarea.readOnly = !this.view.editable))
    textarea.addEventListener('input', () => this.commit(textarea.value))
    this.dom.append(textarea)
    this.textarea = textarea
  }

  /** Saves what the user typed as the node's raw text, as is (DR-UC-02.2). */
  private commit(value: string) {
    const pos = this.getPos()
    if (pos === undefined || !this.view.editable) return
    if (this.textarea) this.textarea.rows = value.split('\n').length
    this.view.dispatch(
      this.view.state.tr.setNodeMarkup(pos, undefined, { ...this.node.attrs, value }),
    )
  }

  update(node: Node) {
    if (node.type !== this.node.type) return false
    const value = node.attrs.value as string
    // Rebuild when the node becomes or stops being a block or a comment.
    if (isHtmlBlock(this.view, this.getPos()) !== this.block) return false
    if (this.block && isComment(value) !== this.comment) return false
    this.node = node
    if (!this.block) this.dom.textContent = value
    else if (this.textarea && this.textarea.value !== value) {
      // Undo, redo or a reload changed the text: show it.
      this.textarea.value = value
      this.textarea.rows = value.split('\n').length
    } else if (!this.textarea) this.render()
    return true
  }

  /** The textarea and the toggle handle their own events; ProseMirror stays out of them. */
  stopEvent(event: Event) {
    return this.block && event.target !== this.dom && this.dom.contains(event.target as Element)
  }

  ignoreMutation() {
    return true
  }
}

const htmlView = $view(
  htmlSchema.node,
  () => (node, view, getPos) => new HtmlView(node, view, getPos),
)

/** The label for a paragraph of unsupported block syntax that Milkdown keeps as plain text. */
function plainTextLabel(node: Node): string | null {
  if (node.type.name !== 'paragraph') return null
  const text = node.textBetween(0, node.content.size, '\n', '\n')
  if (text.startsWith('$$')) return 'Math'
  if (/\n: /.test(text)) return 'Definition list'
  return null
}

function decorate(doc: Node): DecorationSet {
  const decorations: Decoration[] = []
  doc.descendants((node, pos) => {
    if (node.isTextblock) {
      const label = plainTextLabel(node)
      if (label) {
        decorations.push(
          Decoration.node(pos, pos + node.nodeSize, {
            class: RAW_BLOCK_CLASS,
            'data-raw-label': label,
          }),
        )
      }
      return false
    }
    return true
  })
  return DecorationSet.create(doc, decorations)
}

const key = new PluginKey<DecorationSet>('kimeru-raw-blocks')

const rawBlockLabels = $prose(
  () =>
    new Plugin<DecorationSet>({
      key,
      state: {
        init: (_, state) => decorate(state.doc),
        apply: (tr, set) => (tr.docChanged ? decorate(tr.doc) : set),
      },
      props: { decorations: (state) => key.getState(state) },
    }),
)

/** Footnotes as their Markdown syntax: `[^1]` in the text, and a labelled `[^1]:` block. */
function showFootnotesRaw(editor: Editor) {
  editor.config((ctx) => {
    ctx.update(footnoteReferenceSchema.key, (prev) => (schemaCtx) => {
      const spec = prev(schemaCtx)
      return {
        ...spec,
        toDOM: (node) => {
          const [tag, attrs] = spec.toDOM!(node) as [string, Record<string, string>]
          return [tag, { ...attrs, class: RAW_INLINE_CLASS }, `[^${node.attrs.label}]`]
        },
      }
    })
    ctx.update(footnoteDefinitionSchema.key, (prev) => (schemaCtx) => {
      const spec = prev(schemaCtx)
      return {
        ...spec,
        toDOM: (node) => {
          const [tag, attrs] = spec.toDOM!(node) as [string, Record<string, string>]
          return [
            tag,
            { ...attrs, class: RAW_BLOCK_CLASS, 'data-raw-label': 'Footnote' },
            ['dt', { contenteditable: 'false' }, `[^${node.attrs.label}]:`],
            ['dd', 0],
          ]
        },
      }
    })
  })
}

/** Adds the raw display of unsupported content to the editor (KIMP-023 HLR-UC-02). */
export function showUnsupportedContent(editor: Editor) {
  showFootnotesRaw(editor)
  editor.use(htmlView).use(rawBlockLabels)
}

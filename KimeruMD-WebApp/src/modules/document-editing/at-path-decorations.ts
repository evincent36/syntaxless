import type { Node } from '@milkdown/kit/prose/model'
import { Plugin, PluginKey } from '@milkdown/kit/prose/state'
import { Decoration, DecorationSet } from '@milkdown/kit/prose/view'
import { $prose } from '@milkdown/kit/utils'
import { AT_PATH_PATTERN } from '@/modules/markdown-processing'

// Shows Claude Code `@path` imports styled as references (KIMP-027 DR-FM-02.2). Only a
// decoration: the text stays ordinary text in the document, so editing it works as usual and
// the serialiser keeps it unescaped (markdown-processing). Code is left alone.

export const AT_PATH_CLASS = 'kimeru-at-path'

function decorate(doc: Node): DecorationSet {
  const decorations: Decoration[] = []
  doc.descendants((node, pos) => {
    if (node.type.spec.code) return false
    if (!node.isText || node.marks.some((mark) => mark.type.spec.code)) return true
    for (const match of node.text!.matchAll(AT_PATH_PATTERN)) {
      const from = pos + match.index
      decorations.push(Decoration.inline(from, from + match[0].length, { class: AT_PATH_CLASS }))
    }
    return true
  })
  return DecorationSet.create(doc, decorations)
}

const key = new PluginKey<DecorationSet>('kimeru-at-path')

export const atPathDecorations = $prose(
  () =>
    new Plugin<DecorationSet>({
      key,
      state: {
        init: (_, state) => decorate(state.doc),
        apply: (tr, set) => (tr.docChanged ? decorate(tr.doc) : set),
      },
      props: {
        decorations: (state) => key.getState(state),
      },
    }),
)

import type { Editor } from '@milkdown/kit/core'
import { Fragment } from '@milkdown/kit/prose/model'
import { InputRule } from '@milkdown/kit/prose/inputrules'
import { TextSelection } from '@milkdown/kit/prose/state'
import { hrSchema, insertHrInputRule, paragraphSchema } from '@milkdown/kit/preset/commonmark'
import { $inputRule } from '@milkdown/kit/utils'

// Typing `---` (or `***` or `___` and a space) in an empty paragraph inserts a horizontal rule
// (KIMP-015 DR-BQ-02.1). Milkdown's own rule swallowed the paragraph and left the cursor at the
// start of the next block, so the next keys typed joined the following paragraph, and with no text
// block after it the new rule was lost. This rule replaces the paragraph with the rule and an empty
// paragraph below it, and puts the cursor there, as Milkdown's insert-rule command does.
export const ruleInputRule = $inputRule(
  (ctx) =>
    new InputRule(/^(?:---|___\s|\*\*\*\s)$/, (state, _match, start, end) => {
      const $start = state.doc.resolve(start)
      const paragraph = $start.parent
      // Only a paragraph that holds nothing but the typed marker becomes a rule.
      if (paragraph.type !== paragraphSchema.type(ctx) || end !== $start.end()) return null
      if ($start.parentOffset !== 0) return null

      const blocks = Fragment.from([
        hrSchema.type(ctx).create(),
        paragraphSchema.type(ctx).create(),
      ])
      const index = $start.index(-1)
      if (!$start.node(-1).canReplace(index, index + 1, blocks)) return null

      const before = $start.before()
      const tr = state.tr.replaceWith(before, $start.after(), blocks)
      // The new paragraph starts after the rule (a leaf, size 1); its content is one further in.
      return tr.setSelection(TextSelection.create(tr.doc, before + 2)).scrollIntoView()
    }),
)

/** Replaces Milkdown's horizontal rule input rule with Kimeru-MarkDown's. Call before the editor is created. */
export function replaceRuleInputRule(editor: Editor): Editor {
  void editor.remove(insertHrInputRule)
  return editor.use(ruleInputRule)
}

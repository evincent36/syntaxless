import type { Editor } from '@milkdown/kit/core'
import { textblockTypeInputRule } from '@milkdown/kit/prose/inputrules'
import { headingSchema, wrapInHeadingInputRule } from '@milkdown/kit/preset/commonmark'
import { $inputRule } from '@milkdown/kit/utils'

// Typing `#` to `######` and a space starts a heading (KIMP-008 FR-HD-003). Milkdown's own rule
// accepts any number of `#`s, so `####### ` made a level 7 heading that rendered as `<h7>` and
// saved as `######`. In CommonMark seven `#`s are text, so this rule stops at six. The level is
// the number of `#`s typed, also at the start of an existing heading.
export const headingInputRule = $inputRule((ctx) =>
  textblockTypeInputRule(/^(#{1,6})\s$/, headingSchema.type(ctx), (match) => ({
    level: match[1].length,
  })),
)

/** Replaces Milkdown's heading input rule with Kimeru-MarkDown's. Call before the editor is created. */
export function replaceHeadingInputRule(editor: Editor): Editor {
  void editor.remove(wrapInHeadingInputRule)
  return editor.use(headingInputRule)
}

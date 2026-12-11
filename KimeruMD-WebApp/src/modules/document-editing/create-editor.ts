import { Crepe, type CrepeFeature } from '@milkdown/crepe'
import { configureMarkdown } from '@/modules/markdown-processing'
import { atPathDecorations } from './at-path-decorations'
import { replaceHeadingInputRule } from './heading-input-rule'
import { addLinkCommands } from './link-commands'
import { addListCommands } from './list-commands'
import { replaceRuleInputRule } from './rule-input-rule'
import { addTableCommands } from './table-commands'

// Crepe's features, all set explicitly so a new Crepe default can't switch one on unnoticed
// (KIMP-005 DR-WY-03.1). Latex is off because `$` is common in shell text in repository docs, and
// AI is out of scope (ADR-0002). Every feature that's on passes the round-trip tests (DR-WY-03.3).
export const editorFeatures: Record<CrepeFeature, boolean> = {
  [Crepe.Feature.TopBar]: true,
  [Crepe.Feature.Toolbar]: true,
  [Crepe.Feature.BlockEdit]: true,
  [Crepe.Feature.ListItem]: true,
  [Crepe.Feature.Table]: true,
  [Crepe.Feature.LinkTooltip]: true,
  [Crepe.Feature.ImageBlock]: true,
  [Crepe.Feature.CodeMirror]: true,
  [Crepe.Feature.Cursor]: true,
  [Crepe.Feature.Placeholder]: true,
  [Crepe.Feature.Latex]: false,
  [Crepe.Feature.AI]: false,
}

export const placeholderText = 'Type, or press / for blocks'

export interface CreateEditorOptions {
  root: HTMLElement
  /** The Markdown body, without frontmatter (see markdown-processing's splitFrontmatter). */
  body: string
}

/** Builds the Crepe editor with KimeruMD's Markdown configuration. Call `create()` on the result. */
export function createEditor({ root, body }: CreateEditorOptions): Crepe {
  const crepe = new Crepe({
    root,
    defaultValue: body,
    features: editorFeatures,
    featureConfigs: { [Crepe.Feature.Placeholder]: { text: placeholderText } },
  })
  configureMarkdown(crepe.editor)
  replaceHeadingInputRule(crepe.editor)
  replaceRuleInputRule(crepe.editor)
  addListCommands(crepe.editor)
  addTableCommands(crepe.editor)
  addLinkCommands(crepe.editor)
  crepe.editor.use(atPathDecorations)
  return crepe
}

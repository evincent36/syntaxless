import { Crepe } from '@milkdown/crepe'
import { configureMarkdown } from '@/modules/markdown-processing'
import { atPathDecorations } from './at-path-decorations'

// Crepe's features: Latex and AI are off (ADR-0002); the others are configured in KIMP-005.
export const editorFeatures = {
  [Crepe.Feature.Latex]: false,
  [Crepe.Feature.AI]: false,
}

export interface CreateEditorOptions {
  root: HTMLElement
  /** The Markdown body, without frontmatter (see markdown-processing's splitFrontmatter). */
  body: string
}

/** Builds the Crepe editor with KimeruMD's Markdown configuration. Call `create()` on the result. */
export function createEditor({ root, body }: CreateEditorOptions): Crepe {
  const crepe = new Crepe({ root, defaultValue: body, features: editorFeatures })
  configureMarkdown(crepe.editor)
  crepe.editor.use(atPathDecorations)
  return crepe
}

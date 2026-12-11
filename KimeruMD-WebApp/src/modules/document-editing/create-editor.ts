import { Crepe, type CrepeFeature } from '@milkdown/crepe'
import { commandsCtx } from '@milkdown/kit/core'
import type { Ctx } from '@milkdown/kit/ctx'
import { clearTextInCurrentBlockCommand } from '@milkdown/kit/preset/commonmark'
import { configureMarkdown } from '@/modules/markdown-processing'
import { atPathDecorations } from './at-path-decorations'
import { addCodeBlockCommands, blockIndentUnit, codeLanguages, renderLanguage } from './code-blocks'
import {
  addImageCommands,
  type ImageOptions,
  openInsertImageDialog,
  showMissingImage,
} from './image-commands'
import { replaceHeadingInputRule } from './heading-input-rule'
import { type HistoryAvailability, historyNeedsFocus, historyWatcher } from './history-commands'
import { addLinkCommands } from './link-commands'
import { addListCommands } from './list-commands'
import { replaceRuleInputRule } from './rule-input-rule'
import { configureShortcuts } from './shortcuts'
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

export interface CreateEditorOptions extends ImageOptions {
  root: HTMLElement
  /** The Markdown body, without frontmatter (see markdown-processing's splitFrontmatter). */
  body: string
  /** Called when the editor starts and whenever undo or redo becomes available or not (KIMP-016). */
  onHistoryChange?: (availability: HistoryAvailability) => void
}

/** Builds the Crepe editor with KimeruMD's Markdown configuration. Call `create()` on the result. */
export function createEditor({
  root,
  body,
  onHistoryChange,
  ...imageOptions
}: CreateEditorOptions): Crepe {
  const { images } = imageOptions
  // The top bar's and slash menu's Image items open KimeruMD's image dialog (KIMP-013 OQ-04).
  const openImageDialog = (ctx: Ctx) => openInsertImageDialog(ctx, imageOptions)
  const crepe: Crepe = new Crepe({
    root,
    defaultValue: body,
    features: editorFeatures,
    featureConfigs: {
      [Crepe.Feature.Placeholder]: { text: placeholderText },
      [Crepe.Feature.CodeMirror]: {
        // Short names such as `ts` in the info string, common languages first (KIMP-014 FR-CB-002).
        languages: codeLanguages,
        renderLanguage,
        // CodeMirror's light highlighting on the app's colours, not Crepe's One Dark (KIMP-036
        // DR-SH-01.3).
        theme: [],
        extensions: [blockIndentUnit],
      },
      [Crepe.Feature.ImageBlock]: {
        // Without a workspace (tests), paths are given to the browser as they are.
        proxyDomURL: (url) => (images && url ? images.resolve(url) : url),
        onUpload: async (file) => (await images?.save(file, false)) ?? '',
        onImageLoadError: (event) => crepe.editor.action((ctx) => showMissingImage(ctx, event)),
      },
      [Crepe.Feature.TopBar]: {
        buildTopBar: (builder) => {
          const item = builder.getGroup('insert').group.items.find((it) => it.key === 'image')
          if (item) item.onRun = openImageDialog
        },
      },
      [Crepe.Feature.BlockEdit]: {
        buildMenu: (builder) => {
          const item = builder.getGroup('advanced').group.items.find((it) => it.key === 'image')
          if (item) {
            item.onRun = (ctx) => {
              // Crepe's own item clears the `/` typed to open the menu first.
              ctx.get(commandsCtx).call(clearTextInCurrentBlockCommand.key)
              openImageDialog(ctx)
            }
          }
        },
      },
    },
  })
  configureMarkdown(crepe.editor)
  configureShortcuts(crepe.editor)
  replaceHeadingInputRule(crepe.editor)
  replaceRuleInputRule(crepe.editor)
  addListCommands(crepe.editor)
  addTableCommands(crepe.editor)
  addLinkCommands(crepe.editor)
  addImageCommands(crepe.editor, imageOptions)
  addCodeBlockCommands(crepe.editor)
  crepe.editor.use(atPathDecorations)
  crepe.editor.use(historyNeedsFocus)
  if (onHistoryChange) crepe.editor.use(historyWatcher(onHistoryChange))
  return crepe
}

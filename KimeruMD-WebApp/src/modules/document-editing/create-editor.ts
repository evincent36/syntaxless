import { Crepe, type CrepeFeature } from '@milkdown/crepe'
import { commandsCtx } from '@milkdown/kit/core'
import type { Ctx } from '@milkdown/kit/ctx'
import { clearTextInCurrentBlockCommand } from '@milkdown/kit/preset/commonmark'
import { shortcutLabel } from '@/lib/shortcut'
import { configureMarkdown } from '@/modules/markdown-processing'
import { atPathDecorations } from './at-path-decorations'
import { addBlockCommands, BLOCK_HANDLE_OFFSET } from './block-commands'
import { addCodeBlockCommands, blockIndentUnit, codeLanguages, renderLanguage } from './code-blocks'
import { codeHighlighting } from './code-highlight'
import {
  addImageCommands,
  type ImageOptions,
  openInsertImageDialog,
  showMissingImage,
} from './image-commands'
import { replaceHeadingInputRule } from './heading-input-rule'
import {
  commandStateWatcher,
  type EditorCommandId,
  type EditorCommandState,
  runEditorCommand,
} from './editor-commands'
import { codeBlockFindHighlights, findPlugin, type FindStatus } from './find-replace'
import { historyNeedsFocus } from './history-commands'
import { addLinkCommands } from './link-commands'
import { followLinksPlugin, type LinkFollowing } from './follow-links'
import { addListCommands } from './list-commands'
import {
  decideDiagramOnlyPerBlock,
  renderMermaidPreview,
  trackNewestBlock,
} from './mermaid-diagrams'
import { cursorSectionWatcher } from './outline'
import { replaceRuleInputRule } from './rule-input-rule'
import { configureShortcuts, editingShortcuts } from './shortcuts'
import { addTableCommands } from './table-commands'
import { showUnsupportedContent } from './unsupported-content'

// Crepe's features, all set explicitly so a new Crepe default can't switch one on unnoticed
// (KIMP-005 DR-WY-03.1). Latex is off because `$` is common in shell text in repository docs, and
// AI is out of scope (ADR-0002). Every feature that's on passes the round-trip tests (DR-WY-03.3).
export const editorFeatures: Record<CrepeFeature, boolean> = {
  // Off: Kimeru-MarkDown's own formatting toolbar replaces it (KIMP-007, ADR-0004).
  [Crepe.Feature.TopBar]: false,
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

/** The floating toolbar's items, by Crepe's key, and the menu command each runs. */
const floatingToolbarCommands: Record<string, EditorCommandId & keyof typeof editingShortcuts> = {
  bold: 'bold',
  italic: 'italic',
  strikethrough: 'strikethrough',
  code: 'inlineCode',
  link: 'link',
}

export const placeholderText = 'Type, or press / for blocks'

export interface CreateEditorOptions extends ImageOptions {
  root: HTMLElement
  /** The Markdown body, without frontmatter (see markdown-processing's splitFrontmatter). */
  body: string
  /** Called when the editor starts and whenever the commands' state changes (KIMP-007). */
  onCommandStateChange?: (state: EditorCommandState) => void
  /** Called whenever find's matches or its current match change (KIMP-032). */
  onFindChange?: (status: FindStatus) => void
  /** Following links through the workspace (KIMP-029). Without it, links aren't followed. */
  links?: LinkFollowing
  /** Called with the cursor's section on every selection or document change (KIMP-030). */
  onCursorSection?: (index: number | null) => void
}

/** Builds the Crepe editor with Kimeru-MarkDown's Markdown configuration. Call `create()` on the result. */
export function createEditor({
  root,
  body,
  onCommandStateChange,
  onFindChange,
  links,
  onCursorSection,
  ...imageOptions
}: CreateEditorOptions): Crepe {
  const { images } = imageOptions
  // The slash menu's Image item opens Kimeru-MarkDown's image dialog (KIMP-013 OQ-04).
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
        // Kimeru-MarkDown's highlighting, in the app's light or dark colours, not Crepe's One Dark
        // (KIMP-036 DR-SH-01.3).
        theme: codeHighlighting,
        // Find's highlights inside code blocks (KIMP-032 FR-FR-008).
        extensions: [blockIndentUnit, codeBlockFindHighlights, trackNewestBlock],
        // Mermaid blocks show their diagram (KIMP-037). Only Mermaid blocks have a preview, so
        // other blocks are unchanged. Whether a block opens showing only the diagram is decided
        // per block (`decideDiagramOnlyPerBlock`, below).
        renderPreview: renderMermaidPreview,
      },
      [Crepe.Feature.ImageBlock]: {
        // Without a workspace (tests), paths are given to the browser as they are.
        proxyDomURL: (url) => (images && url ? images.resolve(url) : url),
        onUpload: async (file) => (await images?.save(file, false)) ?? '',
        onImageLoadError: (event) => crepe.editor.action((ctx) => showMissingImage(ctx, event)),
      },
      [Crepe.Feature.Toolbar]: {
        // The floating toolbar on selected text runs the menu's commands, and its tooltips show
        // the shortcuts from the shortcut map (KIMP-007 DR-TB-02.1).
        buildToolbar: (builder) => {
          for (const group of ['formatting', 'function']) {
            for (const item of builder.getGroup(group).group.items) {
              const id = floatingToolbarCommands[item.key]
              if (!id) continue
              item.onRun = (ctx) => runEditorCommand(ctx, id, imageOptions)
              item.shortcut = shortcutLabel(editingShortcuts[id])
            }
          }
        },
      },
      [Crepe.Feature.BlockEdit]: {
        // The handle has three buttons with Delete block (KIMP-041), so it sits closer to its
        // block than Crepe's 16px, to stay inside the editor's padding (index.css).
        blockHandle: { getOffset: () => BLOCK_HANDLE_OFFSET },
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
  addBlockCommands(crepe.editor)
  addLinkCommands(crepe.editor, links?.follow)
  if (links) crepe.editor.use(followLinksPlugin(links))
  addImageCommands(crepe.editor, imageOptions)
  // Mermaid blocks open showing only the diagram, except one being written (KIMP-037 OQ-01).
  crepe.editor.config(decideDiagramOnlyPerBlock)
  addCodeBlockCommands(crepe.editor)
  showUnsupportedContent(crepe.editor)
  crepe.editor.use(atPathDecorations)
  crepe.editor.use(historyNeedsFocus)
  crepe.editor.use(findPlugin(onFindChange))
  if (onCommandStateChange) crepe.editor.use(commandStateWatcher(onCommandStateChange))
  if (onCursorSection) crepe.editor.use(cursorSectionWatcher(onCursorSection))
  return crepe
}

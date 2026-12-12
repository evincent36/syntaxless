// Public surface of the document-editing module.
export { AT_PATH_CLASS } from './at-path-decorations'
export { createEditor, editorFeatures, type CreateEditorOptions } from './create-editor'
export { Editor, type EditorHandle } from './editor'
export type { EditorViewState } from './view-state'
export { redoCommand, undoCommand } from './history-commands'
export {
  listTypeOf,
  setBulletListCommand,
  setOrderedListCommand,
  setTaskListCommand,
  type ListType,
} from './list-commands'
export { deleteTableCommand, nextCellOrAddRowCommand } from './table-commands'
export {
  BLOCK_HANDLE_DELETE_CLASS,
  CODE_BLOCK_DELETE_CLASS,
  deletableBlock,
  deleteBlockCommand,
} from './block-commands'
export { linkAt, openLinkEditorCommand, type LinkRange } from './link-commands'
export {
  atPathAt,
  findHeading,
  followTargetAt,
  headingAnchor,
  scrollToHeading,
  type LinkFollowing,
} from './follow-links'
export {
  insertImageCommand,
  MISSING_IMAGE_URL,
  removeImageCommand,
  updateImageCommand,
  type EditorImages,
  type ImageDialogRequest,
  type ImageFields,
} from './image-commands'
export { editingShortcuts, type EditingShortcut } from './shortcuts'
export { FormattingToolbar } from './formatting-toolbar'
export {
  editorCommandIds,
  editorCommandState,
  runEditorCommand,
  type EditorCommandId,
  type EditorCommandState,
} from './editor-commands'
export { type ClipboardAction } from './clipboard-commands'
export {
  expandReplacement,
  findInDoc,
  findInText,
  findPattern,
  findStatus,
  replaceAllCommand,
  replaceCurrentCommand,
  searchCommand,
  setCurrentCommand,
  FIND_CURRENT_CLASS,
  FIND_MATCH_CLASS,
  type FindQuery,
} from './find-replace'
export { OUTLINE_WIDTH, type OutlineHeading, type OutlineState } from './outline'
export { OutlinePanel } from './outline-panel'

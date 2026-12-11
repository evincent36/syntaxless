// Public surface of the document-editing module.
export { AT_PATH_CLASS } from './at-path-decorations'
export { createEditor, editorFeatures, type CreateEditorOptions } from './create-editor'
export { Editor, type EditorHandle } from './editor'
export type { EditorViewState } from './view-state'
export {
  historyAvailability,
  redoCommand,
  undoCommand,
  type HistoryAvailability,
} from './history-commands'
export {
  listTypeOf,
  setBulletListCommand,
  setOrderedListCommand,
  setTaskListCommand,
  type ListType,
} from './list-commands'
export { deleteTableCommand, nextCellOrAddRowCommand } from './table-commands'
export { linkAt, openLinkEditorCommand, type LinkRange } from './link-commands'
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
export {
  editorCommandIds,
  editorCommandState,
  runEditorCommand,
  type EditorCommandId,
  type EditorCommandState,
} from './editor-commands'
export { type ClipboardAction } from './clipboard-commands'

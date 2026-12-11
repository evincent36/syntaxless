// Public surface of the document-editing module.
export { AT_PATH_CLASS } from './at-path-decorations'
export { createEditor, editorFeatures, type CreateEditorOptions } from './create-editor'
export { Editor, type EditorHandle } from './editor'
export type { EditorViewState } from './view-state'
export {
  listTypeOf,
  setBulletListCommand,
  setOrderedListCommand,
  setTaskListCommand,
  type ListType,
} from './list-commands'
export { deleteTableCommand, nextCellOrAddRowCommand } from './table-commands'
export { linkAt, openLinkEditorCommand, type LinkRange } from './link-commands'

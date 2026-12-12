// Public surface of the document-management module.
export { type ExplorerRequest, Explorer, SETTLE_DELAY_MS } from './explorer'
export { FileNotices } from './file-notices'
export { QuickOpen } from './quick-open'
export { StartScreen } from './start-screen'
export { StatusBar } from './status-bar'
export { WorkspaceProvider } from './workspace-context'
export {
  AUTOSAVE_DELAY_MS,
  CHECK_INTERVAL_MS,
  EXPLORER_WIDTH,
  LARGE_FILE_BYTES,
  STATUS_NOTE_MS,
  saveStatusLabels,
  useWorkspace,
  type Conflict,
  type ItemResult,
  type MarkdownSource,
  type OpenFile,
  type Restorable,
  type SaveStatus,
  type Workspace,
} from './workspace'
export { isMarkdownName, SKIPPED_FOLDERS, type TreeNode } from './workspace-tree'
export { workspaceShortcuts } from './shortcuts'
export type { ExplorerLayout } from './session-store'

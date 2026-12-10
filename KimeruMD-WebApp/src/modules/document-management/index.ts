// Public surface of the document-management module.
export { Explorer, SETTLE_DELAY_MS } from './explorer'
export { FileNotices } from './file-notices'
export { StartScreen } from './start-screen'
export { StatusBar } from './status-bar'
export { WorkspaceProvider } from './workspace-context'
export {
  LARGE_FILE_BYTES,
  saveStatusLabels,
  useWorkspace,
  type MarkdownSource,
  type OpenFile,
  type SaveStatus,
  type Workspace,
} from './workspace'
export { isMarkdownName, SKIPPED_FOLDERS, type TreeNode } from './workspace-tree'

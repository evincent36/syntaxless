// Scanning the workspace folder for Markdown files (KIMP-025 HLR-XP-01).

export interface TreeFile {
  kind: 'file'
  name: string
  /** Path relative to the workspace root, separated by `/`. */
  path: string
  handle: FileSystemFileHandle
}

export interface TreeFolder {
  kind: 'folder'
  name: string
  path: string
  handle: FileSystemDirectoryHandle
  children: TreeNode[]
  /** False for a folder listed before the scan reached it: its contents aren't known yet. */
  scanned: boolean
}

export type TreeNode = TreeFile | TreeFolder

/** Folders that are never shown or scanned (FR-XP-002). */
export const SKIPPED_FOLDERS: ReadonlySet<string> = new Set(['.git', 'node_modules'])

export function isMarkdownName(name: string): boolean {
  return /\.(md|markdown)$/i.test(name)
}

function joinPath(parent: string, name: string): string {
  return parent ? `${parent}/${name}` : name
}

const byName = (a: TreeNode, b: TreeNode) =>
  a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || a.name.localeCompare(b.name)

/** Folders first, then files, each alphabetical and case-insensitive (DR-XP-01.4). */
export function sortNodes(nodes: TreeNode[]): TreeNode[] {
  const folders = nodes.filter((node) => node.kind === 'folder').sort(byName)
  const files = nodes.filter((node) => node.kind === 'file').sort(byName)
  return [...folders, ...files]
}

/**
 * The folder's own entries, without looking inside subfolders: shown while the full scan runs
 * (FR-XP-003). Subfolders are listed even if they turn out to hold no Markdown.
 */
export async function listFolder(dir: FileSystemDirectoryHandle, path = ''): Promise<TreeNode[]> {
  const nodes: TreeNode[] = []
  for await (const handle of dir.values()) {
    const childPath = joinPath(path, handle.name)
    if (handle.kind === 'directory') {
      if (SKIPPED_FOLDERS.has(handle.name)) continue
      nodes.push({
        kind: 'folder',
        name: handle.name,
        path: childPath,
        handle,
        children: [],
        scanned: false,
      })
    } else if (isMarkdownName(handle.name)) {
      nodes.push({ kind: 'file', name: handle.name, path: childPath, handle })
    }
  }
  return sortNodes(nodes)
}

/**
 * The whole tree of Markdown files. Folders with no Markdown at any depth are left out
 * (DR-XP-01.3), except those `keep` names: folders created in this session (KIMP-033 DR-MF-01.2).
 */
export async function scanFolder(
  dir: FileSystemDirectoryHandle,
  path = '',
  keep: (path: string) => boolean = () => false,
): Promise<TreeNode[]> {
  const nodes: TreeNode[] = []
  for await (const handle of dir.values()) {
    const childPath = joinPath(path, handle.name)
    if (handle.kind === 'directory') {
      if (SKIPPED_FOLDERS.has(handle.name)) continue
      const children = await scanFolder(handle, childPath, keep)
      if (children.length > 0 || keep(childPath)) {
        nodes.push({
          kind: 'folder',
          name: handle.name,
          path: childPath,
          handle,
          children,
          scanned: true,
        })
      }
    } else if (isMarkdownName(handle.name)) {
      nodes.push({ kind: 'file', name: handle.name, path: childPath, handle })
    }
  }
  return sortNodes(nodes)
}

export function findNode(nodes: TreeNode[], path: string): TreeNode | null {
  for (const node of nodes) {
    if (node.path === path) return node
    if (node.kind === 'folder' && path.startsWith(`${node.path}/`))
      return findNode(node.children, path)
  }
  return null
}

/** The paths of a node's parent folders, outermost first: `a/b/c.md` gives `a` and `a/b`. */
export function ancestorPaths(path: string): string[] {
  const parts = path.split('/')
  return parts.slice(0, -1).map((_, index) => parts.slice(0, index + 1).join('/'))
}

/**
 * Whether `path` can move into the folder `target` (`''` for the top): not into its own folder,
 * itself, or a folder inside it (KIMP-042 FR-MV-001).
 */
export function canMoveInto(path: string, target: string): boolean {
  const ownFolder = ancestorPaths(path).at(-1) ?? ''
  return target !== ownFolder && target !== path && !target.startsWith(`${path}/`)
}

/**
 * Files whose name or path contains the text, case-insensitive, with their parent folders
 * (DR-XP-03.1). Covers the whole tree, expanded or not (FR-XP-006).
 */
export function filterTree(nodes: TreeNode[], text: string): TreeNode[] {
  const query = text.trim().toLowerCase()
  if (!query) return nodes
  const result: TreeNode[] = []
  for (const node of nodes) {
    if (node.kind === 'file') {
      if (node.path.toLowerCase().includes(query)) result.push(node)
    } else {
      const children = filterTree(node.children, query)
      if (children.length > 0) result.push({ ...node, children })
    }
  }
  return result
}

export interface TreeRow {
  node: TreeNode
  depth: number
}

/** The rows the tree shows: every node whose parent folders are all expanded. */
export function visibleRows(
  nodes: TreeNode[],
  isExpanded: (folder: TreeFolder) => boolean,
  depth = 0,
): TreeRow[] {
  const rows: TreeRow[] = []
  for (const node of nodes) {
    rows.push({ node, depth })
    if (node.kind === 'folder' && isExpanded(node)) {
      rows.push(...visibleRows(node.children, isExpanded, depth + 1))
    }
  }
  return rows
}

/** The next row after `from` whose name starts with the letter, wrapping around (DR-XP-02.3). */
export function typeAheadIndex(rows: TreeRow[], from: number, letter: string): number {
  const key = letter.toLowerCase()
  for (let step = 1; step <= rows.length; step++) {
    const index = (from + step) % rows.length
    if (rows[index].node.name.toLowerCase().startsWith(key)) return index
  }
  return from
}

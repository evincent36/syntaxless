// Where a followed link leads (KIMP-029): a web address, a heading in the current file, or a path
// in the workspace. Pure, so the rules are tested on their own.

import { isMarkdownName, type TreeNode } from './workspace-tree'
import { parentPath } from './file-access'

export type LinkTarget =
  /** `http(s)` or `mailto:`: opened in a new browser tab (DR-FL-03.1). */
  | { kind: 'external'; url: string }
  /** Only a fragment: a heading in the current file (DR-FL-02.1). */
  | { kind: 'heading'; fragment: string }
  /** A path in the workspace, relative to its root, with the heading to scroll to, if any. */
  | { kind: 'workspace'; path: string; fragment: string | null }
  /** Outside the workspace: above its root, in the home folder, or another kind of address. */
  | { kind: 'outside' }
  /** An empty link: nothing to follow. */
  | { kind: 'none' }

const OPENS_IN_BROWSER = /^(?:https?:|mailto:)/i
const SCHEME = /^[a-z][a-z\d+.-]*:/i

/** `%20` and the like decoded (FR-FL-002); text that isn't valid encoding is kept as it is. */
function decode(text: string): string {
  try {
    return decodeURIComponent(text)
  } catch {
    return text
  }
}

/**
 * Resolves a link's URL, or an `@path` import's path (DR-FL-01.3), found in the file at `fromPath`
 * (a workspace path). Relative paths start at that file's folder and `/` at the workspace root
 * (FR-FL-001).
 */
export function resolveLink(href: string, fromPath: string): LinkTarget {
  const url = href.trim()
  if (OPENS_IN_BROWSER.test(url)) return { kind: 'external', url }
  if (SCHEME.test(url) || url.startsWith('//') || url.startsWith('~')) return { kind: 'outside' }

  const hash = url.indexOf('#')
  const fragment = hash < 0 ? null : decode(url.slice(hash + 1))
  let pathPart = hash < 0 ? url : url.slice(0, hash)
  const query = pathPart.indexOf('?')
  if (query >= 0) pathPart = pathPart.slice(0, query)
  pathPart = decode(pathPart).replaceAll('\\', '/')

  if (!pathPart) return fragment ? { kind: 'heading', fragment } : { kind: 'none' }

  const parts = pathPart.startsWith('/') ? [] : parentPath(fromPath).split('/').filter(Boolean)
  for (const part of pathPart.split('/')) {
    if (part === '' || part === '.') continue
    if (part === '..') {
      if (parts.length === 0) return { kind: 'outside' }
      parts.pop()
    } else parts.push(part)
  }
  return { kind: 'workspace', path: parts.join('/'), fragment: fragment || null }
}

/** The folder's `README.md`, as GitHub shows it for a folder (FR-FL-003), or null. */
export function readmeOf(children: TreeNode[]): TreeNode | null {
  return (
    children.find(
      (child) => child.kind === 'file' && /^readme\.(md|markdown)$/i.test(child.name),
    ) ?? null
  )
}

/**
 * The workspace's Markdown files as relative paths from the file at `fromPath`, for the link
 * popover's suggestions (DR-FL-01.6). The file itself is left out.
 */
export function linkSuggestions(tree: TreeNode[], fromPath: string): string[] {
  const from = parentPath(fromPath).split('/').filter(Boolean)
  const paths: string[] = []
  const walk = (nodes: TreeNode[]) => {
    for (const node of nodes) {
      if (node.kind === 'folder') walk(node.children)
      else if (isMarkdownName(node.name) && node.path !== fromPath) paths.push(node.path)
    }
  }
  walk(tree)
  return paths.map((path) => relativePath(from, path)).sort((a, b) => a.localeCompare(b))
}

/** `to` (a workspace path) relative to the folder whose parts are `from`. */
function relativePath(from: string[], to: string): string {
  const parts = to.split('/')
  let shared = 0
  while (shared < from.length && shared < parts.length - 1 && from[shared] === parts[shared])
    shared++
  const up = from.length - shared
  const rest = parts.slice(shared).join('/')
  // A space would end a Markdown link's URL.
  return `${'../'.repeat(up)}${rest}`.replaceAll(' ', '%20')
}

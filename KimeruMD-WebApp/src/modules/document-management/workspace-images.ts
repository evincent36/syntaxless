// Images in the workspace (KIMP-013): resolving an image's path from the current file, listing
// the workspace's image files for the image dialog, and saving pasted or dropped images.

import { folderAt, isNotFound, joinPath, parentPath, writeDiskFile } from './file-access'
import { SKIPPED_FOLDERS } from './workspace-tree'

/** The image file types the image dialog suggests (FR-IM-004). */
export const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp'] as const

export function isImageName(name: string): boolean {
  const dot = name.lastIndexOf('.')
  return (
    dot > 0 && (IMAGE_EXTENSIONS as readonly string[]).includes(name.slice(dot + 1).toLowerCase())
  )
}

/** An `http(s)`, `data:` or `blob:` URL, or any other URL with a scheme: loaded by the browser. */
export function isUrl(src: string): boolean {
  return /^[a-z][a-z0-9+.-]*:/i.test(src) || src.startsWith('//')
}

/**
 * The workspace path an image `src` in the file at `filePath` points to (FR-IM-001), or null for
 * a URL or a path outside the workspace. Relative paths start from the file's folder, `/` from
 * the root. `%20` and other escapes are decoded; a `?query` or `#fragment` is dropped.
 */
export function resolveImagePath(filePath: string, src: string): string | null {
  if (!src || isUrl(src)) return null
  let path = src.replace(/[?#].*$/, '')
  try {
    path = decodeURIComponent(path)
  } catch {
    // A stray `%` isn't an escape: use the path as written.
  }
  const parts = path.startsWith('/') ? [] : parentPath(filePath).split('/').filter(Boolean)
  for (const part of path.split('/')) {
    if (part === '' || part === '.') continue
    if (part === '..') {
      if (parts.length === 0) return null
      parts.pop()
    } else {
      parts.push(part)
    }
  }
  return parts.length > 0 ? parts.join('/') : null
}

/** The path from the file at `filePath` to the workspace file at `target`, for a link. */
export function relativePath(filePath: string, target: string): string {
  const from = parentPath(filePath).split('/').filter(Boolean)
  const to = target.split('/')
  let same = 0
  while (same < from.length && same < to.length - 1 && from[same] === to[same]) same++
  const up = from.slice(same).map(() => '..')
  return [...up, ...to.slice(same)].join('/')
}

/** A path as written in a Markdown link: spaces become `%20`, so the link needs no `<…>`. */
export function linkPath(path: string): string {
  return path.replace(/ /g, '%20')
}

/** Every image file in the workspace, as paths from the root, sorted (FR-IM-004). */
export async function listImageFiles(dir: FileSystemDirectoryHandle, path = ''): Promise<string[]> {
  const found: string[] = []
  for await (const handle of dir.values()) {
    const childPath = joinPath(path, handle.name)
    if (handle.kind === 'directory') {
      if (!SKIPPED_FOLDERS.has(handle.name))
        found.push(...(await listImageFiles(handle, childPath)))
    } else if (isImageName(handle.name)) {
      found.push(childPath)
    }
  }
  return found.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
}

/** The image file at a workspace path, or null if it doesn't exist. */
export async function readImageFile(
  root: FileSystemDirectoryHandle,
  path: string,
): Promise<File | null> {
  try {
    const dir = await folderAt(root, parentPath(path))
    const name = path.slice(path.lastIndexOf('/') + 1)
    return await (await dir.getFileHandle(name)).getFile()
  } catch (error) {
    if (isNotFound(error) || error instanceof TypeError) return null
    throw error
  }
}

const TYPE_BY_EXTENSION: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  webp: 'image/webp',
}

/**
 * The image with its MIME type set from its extension when the file system gave none: an SVG
 * without `image/svg+xml` doesn't display.
 */
export function withImageType(file: File, path: string): Blob {
  if (file.type) return file
  const type = TYPE_BY_EXTENSION[path.slice(path.lastIndexOf('.') + 1).toLowerCase()]
  return type ? new Blob([file], { type }) : file
}

const EXTENSION_BY_TYPE: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'image/webp': 'webp',
}

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * The name a pasted or dropped image is saved under (FR-IM-006). Clipboard data has no real name
 * (browsers call it `image.png`), so it gets `image-YYYYMMDD-HHMMSS` with its type's extension.
 */
export function imageFileName(file: File, fromClipboard: boolean, now = new Date()): string {
  const named = file.name && !(fromClipboard && /^image\.[a-z]+$/i.test(file.name))
  if (named) return file.name.replace(/[\\/:*?"<>|]/g, '-')
  const extension = EXTENSION_BY_TYPE[file.type] ?? 'png'
  const stamp =
    `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-` +
    `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  return `image-${stamp}.${extension}`
}

/** `name`, or `name-1`, `name-2` and so on before the extension, whichever is free (FR-IM-006). */
async function freeName(dir: FileSystemDirectoryHandle, name: string): Promise<string> {
  const taken = new Set<string>()
  for await (const handle of dir.values()) taken.add(handle.name.toLowerCase())
  const dot = name.lastIndexOf('.')
  const base = dot > 0 ? name.slice(0, dot) : name
  const extension = dot > 0 ? name.slice(dot) : ''
  for (let number = 0; ; number++) {
    const candidate = number === 0 ? name : `${base}-${number}${extension}`
    if (!taken.has(candidate.toLowerCase())) return candidate
  }
}

export const IMAGES_FOLDER = 'images'

/**
 * Saves an image into the `images/` folder next to the file at `filePath`, creating the folder
 * if needed and never overwriting a file (DR-IM-03.1). Returns the link to write: the path from
 * the file, such as `images/name.png`.
 */
export async function saveImageFile(
  root: FileSystemDirectoryHandle,
  filePath: string,
  file: File,
  fromClipboard: boolean,
): Promise<string> {
  const folder = joinPath(parentPath(filePath), IMAGES_FOLDER)
  const parent = await folderAt(root, parentPath(filePath))
  const dir = await parent.getDirectoryHandle(IMAGES_FOLDER, { create: true })
  const name = await freeName(dir, imageFileName(file, fromClipboard))
  const handle = await dir.getFileHandle(name, { create: true })
  await writeDiskFile(handle, new Uint8Array(await file.arrayBuffer()))
  return linkPath(relativePath(filePath, joinPath(folder, name)))
}

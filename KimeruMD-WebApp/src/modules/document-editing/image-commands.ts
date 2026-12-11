import { commandsCtx, editorViewCtx, type Editor } from '@milkdown/kit/core'
import type { Ctx } from '@milkdown/kit/ctx'
import { imageBlockSchema } from '@milkdown/kit/component/image-block'
import type { Node as ProseNode } from '@milkdown/kit/prose/model'
import { NodeSelection, Plugin, type EditorState } from '@milkdown/kit/prose/state'
import type { EditorView } from '@milkdown/kit/prose/view'
import { uploadConfig } from '@milkdown/kit/plugin/upload'
import { $command, $prose } from '@milkdown/kit/utils'
import { Pencil, Trash2 } from 'lucide-react'
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

// Images (KIMP-013). Crepe's ImageBlock draws an image that is alone in its paragraph, with a
// caption button that writes the image title. This file adds what it doesn't have:
// - Workspace images: the editor is given an `EditorImages` service by document-management, which
//   reads relative paths from the folder, lists its image files and saves pasted images.
// - KimeruMD's image dialog (image-dialog.tsx) for inserting and editing, opened by the toolbar's
//   Image button, the slash menu's Image item and an Edit button on the image (DR-IM-02.1, DR-IM-02.2).
// - Edit and Remove buttons on the image's toolbar. Crepe has no way to add buttons there, so
//   they are added to its DOM, as the table buttons are.
// - Pasted and dropped image files are saved into the workspace (HLR-IM-03): Crepe's upload
//   plugin catches them; its uploader is replaced so a file that can't be saved inserts nothing,
//   and so it knows a paste from a drop.
// - A placeholder with the path and alt text when an image can't be loaded (FR-IM-003).
// The resize handle is hidden with CSS (index.css), because resizing writes a ratio into the alt.

/** What the editor needs from the workspace for images. document-management provides it. */
export interface EditorImages {
  /**
   * A URL the browser can load for an image's `src`: a URL as it is, a workspace path read from
   * the folder, or `MISSING_IMAGE_URL` when the file can't be found.
   */
  resolve: (src: string) => Promise<string>
  /** The workspace's image files, as paths from the current file (FR-IM-004). */
  list: () => Promise<string[]>
  /**
   * Saves a pasted, dropped or uploaded image into the workspace and returns the path to link
   * (DR-IM-03.1), or null when it couldn't be saved; the user has then been told why.
   */
  save: (file: File, fromClipboard: boolean) => Promise<string | null>
}

/** Loads as nothing, so the image shows the missing-image placeholder. */
export const MISSING_IMAGE_URL = 'about:blank#kimeru-missing-image'

export interface ImageFields {
  src: string
  alt: string
}

/** Asks the editor's host to show the image dialog; `apply` is called with what the user entered. */
export interface ImageDialogRequest {
  mode: 'insert' | 'edit'
  initial: ImageFields
  apply: (fields: ImageFields) => void
}

export interface ImageOptions {
  images?: EditorImages
  openImageDialog?: (request: ImageDialogRequest) => void
}

/**
 * Inserts an image block: in place of the cursor's block if that's an empty paragraph, otherwise
 * after the top-level block holding the cursor. The image is selected afterwards.
 */
export function insertImageBlock(
  ctx: Ctx,
  state: EditorState,
  fields: ImageFields,
  at = state.selection.from,
) {
  const type = imageBlockSchema.type(ctx)
  const node = type.create({ src: fields.src, alt: fields.alt })
  const $at = state.doc.resolve(Math.min(at, state.doc.content.size))
  const tr = state.tr
  let pos: number
  if ($at.depth === 0) {
    pos = $at.pos
    tr.insert(pos, node)
  } else {
    const block = $at.node(1)
    const start = $at.before(1)
    if (block.type.name === 'paragraph' && block.content.size === 0) {
      tr.replaceWith(start, start + block.nodeSize, node)
      pos = start
    } else {
      pos = start + block.nodeSize
      tr.insert(pos, node)
    }
  }
  return tr.setSelection(NodeSelection.create(tr.doc, pos)).scrollIntoView()
}

/** Inserts an image block with the given path and alt text. The menu (KIMP-006) reuses it. */
export const insertImageCommand = $command(
  'InsertImage',
  (ctx) => (fields?: ImageFields) => (state, dispatch) => {
    if (!fields?.src) return false
    dispatch?.(insertImageBlock(ctx, state, fields))
    return true
  },
)

/** Changes the path and alt text of the image block at `pos`, keeping its caption. */
export const updateImageCommand = $command(
  'UpdateImage',
  (ctx) => (payload?: { pos: number } & ImageFields) => (state, dispatch) => {
    if (!payload?.src) return false
    const node = state.doc.nodeAt(payload.pos)
    if (node?.type !== imageBlockSchema.type(ctx)) return false
    if (node.attrs.src === payload.src && (node.attrs.alt ?? '') === payload.alt) return true
    dispatch?.(
      state.tr.setNodeMarkup(payload.pos, undefined, {
        ...node.attrs,
        src: payload.src,
        alt: payload.alt,
      }),
    )
    return true
  },
)

/** Removes the image block at `pos` (DR-IM-02.2). */
export const removeImageCommand = $command(
  'RemoveImage',
  (ctx) => (pos?: number) => (state, dispatch) => {
    if (pos == null) return false
    const node = state.doc.nodeAt(pos)
    if (node?.type !== imageBlockSchema.type(ctx)) return false
    dispatch?.(state.tr.delete(pos, pos + node.nodeSize).scrollIntoView())
    return true
  },
)

/** The position and node of the image block drawn by `dom`, or null. */
function imageBlockAt(
  ctx: Ctx,
  view: EditorView,
  dom: Element,
): { pos: number; node: ProseNode } | null {
  const type = imageBlockSchema.type(ctx)
  let found: { pos: number; node: ProseNode } | null = null
  view.state.doc.descendants((node, pos) => {
    if (found) return false
    if (node.type === type && view.nodeDOM(pos) === dom) found = { pos, node }
    return !node.isBlock || !node.isAtom
  })
  return found
}

/** Opens the image dialog to insert an image at the cursor (the toolbar and slash menu). */
export function openInsertImageDialog(ctx: Ctx, options: ImageOptions) {
  options.openImageDialog?.({
    mode: 'insert',
    initial: { src: '', alt: '' },
    apply: (fields) => ctx.get(commandsCtx).call(insertImageCommand.key, fields),
  })
}

/** Opens the image dialog for the image block at `pos`. */
export function openEditImageDialog(ctx: Ctx, options: ImageOptions, pos: number) {
  const node = ctx.get(editorViewCtx).state.doc.nodeAt(pos)
  if (!node) return
  options.openImageDialog?.({
    mode: 'edit',
    initial: { src: node.attrs.src as string, alt: (node.attrs.alt as string | null) ?? '' },
    apply: (fields) => ctx.get(commandsCtx).call(updateImageCommand.key, { pos, ...fields }),
  })
}

export const IMAGE_BUTTON_CLASS = 'kimeru-image-button'

function icon(component: ComponentType<{ size?: number; style?: object }>) {
  return renderToStaticMarkup(
    createElement(component, { size: 18, style: { fill: 'none', stroke: 'currentColor' } }),
  )
}

function button(ctx: Ctx, label: string, svg: string, run: (block: Element) => void) {
  const element = document.createElement('div')
  element.className = `operation-item ${IMAGE_BUTTON_CLASS}`
  element.title = label
  element.setAttribute('role', 'button')
  element.setAttribute('aria-label', label)
  element.innerHTML = `<span class="milkdown-icon">${svg}</span>`
  // Crepe's caption button acts on pointerdown, before the click would move the selection.
  element.addEventListener('pointerdown', (event) => {
    const view = ctx.get(editorViewCtx)
    if (!view.editable) return
    event.preventDefault()
    event.stopPropagation()
    const block = element.closest('.milkdown-image-block')
    if (block) run(block)
  })
  return element
}

/** Adds Edit and Remove to the toolbar of every image block that lacks them. */
function addButtons(ctx: Ctx, view: EditorView, options: ImageOptions) {
  for (const operation of view.dom.querySelectorAll<HTMLElement>(
    '.milkdown-image-block .operation',
  )) {
    if (operation.querySelector(`.${IMAGE_BUTTON_CLASS}`)) continue
    operation.append(
      button(ctx, 'Edit image', icon(Pencil), (block) => {
        const image = imageBlockAt(ctx, view, block)
        if (image) openEditImageDialog(ctx, options, image.pos)
      }),
      button(ctx, 'Remove image', icon(Trash2), (block) => {
        const image = imageBlockAt(ctx, view, block)
        if (image) ctx.get(commandsCtx).call(removeImageCommand.key, image.pos)
        requestAnimationFrame(() => view.focus())
      }),
    )
  }
}

function imagePlugins(options: ImageOptions) {
  return $prose(
    (ctx) =>
      new Plugin({
        view: (view) => {
          addButtons(ctx, view, options)
          return { update: (updated) => addButtons(ctx, updated, options) }
        },
      }),
  )
}

/**
 * Shows the missing-image placeholder (FR-IM-003): the image's wrapper gets a `data-missing` label
 * with the image's path and alt text, which index.css draws in place of the broken image, under
 * the image's toolbar so Edit and Remove still work. The label goes once an image loads.
 */
export function showMissingImage(ctx: Ctx, event: Event) {
  const img = event.target as HTMLImageElement | null
  const wrapper = img?.parentElement
  const block = img?.closest('.milkdown-image-block')
  if (!img || !wrapper || !block) return
  const image = imageBlockAt(ctx, ctx.get(editorViewCtx), block)
  if (!image) return
  const src = image.node.attrs.src as string
  const alt = (image.node.attrs.alt as string | null) ?? ''
  wrapper.setAttribute('data-missing', `Image not found: ${src}${alt ? ` (${alt})` : ''}`)
  img.addEventListener('load', () => wrapper.removeAttribute('data-missing'), { once: true })
}

/**
 * Configures Crepe's upload plugin, which catches pasted and dropped files (HLR-IM-03). Each image
 * file is saved into the workspace; one that can't be saved is left out (FR-IM-007), where Crepe
 * would insert an empty image. Images go after the block they were pasted or dropped in.
 */
function configureUpload(ctx: Ctx, options: ImageOptions) {
  // Whether the files being uploaded were pasted: clipboard images get a timestamp name (FR-IM-006).
  let fromClipboard = false
  ctx.update(uploadConfig.key, (prev) => ({
    ...prev,
    getInsertPos: (event, _ctx, defaultPos) => {
      fromClipboard = event.type === 'paste'
      const $pos = ctx.get(editorViewCtx).state.doc.resolve(defaultPos)
      return $pos.depth === 0 ? defaultPos : $pos.after(1)
    },
    uploader: async (files) => uploadImages(ctx, options, Array.from(files), fromClipboard),
  }))
}

/** Saves each image file into the workspace and returns the image blocks to insert. */
export async function uploadImages(
  ctx: Ctx,
  options: ImageOptions,
  files: File[],
  fromClipboard: boolean,
): Promise<ProseNode[]> {
  const nodes: ProseNode[] = []
  for (const file of files) {
    if (!file.type.startsWith('image/') || !options.images) continue
    const src = await options.images.save(file, fromClipboard)
    if (src) nodes.push(imageBlockSchema.type(ctx).create({ src, alt: '' }))
  }
  return nodes
}

/**
 * Adds the image commands, buttons and paste and drop handling. Call before the editor is
 * created; create-editor.ts passes the same options to Crepe's ImageBlock and slash menu.
 */
export function addImageCommands(editor: Editor, options: ImageOptions): Editor {
  return editor
    .config((ctx) => configureUpload(ctx, options))
    .use([insertImageCommand, updateImageCommand, removeImageCommand, imagePlugins(options)].flat())
}

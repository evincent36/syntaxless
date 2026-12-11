import { type Ref, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import type { Crepe } from '@milkdown/crepe'
import { editorViewCtx } from '@milkdown/kit/core'
import '@milkdown/crepe/theme/common/style.css'
import '@milkdown/crepe/theme/frame.css'
import {
  type Frontmatter,
  joinFrontmatter,
  splitFrontmatter,
  withFrontmatterYaml,
} from '@/modules/markdown-processing'
import { createEditor } from './create-editor'
import type { EditorImages, ImageDialogRequest } from './image-commands'
import { ImageDialog } from './image-dialog'
import { PropertiesBlock } from './properties-block'
import { applyViewState, type EditorViewState, readViewState } from './view-state'

export interface EditorHandle {
  /** The document's current Markdown, frontmatter included (KIMP-020). */
  getMarkdown: () => string
  /** The cursor's block, focus and scroll position, or null before the editor is ready. */
  getViewState: () => EditorViewState | null
}

interface EditorProps {
  /** The file's full text, as loaded. A new value loads a new document. */
  markdown?: string
  readOnly?: boolean
  /** Where to put the cursor and scroll once loaded: the view state from before a reload. */
  viewState?: EditorViewState | null
  /** Called after the user changes the document (the body after a short pause, or the frontmatter). */
  onChange?: () => void
  /** The current file's images in the workspace (KIMP-013). Without it, paths load as they are. */
  images?: EditorImages
  ref?: Ref<EditorHandle>
}

// The Crepe editor, with the file's frontmatter in a Properties block above it. Frontmatter is
// kept outside Milkdown's document (Milkdown has no frontmatter node), so it's the one piece of
// document content held in React state.
export function Editor({
  markdown = '',
  readOnly = false,
  viewState = null,
  onChange,
  images,
  ref,
}: EditorProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const crepeRef = useRef<Crepe | null>(null)
  const split = useMemo(() => splitFrontmatter(markdown), [markdown])
  const [frontmatter, setFrontmatter] = useState(split.frontmatter)
  const [loaded, setLoaded] = useState(split)
  if (loaded !== split) {
    setLoaded(split)
    setFrontmatter(split.frontmatter)
  }

  const [imageDialog, setImageDialog] = useState<ImageDialogRequest | null>(null)
  // The editor is built once per document; it reads the latest images service through this ref.
  const imagesRef = useRef(images)
  useEffect(() => {
    imagesRef.current = images
  }, [images])
  const listImages = useMemo(() => () => imagesRef.current?.list() ?? Promise.resolve([]), [])

  const frontmatterRef = useRef<Frontmatter | null>(frontmatter)
  const onChangeRef = useRef(onChange)
  const readyRef = useRef(false)
  // Only the view state given with the document is applied, once, when the editor is ready.
  const initialViewState = useRef(viewState)
  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])
  useEffect(() => {
    frontmatterRef.current = frontmatter
  }, [frontmatter])

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const crepe = createEditor({
      root,
      body: split.body,
      images: imagesRef.current && {
        resolve: (src) => imagesRef.current!.resolve(src),
        list: () => imagesRef.current!.list(),
        save: (file, fromClipboard) => imagesRef.current!.save(file, fromClipboard),
      },
      openImageDialog: setImageDialog,
    })
    crepeRef.current = crepe
    crepe.on((listener) => {
      listener.updated(() => {
        if (crepeRef.current === crepe) onChangeRef.current?.()
      })
    })
    readyRef.current = false
    const created = crepe.create()
    void created.then(() => {
      if (crepeRef.current !== crepe) return
      readyRef.current = true
      const state = initialViewState.current
      initialViewState.current = null
      if (state) crepe.editor.action((ctx) => applyViewState(ctx.get(editorViewCtx), state))
    })
    return () => {
      crepeRef.current = null
      readyRef.current = false
      void created.then(() => crepe.destroy())
    }
  }, [split])

  useEffect(() => {
    crepeRef.current?.setReadonly(readOnly)
  }, [readOnly, split])

  useImperativeHandle(
    ref,
    () => ({
      getMarkdown: () =>
        joinFrontmatter(
          frontmatterRef.current,
          // Until the editor is ready the body can't have been edited.
          crepeRef.current && readyRef.current ? crepeRef.current.getMarkdown() : split.body,
        ),
      getViewState: () => {
        const crepe = crepeRef.current
        if (!crepe || !readyRef.current) return null
        return crepe.editor.action((ctx) => readViewState(ctx.get(editorViewCtx)))
      },
    }),
    [split],
  )

  return (
    <div>
      {frontmatter && (
        <PropertiesBlock
          yaml={frontmatter.yaml}
          readOnly={readOnly}
          onChange={(yaml) => {
            const next = withFrontmatterYaml(frontmatter, yaml)
            frontmatterRef.current = next
            setFrontmatter(next)
            onChangeRef.current?.()
          }}
        />
      )}
      <div ref={rootRef} className="kimeru-editor" data-testid="editor" />
      <ImageDialog
        request={imageDialog}
        listImages={listImages}
        onClose={() => {
          setImageDialog(null)
          crepeRef.current?.editor.action((ctx) => ctx.get(editorViewCtx).focus())
        }}
      />
    </div>
  )
}

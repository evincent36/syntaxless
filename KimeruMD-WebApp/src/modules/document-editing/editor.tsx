import {
  type Ref,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import type { Crepe } from '@milkdown/crepe'
import { editorViewCtx } from '@milkdown/kit/core'
import type { EditorView } from '@milkdown/kit/prose/view'
import { outline } from '@milkdown/kit/utils'
import '@milkdown/crepe/theme/common/style.css'
import '@milkdown/crepe/theme/frame.css'
import {
  type Frontmatter,
  joinFrontmatter,
  keepFileFraming,
  splitFrontmatter,
  withFrontmatterYaml,
} from '@/modules/markdown-processing'
import type { Ctx } from '@milkdown/kit/ctx'
import { type ClipboardAction, clipboardCommand, pasteFromClipboard } from './clipboard-commands'
import { createEditor } from './create-editor'
import {
  type EditorCommandId,
  type EditorCommandState,
  editorCommandState,
  runEditorCommand,
} from './editor-commands'
import { FindBar } from './find-bar'
import { FindController } from './find-controller'
import { type LinkFollowing, scrollToHeading } from './follow-links'
import type { EditorImages, ImageDialogRequest } from './image-commands'
import { ImageDialog } from './image-dialog'
import { PropertiesBlock, type PropertiesHandle } from './properties-block'
import { goToHeading, headingIndexInView, type OutlineState } from './outline'
import { applyViewState, type EditorViewState, readViewState, scrollContainer } from './view-state'

export interface EditorHandle {
  /** The document's current Markdown, frontmatter included (KIMP-020). */
  getMarkdown: () => string
  /** The cursor's block, focus and scroll position, or null before the editor is ready. */
  getViewState: () => EditorViewState | null
  /** Runs a menu command in the editor (KIMP-006). Does nothing before the editor is ready. */
  runCommand: (id: EditorCommandId) => void
  /** Which commands can run and which toggles are on, or null before the editor is ready. */
  commandState: () => EditorCommandState | null
  /** Edit > Cut and Copy. */
  clipboard: (action: ClipboardAction) => void
  /** Edit > Paste and Paste as plain text. */
  paste: (plain: boolean) => Promise<void>
  /** Puts the keyboard focus in the document. */
  focus: () => void
  /** Ctrl+F or Ctrl+H: opens the find bar, with the replace field for Replace (KIMP-032). */
  openFind: (replace: boolean) => void
  /** F3 or Shift+F3: the next or previous match; opens the find bar if it's closed. */
  findNext: (backward: boolean) => void
  /** Scrolls to the heading a link's fragment names (KIMP-029 DR-FL-02.1); false if none. */
  scrollToHeading: (fragment: string) => boolean
  /** Puts the cursor and scroll back where a history entry left them (KIMP-035 FR-NV-001). */
  setViewState: (state: EditorViewState) => void
  /** Goes to the heading with an index in the outline (KIMP-030 DR-OL-02.1). */
  goToHeading: (index: number) => void
}

interface EditorProps {
  /** The file's full text, as loaded. A new value loads a new document. */
  markdown?: string
  readOnly?: boolean
  /** Where to put the cursor and scroll once loaded: the view state from before a reload. */
  viewState?: EditorViewState | null
  /** A heading to scroll to once loaded: a followed link's fragment (KIMP-029 DR-FL-02.1). */
  heading?: string | null
  /** Called when the `heading` given isn't in the document (DR-FL-03.2). */
  onMissingHeading?: (fragment: string) => void
  /** Following links through the workspace (KIMP-029). */
  links?: LinkFollowing
  /** Called after the user changes the document (the body after a short pause, or the frontmatter). */
  onChange?: () => void
  /** The current file's images in the workspace (KIMP-013). Without it, paths load as they are. */
  images?: EditorImages
  /**
   * Called with the commands' state when the editor starts and whenever it changes, and with null
   * once the editor is gone: the formatting toolbar's state (KIMP-007).
   */
  onCommandStateChange?: (state: EditorCommandState | null) => void
  /**
   * Called with the outline when the editor starts, after a pause in changes to the document, and
   * when the current section changes; with null once the editor is gone (KIMP-030).
   */
  onOutlineChange?: (state: OutlineState | null) => void
  ref?: Ref<EditorHandle>
}

// The Crepe editor, with the file's frontmatter in a Properties block above it. Frontmatter is
// kept outside Milkdown's document (Milkdown has no frontmatter node), so it's the one piece of
// document content held in React state.
export function Editor({
  markdown = '',
  readOnly = false,
  viewState = null,
  heading = null,
  onMissingHeading,
  links,
  onChange,
  images,
  onCommandStateChange,
  onOutlineChange,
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
  const onCommandStateChangeRef = useRef(onCommandStateChange)
  const onOutlineChangeRef = useRef(onOutlineChange)
  const readyRef = useRef(false)
  // Only the view state and heading given with the document are applied, once, when the editor
  // is ready.
  const initialViewState = useRef(viewState)
  const initialHeading = useRef(heading)
  const onMissingHeadingRef = useRef(onMissingHeading)
  const linksRef = useRef(links)
  useEffect(() => {
    onChangeRef.current = onChange
    onCommandStateChangeRef.current = onCommandStateChange
    onOutlineChangeRef.current = onOutlineChange
    onMissingHeadingRef.current = onMissingHeading
    linksRef.current = links
  }, [onChange, onCommandStateChange, onOutlineChange, onMissingHeading, links])
  useEffect(() => {
    frontmatterRef.current = frontmatter
  }, [frontmatter])

  const propertiesRef = useRef<PropertiesHandle>(null)
  // Find and replace (KIMP-032): one find bar per document, searching the frontmatter and the body.
  const [find] = useState(() => new FindController())
  useEffect(() => {
    find.connect({
      view: () =>
        crepeRef.current && readyRef.current
          ? crepeRef.current.editor.action((ctx) => ctx.get(editorViewCtx) as EditorView)
          : null,
      frontmatter: () => frontmatterRef.current?.yaml ?? null,
      focusFrontmatter: (match) => propertiesRef.current?.select(match.from, match.to),
    })
  }, [find])
  const findState = useSyncExternalStore(find.subscribe, find.getSnapshot)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    // KIMP-030: the outline as last reported, and when the cursor last moved. A scroll right after
    // the cursor moved is the editor bringing the cursor into view, not the user scrolling.
    let outlineState: OutlineState | null = null
    let outlineStarted = false
    let cursorMovedAt = -Infinity
    const reportOutline = (patch: Partial<OutlineState>) => {
      if (crepeRef.current !== crepe || !outlineStarted) return
      const next = { headings: [], current: null, ...outlineState, ...patch }
      if (
        outlineState &&
        next.headings === outlineState.headings &&
        next.current === outlineState.current
      )
        return
      outlineState = next
      onOutlineChangeRef.current?.(next)
    }
    const readHeadings = () =>
      crepe.editor.action(outline()).map(({ text, level }) => ({ text, level }))
    let cursorSection: number | null = null
    const crepe = createEditor({
      root,
      body: split.body,
      images: imagesRef.current && {
        resolve: (src) => imagesRef.current!.resolve(src),
        list: () => imagesRef.current!.list(),
        save: (file, fromClipboard) => imagesRef.current!.save(file, fromClipboard),
      },
      openImageDialog: setImageDialog,
      onCommandStateChange: (state) => {
        if (crepeRef.current === crepe) onCommandStateChangeRef.current?.(state)
      },
      onFindChange: () => {
        if (crepeRef.current === crepe) find.bodyChanged()
      },
      links: linksRef.current && {
        follow: (href) => linksRef.current?.follow(href),
        suggestions: () => linksRef.current?.suggestions() ?? [],
      },
      onCursorSection: (index) => {
        cursorSection = index
        // The cursor's place when the editor starts isn't a move: a scroll right after counts.
        if (outlineStarted) cursorMovedAt = performance.now()
        reportOutline({ current: index })
      },
    })
    crepeRef.current = crepe
    crepe.on((listener) => {
      listener.updated(() => {
        if (crepeRef.current !== crepe) return
        onChangeRef.current?.()
        // DR-OL-01.2: the outline follows the document after a pause in typing.
        reportOutline({ headings: readHeadings() })
      })
    })
    let container: HTMLElement | null = null
    // DR-OL-02.2: scrolling highlights the section at the top of the view.
    const onScroll = () => {
      if (performance.now() - cursorMovedAt < 150 || !container) return
      const view = crepe.editor.action((ctx) => ctx.get(editorViewCtx))
      reportOutline({ current: headingIndexInView(view, container) })
    }
    readyRef.current = false
    const created = crepe.create()
    void created.then(() => {
      if (crepeRef.current !== crepe) return
      readyRef.current = true
      crepe.editor.action((ctx) => {
        const view = ctx.get(editorViewCtx)
        const state = initialViewState.current
        initialViewState.current = null
        if (state) applyViewState(view, state)
        const fragment = initialHeading.current
        initialHeading.current = null
        if (fragment && !scrollToHeading(view, fragment)) onMissingHeadingRef.current?.(fragment)
        container = scrollContainer(view.dom)
        container.addEventListener('scroll', onScroll, { passive: true })
      })
      outlineStarted = true
      reportOutline({ headings: readHeadings(), current: cursorSection })
    })
    return () => {
      container?.removeEventListener('scroll', onScroll)
      crepeRef.current = null
      readyRef.current = false
      onCommandStateChangeRef.current?.(null)
      onOutlineChangeRef.current?.(null)
      void created.then(() => crepe.destroy())
    }
  }, [split, find])

  useEffect(() => {
    crepeRef.current?.setReadonly(readOnly)
  }, [readOnly, split])

  /** Runs `action` on the editor once it's ready; null before then. */
  const withReadyEditor = <T,>(action: (ctx: Ctx) => T): T | null => {
    const crepe = crepeRef.current
    if (!crepe || !readyRef.current) return null
    return crepe.editor.action(action)
  }

  useImperativeHandle(
    ref,
    () => ({
      getMarkdown: () =>
        joinFrontmatter(
          frontmatterRef.current,
          // Until the editor is ready the body can't have been edited.
          crepeRef.current && readyRef.current
            ? keepFileFraming(split.body, crepeRef.current.getMarkdown())
            : split.body,
        ),
      getViewState: () => withReadyEditor((ctx) => readViewState(ctx.get(editorViewCtx))),
      runCommand: (id) => {
        withReadyEditor((ctx) =>
          runEditorCommand(ctx, id, { images: imagesRef.current, openImageDialog: setImageDialog }),
        )
      },
      commandState: () => withReadyEditor(editorCommandState),
      clipboard: (action) => {
        withReadyEditor((ctx) => clipboardCommand(ctx.get(editorViewCtx), action))
      },
      paste: async (plain) => {
        await withReadyEditor((ctx) => pasteFromClipboard(ctx.get(editorViewCtx), plain))
      },
      focus: () => {
        withReadyEditor((ctx) => ctx.get(editorViewCtx).focus())
      },
      openFind: (replace) => find.open(replace),
      findNext: (backward) => find.step(backward),
      scrollToHeading: (fragment) =>
        withReadyEditor((ctx) => scrollToHeading(ctx.get(editorViewCtx), fragment)) ?? false,
      setViewState: (state) => {
        withReadyEditor((ctx) => applyViewState(ctx.get(editorViewCtx), state))
      },
      goToHeading: (index) => {
        withReadyEditor((ctx) => goToHeading(ctx.get(editorViewCtx), index))
      },
    }),
    [split, find],
  )

  return (
    <div className="flex min-h-full flex-col">
      <FindBar controller={find} readOnly={readOnly} />
      {/* The document as a page on the canvas, as Word shows it. */}
      <div className="kimeru-canvas">
        <div className="kimeru-page">
          {frontmatter && (
            <div className="px-24 pt-10">
              <PropertiesBlock
                ref={propertiesRef}
                yaml={frontmatter.yaml}
                readOnly={readOnly}
                findMatch={findState.frontmatterMatch}
                onChange={(yaml) => {
                  const next = withFrontmatterYaml(frontmatter, yaml)
                  frontmatterRef.current = next
                  setFrontmatter(next)
                  onChangeRef.current?.()
                  find.frontmatterChanged()
                }}
              />
            </div>
          )}
          <div ref={rootRef} className="kimeru-editor" data-testid="editor" />
        </div>
      </div>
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

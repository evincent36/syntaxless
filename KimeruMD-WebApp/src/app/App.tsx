import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from 'react'
import { PanelLeftOpen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Editor, type EditorHandle } from '@/modules/document-editing'
import {
  type CreateRequest,
  Explorer,
  FileNotices,
  QuickOpen,
  StartScreen,
  StatusBar,
  useWorkspace,
  WorkspaceProvider,
} from '@/modules/document-management'
import { matchesShortcut, shortcuts } from './shortcuts'

const EXPLORER_WIDTH = { min: 180, max: 600, initial: 280 }

// App shell: explorer (left), editor and status bar. The menu bar, toolbar and outline are added
// by their features.
export function App() {
  const editorRef = useRef<EditorHandle>(null)
  return (
    <WorkspaceProvider editor={editorRef}>
      <Shell editorRef={editorRef} />
    </WorkspaceProvider>
  )
}

function Shell({ editorRef }: { editorRef: React.RefObject<EditorHandle | null> }) {
  const {
    file,
    folder,
    save,
    markEdited,
    canCreateSingleFile,
    newSingleFile,
    canSaveACopy,
    saveACopy,
    images,
  } = useWorkspace()
  const [explorerOpen, setExplorerOpen] = useState(true)
  const [createRequest, setCreateRequest] = useState<CreateRequest | null>(null)
  const [quickOpen, setQuickOpen] = useState(false)
  const [explorerWidth, setExplorerWidth] = useState(EXPLORER_WIDTH.initial)
  const dragStart = useRef<{ x: number; width: number } | null>(null)

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (matchesShortcut(event, shortcuts.save)) {
        // KIMP-003 FR-SV-006: never the browser's "Save page" dialog.
        event.preventDefault()
        void save({ ask: true })
      } else if (matchesShortcut(event, shortcuts.saveACopy)) {
        event.preventDefault()
        if (canSaveACopy) void saveACopy()
      } else if (matchesShortcut(event, shortcuts.quickOpen)) {
        // KIMP-034 DR-QO-01.1: needs a folder; never the browser's Print dialog.
        event.preventDefault()
        if (folder) setQuickOpen(true)
      } else if (matchesShortcut(event, shortcuts.toggleExplorer)) {
        event.preventDefault()
        setCreateRequest(null)
        setExplorerOpen((open) => !open)
      } else if (
        matchesShortcut(event, shortcuts.newFile) ||
        matchesShortcut(event, shortcuts.newFolder)
      ) {
        event.preventDefault()
        const kind = event.shiftKey ? 'folder' : 'file'
        if (folder) {
          // The name is typed in the explorer, so it opens if collapsed.
          setExplorerOpen(true)
          setCreateRequest({ kind })
        } else if (kind === 'file' && canCreateSingleFile) {
          void newSingleFile()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown, { capture: true })
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true })
  }, [save, folder, canCreateSingleFile, newSingleFile, canSaveACopy, saveACopy])

  const clampWidth = (width: number) =>
    Math.min(EXPLORER_WIDTH.max, Math.max(EXPLORER_WIDTH.min, width))

  const onResizeStart = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture?.(event.pointerId)
    dragStart.current = { x: event.clientX, width: explorerWidth }
  }
  const onResizeMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragStart.current) return
    setExplorerWidth(clampWidth(dragStart.current.width + event.clientX - dragStart.current.x))
  }
  const onResizeKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') setExplorerWidth((width) => clampWidth(width - 16))
    else if (event.key === 'ArrowRight') setExplorerWidth((width) => clampWidth(width + 16))
  }

  return (
    <div className="flex h-screen flex-col bg-background text-foreground">
      <div className="flex min-h-0 flex-1">
        {explorerOpen ? (
          <>
            <div style={{ width: explorerWidth }} className="h-full shrink-0">
              <Explorer
                createRequest={createRequest}
                onCollapse={() => {
                  setCreateRequest(null)
                  setExplorerOpen(false)
                }}
              />
            </div>
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize explorer"
              aria-valuenow={explorerWidth}
              aria-valuemin={EXPLORER_WIDTH.min}
              aria-valuemax={EXPLORER_WIDTH.max}
              tabIndex={0}
              onPointerDown={onResizeStart}
              onPointerMove={onResizeMove}
              onPointerUp={() => (dragStart.current = null)}
              onKeyDown={onResizeKey}
              className="w-1 shrink-0 cursor-col-resize border-l bg-transparent hover:bg-ring/40 focus-visible:bg-ring/40"
            />
          </>
        ) : (
          <div className="flex shrink-0 flex-col items-center border-r bg-sidebar p-1">
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Show explorer"
              title={`Show explorer (${shortcuts.toggleExplorer.label})`}
              onClick={() => setExplorerOpen(true)}
            >
              <PanelLeftOpen />
            </Button>
          </div>
        )}
        <main className="min-w-0 flex-1 overflow-auto">
          <FileNotices />
          {file ? (
            <Editor
              key={file.loadId}
              ref={editorRef}
              markdown={file.loadedText}
              viewState={file.viewState}
              readOnly={file.notUtf8}
              onChange={markEdited}
              images={images}
            />
          ) : folder ? (
            <p className="p-8 text-sm text-muted-foreground">Select a file in the explorer.</p>
          ) : (
            <StartScreen />
          )}
        </main>
      </div>
      <StatusBar />
      {folder && <QuickOpen open={quickOpen} onOpenChange={setQuickOpen} />}
    </div>
  )
}

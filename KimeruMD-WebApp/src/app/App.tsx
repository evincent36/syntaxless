import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from 'react'
import { PanelLeftOpen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Editor,
  type EditorCommandState,
  type EditorHandle,
  FormattingToolbar,
} from '@/modules/document-editing'
import { matchesShortcut, shortcutLabel } from '@/lib/shortcut'
import {
  EXPLORER_WIDTH,
  type ExplorerRequest,
  Explorer,
  FileNotices,
  QuickOpen,
  StartScreen,
  StatusBar,
  useWorkspace,
  WorkspaceProvider,
} from '@/modules/document-management'
import { AppMenu } from './app-menu'
import { AboutDialog, ShortcutsDialog } from './help-dialogs'
import { shortcuts } from './shortcuts'
import { useTheme } from './theme'

// App shell: menu bar, formatting toolbar, explorer (left), editor and status bar. The outline is
// added by its feature.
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
    canOpenFolder,
    openFolder,
    images,
    restoredLayout,
    rememberLayout,
  } = useWorkspace()
  const { preference: theme, setPreference: setTheme } = useTheme()
  const [explorerOpen, setExplorerOpenState] = useState(true)
  const [explorerRequest, setExplorerRequest] = useState<ExplorerRequest | null>(null)
  const [quickOpen, setQuickOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  // The editor's command state, for the formatting toolbar (KIMP-007); null with no file open.
  const [commandState, setCommandState] = useState<EditorCommandState | null>(null)
  const menuBarRef = useRef<HTMLDivElement>(null)
  const [explorerWidth, setExplorerWidth] = useState(EXPLORER_WIDTH.initial)
  const dragStart = useRef<{ x: number; width: number } | null>(null)

  // KIMP-039: a restored workspace brings back the explorer's open state and width, and changes
  // to them are remembered.
  const [appliedLayout, setAppliedLayout] = useState(restoredLayout)
  if (restoredLayout !== appliedLayout) {
    setAppliedLayout(restoredLayout)
    if (restoredLayout) {
      setExplorerOpenState(restoredLayout.open)
      setExplorerWidth(restoredLayout.width)
    }
  }
  const setExplorerOpen = (open: boolean) => {
    setExplorerOpenState(open)
    rememberLayout({ open })
  }

  /** New file or folder, Rename or Delete, done in the explorer, which opens if collapsed. */
  const requestInExplorer = (request: ExplorerRequest) => {
    setExplorerOpen(true)
    setExplorerRequest(request)
  }

  const newItem = (kind: 'file' | 'folder') => {
    if (folder) requestInExplorer({ kind })
    else if (kind === 'file' && canCreateSingleFile) void newSingleFile()
  }

  const toggleExplorer = () => {
    setExplorerRequest(null)
    setExplorerOpen(!explorerOpen)
  }

  useEffect(() => {
    /** Gives the menu bar the focus (KIMP-006 DR-MN-02.1), or takes it back if it has it. */
    const toggleMenuBarFocus = () => {
      const bar = menuBarRef.current
      if (!bar) return
      if (bar.contains(document.activeElement)) {
        if (editorRef.current) editorRef.current.focus()
        else (document.activeElement as HTMLElement).blur()
      } else {
        bar.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
      }
    }
    // `Alt` pressed and released with no other key focuses the menu bar, as on Windows. Its
    // default (the browser's own menu, in some setups) is prevented on release.
    let altAlone = false

    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      altAlone = event.key === 'Alt' && !event.ctrlKey && !event.shiftKey && !event.metaKey
      if (matchesShortcut(event, shortcuts.focusMenuBar)) {
        event.preventDefault()
        toggleMenuBarFocus()
      } else if (matchesShortcut(event, shortcuts.keyboardShortcuts)) {
        event.preventDefault()
        setShortcutsOpen(true)
      } else if (matchesShortcut(event, shortcuts.openFolder)) {
        // KIMP-017 DR-KS-02.1: never the browser's Open file dialog.
        event.preventDefault()
        if (canOpenFolder) void openFolder()
      } else if (matchesShortcut(event, shortcuts.save)) {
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
        toggleExplorer()
      } else if (matchesShortcut(event, shortcuts.newFile)) {
        event.preventDefault()
        newItem('file')
      } else if (matchesShortcut(event, shortcuts.newFolder)) {
        event.preventDefault()
        newItem('folder')
      } else if (
        editorRef.current &&
        (matchesShortcut(event, shortcuts.find) || matchesShortcut(event, shortcuts.replace))
      ) {
        // KIMP-032: KimeruMD's find bar, never the browser's find or its History page, and not a
        // code block's own CodeMirror search panel.
        event.preventDefault()
        event.stopPropagation()
        editorRef.current.openFind(matchesShortcut(event, shortcuts.replace))
      } else if (
        editorRef.current &&
        (matchesShortcut(event, shortcuts.findNext) ||
          matchesShortcut(event, shortcuts.findPrevious))
      ) {
        event.preventDefault()
        event.stopPropagation()
        editorRef.current.findNext(matchesShortcut(event, shortcuts.findPrevious))
      }
    }
    const onKeyUp = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Alt' || !altAlone) return
      altAlone = false
      event.preventDefault()
      toggleMenuBarFocus()
    }
    // A click between pressing and releasing Alt isn't Alt on its own.
    const onPointerDown = () => (altAlone = false)
    window.addEventListener('keydown', onKeyDown, { capture: true })
    window.addEventListener('keyup', onKeyUp, { capture: true })
    window.addEventListener('pointerdown', onPointerDown, { capture: true })
    return () => {
      window.removeEventListener('keydown', onKeyDown, { capture: true })
      window.removeEventListener('keyup', onKeyUp, { capture: true })
      window.removeEventListener('pointerdown', onPointerDown, { capture: true })
    }
  })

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
  const onResizeEnd = () => {
    if (!dragStart.current) return
    dragStart.current = null
    rememberLayout({ width: explorerWidth })
  }
  const onResizeKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === 'ArrowLeft' ? -16 : event.key === 'ArrowRight' ? 16 : 0
    if (!step) return
    const width = clampWidth(explorerWidth + step)
    setExplorerWidth(width)
    rememberLayout({ width })
  }

  return (
    <div className="flex h-screen flex-col bg-background text-foreground">
      <AppMenu
        editorRef={editorRef}
        menuBarRef={menuBarRef}
        explorerOpen={explorerOpen}
        onToggleExplorer={toggleExplorer}
        onExplorerRequest={requestInExplorer}
        onQuickOpen={() => setQuickOpen(true)}
        onShowShortcuts={() => setShortcutsOpen(true)}
        onShowAbout={() => setAboutOpen(true)}
        theme={theme}
        onThemeChange={setTheme}
      />
      <FormattingToolbar
        state={file ? commandState : null}
        onRun={(id) => editorRef.current?.runCommand(id)}
      />
      <div className="flex min-h-0 flex-1">
        {explorerOpen ? (
          <>
            <div style={{ width: explorerWidth }} className="h-full shrink-0">
              <Explorer
                request={explorerRequest}
                onCollapse={() => {
                  setExplorerRequest(null)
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
              onPointerUp={onResizeEnd}
              onPointerCancel={onResizeEnd}
              onKeyDown={onResizeKey}
              className="relative w-px shrink-0 cursor-col-resize bg-border outline-none before:absolute before:inset-y-0 before:-right-1 before:-left-1 before:content-[''] hover:bg-ring focus-visible:bg-ring"
            />
          </>
        ) : (
          <div className="flex shrink-0 flex-col items-center border-r bg-sidebar p-1.5">
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Show explorer"
              title={`Show explorer (${shortcutLabel(shortcuts.toggleExplorer)})`}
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
              onCommandStateChange={setCommandState}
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
      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      <AboutDialog open={aboutOpen} onOpenChange={setAboutOpen} />
    </div>
  )
}

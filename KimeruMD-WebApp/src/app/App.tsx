import {
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { PanelLeftOpen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Editor,
  type EditorCommandState,
  type EditorHandle,
  FormattingToolbar,
} from '@/modules/document-editing'
import { matchesShortcut, shortcutLabel } from '@/lib/shortcut'
import { cn } from '@/lib/utils'
import {
  EXPLORER_WIDTH,
  type ExplorerRequest,
  Explorer,
  FileNotices,
  linkSuggestions,
  NavigationButtons,
  QuickOpen,
  StartScreen,
  StatusBar,
  type TabCloseRequest,
  TabStrip,
  tabElementId,
  tabPanelId,
  useWorkspace,
  WorkspaceProvider,
} from '@/modules/document-management'
import { AppMenu } from './app-menu'
import { AboutDialog, ShortcutsDialog } from './help-dialogs'
import { shortcuts } from './shortcuts'
import { useTheme } from './theme'

// App shell: menu bar, formatting toolbar, explorer (left), the tabs with their editors, and the
// status bar. The outline is added by its feature.
export function App() {
  // Each open tab's editor, by tab id (KIMP-040).
  const editors = useRef(new Map<number, EditorHandle>())
  return (
    <WorkspaceProvider editors={editors}>
      <Shell editors={editors} />
    </WorkspaceProvider>
  )
}

function Shell({ editors }: { editors: RefObject<Map<number, EditorHandle>> }) {
  const {
    file,
    folder,
    tree,
    tabs,
    activeTabId,
    activeTab,
    activateNextTab,
    save,
    markEdited,
    canCreateSingleFile,
    newSingleFile,
    canSaveACopy,
    saveACopy,
    canOpenFolder,
    openFolder,
    imagesFor,
    restoredLayout,
    rememberLayout,
    followLink,
    showInfo,
    goBack,
    goForward,
  } = useWorkspace()
  // The active tab's editor: what the menu, the toolbar and the shortcuts act on (DR-TS-01.2).
  const editorRef = useMemo<RefObject<EditorHandle | null>>(
    () => ({
      get current() {
        const id = activeTab()
        return id === null ? null : (editors.current.get(id) ?? null)
      },
    }),
    [activeTab, editors],
  )
  const [closeRequest, setCloseRequest] = useState<TabCloseRequest | null>(null)
  const { preference: theme, setPreference: setTheme } = useTheme()
  const [explorerOpen, setExplorerOpenState] = useState(true)
  const [explorerRequest, setExplorerRequest] = useState<ExplorerRequest | null>(null)
  const [quickOpen, setQuickOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  // Each tab editor's command state, for the formatting toolbar (KIMP-007).
  const [commandStates, setCommandStates] = useState<
    Record<number, EditorCommandState | null | undefined>
  >({})
  const commandState = activeTabId === null ? null : (commandStates[activeTabId] ?? null)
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

  /** File > Close tab and Alt+W (DR-TS-03.1). */
  const closeActiveTab = () => {
    const id = activeTab()
    if (id !== null) setCloseRequest({ ids: [id] })
  }

  /** View > Next and Previous tab (DR-TS-01.3); the keyboard goes to the tab's editor. */
  const switchTab = (step: 1 | -1) =>
    void activateNextTab(step).then(() => editorRef.current?.focus())

  /**
   * KIMP-029: follows a link in the active tab's file. A folder without a README is selected in
   * the explorer; otherwise the keyboard goes back to the editor, which may be another tab's.
   */
  const follow = (href: string) =>
    void followLink(href).then((folderPath) => {
      if (folderPath !== null) requestInExplorer({ kind: 'reveal', path: folderPath })
      else editorRef.current?.focus()
    })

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
      } else if (matchesShortcut(event, shortcuts.closeTab)) {
        event.preventDefault()
        closeActiveTab()
      } else if (matchesShortcut(event, shortcuts.nextTab)) {
        event.preventDefault()
        switchTab(1)
      } else if (matchesShortcut(event, shortcuts.previousTab)) {
        event.preventDefault()
        switchTab(-1)
      } else if (matchesShortcut(event, shortcuts.goBack)) {
        // KIMP-035 DR-NV-02.1, DR-NV-02.4: KimeruMD's Back, which stops at the first entry,
        // instead of the browser's, which would leave the page.
        event.preventDefault()
        goBack()
      } else if (matchesShortcut(event, shortcuts.goForward)) {
        event.preventDefault()
        goForward()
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
        onCloseTab={closeActiveTab}
        onSwitchTab={switchTab}
        onShowShortcuts={() => setShortcutsOpen(true)}
        onShowAbout={() => setAboutOpen(true)}
        theme={theme}
        onThemeChange={setTheme}
      />
      <FormattingToolbar
        state={file ? commandState : null}
        onRun={(id) => editorRef.current?.runCommand(id)}
        leading={folder && <NavigationButtons />}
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
        <main className="flex min-w-0 flex-1 flex-col">
          <TabStrip request={closeRequest} onClickActivated={() => editorRef.current?.focus()} />
          <FileNotices />
          <div className="relative min-h-0 flex-1">
            {/* Each loaded tab keeps its editor; the others are hidden, keeping their scroll
                position (DR-TS-01.1). Sorted by id, so reordering tabs never moves an editor. */}
            {[...tabs]
              .sort((a, b) => a.id - b.id)
              .map(({ id, file: tabFile }) => {
                if (!tabFile) return null
                const active = id === activeTabId
                return (
                  <div
                    key={tabFile.loadId}
                    id={tabPanelId(id)}
                    role="tabpanel"
                    aria-labelledby={tabElementId(id)}
                    data-active={active || undefined}
                    inert={!active}
                    className={cn('absolute inset-0 overflow-auto', !active && 'invisible')}
                  >
                    <Editor
                      ref={(handle) => {
                        if (!handle) return
                        editors.current.set(id, handle)
                        return () => {
                          if (editors.current.get(id) === handle) editors.current.delete(id)
                        }
                      }}
                      markdown={tabFile.loadedText}
                      viewState={tabFile.viewState}
                      heading={tabFile.heading}
                      onMissingHeading={(fragment) =>
                        showInfo(`Not found: ${tabFile.path}#${fragment}`)
                      }
                      links={{
                        follow,
                        suggestions: () => (folder ? linkSuggestions(tree, tabFile.path) : []),
                      }}
                      readOnly={tabFile.notUtf8}
                      onChange={() => markEdited(id)}
                      images={imagesFor(tabFile.path)}
                      onCommandStateChange={(state) =>
                        setCommandStates((states) => ({ ...states, [id]: state }))
                      }
                    />
                  </div>
                )
              })}
            {activeTabId === null && (
              <div className="absolute inset-0 overflow-auto">
                {folder ? (
                  <p className="p-8 text-sm text-muted-foreground">
                    Select a file in the explorer.
                  </p>
                ) : (
                  <StartScreen />
                )}
              </div>
            )}
          </div>
        </main>
      </div>
      <StatusBar />
      {folder && <QuickOpen open={quickOpen} onOpenChange={setQuickOpen} />}
      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      <AboutDialog open={aboutOpen} onOpenChange={setAboutOpen} />
    </div>
  )
}

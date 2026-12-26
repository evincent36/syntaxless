import { type RefObject, useEffect, useMemo, useRef, useState } from 'react'
import { FolderTree, TableOfContents } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Editor,
  type EditorCommandState,
  type EditorHandle,
  FormattingToolbar,
  OUTLINE_WIDTH,
  OutlinePanel,
  type OutlineState,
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
import { PanelResizer } from './panel-resizer'
import { shortcuts } from './shortcuts'
import { useTheme } from './theme'

// App shell: menu bar, formatting toolbar, explorer (left), the tabs with their editors, the
// outline (right) and the status bar.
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
    folderReadOnly,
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
  // Each tab editor's outline (KIMP-030); the panel shows the active tab's.
  const [outlines, setOutlines] = useState<Record<number, OutlineState | null | undefined>>({})
  const outline = activeTabId === null ? null : (outlines[activeTabId] ?? null)
  const menuBarRef = useRef<HTMLDivElement>(null)
  const [explorerWidth, setExplorerWidth] = useState(EXPLORER_WIDTH.initial)
  const [outlineLayout, setOutlineLayout] = useState({ open: true, width: OUTLINE_WIDTH.initial })

  // KIMP-039: a restored workspace brings back the explorer's and the outline's open state and
  // width (KIMP-030 DR-OL-03.2), and changes to them are remembered.
  const [appliedLayout, setAppliedLayout] = useState(restoredLayout)
  if (restoredLayout !== appliedLayout) {
    setAppliedLayout(restoredLayout)
    if (restoredLayout) {
      setExplorerOpenState(restoredLayout.open)
      setExplorerWidth(restoredLayout.width)
      if (restoredLayout.outline) setOutlineLayout(restoredLayout.outline)
    }
  }
  const setExplorerOpen = (open: boolean) => {
    setExplorerOpenState(open)
    rememberLayout({ open })
  }
  const changeOutlineLayout = (patch: Partial<typeof outlineLayout>, remember = true) => {
    const next = { ...outlineLayout, ...patch }
    setOutlineLayout(next)
    if (remember) rememberLayout({ outline: next })
  }
  const toggleOutline = () => changeOutlineLayout({ open: !outlineLayout.open })

  /** New file or folder, Rename or Delete, done in the explorer, which opens if collapsed. */
  const requestInExplorer = (request: ExplorerRequest) => {
    setExplorerOpen(true)
    setExplorerRequest(request)
  }

  const newItem = (kind: 'file' | 'folder') => {
    if (folderReadOnly) return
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
        // KIMP-035 DR-NV-02.1, DR-NV-02.4: Syntaxless's Back, which stops at the first entry,
        // instead of the browser's, which would leave the page.
        event.preventDefault()
        goBack()
      } else if (matchesShortcut(event, shortcuts.goForward)) {
        event.preventDefault()
        goForward()
      } else if (matchesShortcut(event, shortcuts.toggleExplorer)) {
        event.preventDefault()
        toggleExplorer()
      } else if (matchesShortcut(event, shortcuts.toggleOutline)) {
        event.preventDefault()
        toggleOutline()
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
        // KIMP-032: Syntaxless's find bar, never the browser's find or its History page, and not a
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

  return (
    <div className="flex h-screen flex-col bg-background text-foreground">
      <AppMenu
        editorRef={editorRef}
        menuBarRef={menuBarRef}
        explorerOpen={explorerOpen}
        onToggleExplorer={toggleExplorer}
        outlineOpen={outlineLayout.open}
        onToggleOutline={toggleOutline}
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
            <PanelResizer
              label="Resize explorer"
              width={explorerWidth}
              min={EXPLORER_WIDTH.min}
              max={EXPLORER_WIDTH.max}
              side="left"
              onResize={setExplorerWidth}
              onCommit={(width) => rememberLayout({ width })}
            />
          </>
        ) : (
          <div className="flex shrink-0 flex-col items-center border-r bg-pane p-1.5">
            {/* Like the explorer's close button: a thin icon in a square that greys on hover. */}
            <Button
              variant="ghost"
              size="icon"
              aria-label="Show explorer"
              title={`Show explorer (${shortcutLabel(shortcuts.toggleExplorer)})`}
              onClick={() => setExplorerOpen(true)}
              className="size-8 rounded-[2px] text-foreground/80 hover:bg-accent hover:text-foreground"
            >
              <FolderTree strokeWidth={1.5} className="size-5" />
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
                    className={cn(
                      // The app restores the scroll position itself (FR-NV-001): the browser's
                      // scroll anchoring would move it as the page is laid out.
                      'absolute inset-0 overflow-auto bg-canvas [overflow-anchor:none]',
                      !active && 'invisible',
                    )}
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
                      readOnly={tabFile.readOnly}
                      onChange={() => markEdited(id)}
                      images={imagesFor(tabFile.path)}
                      onCommandStateChange={(state) =>
                        setCommandStates((states) => ({ ...states, [id]: state }))
                      }
                      onOutlineChange={(state) =>
                        setOutlines((states) => ({ ...states, [id]: state }))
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
        {outlineLayout.open ? (
          <>
            <PanelResizer
              label="Resize outline"
              width={outlineLayout.width}
              min={OUTLINE_WIDTH.min}
              max={OUTLINE_WIDTH.max}
              side="right"
              onResize={(width) => changeOutlineLayout({ width }, false)}
              onCommit={(width) => changeOutlineLayout({ width })}
            />
            <div style={{ width: outlineLayout.width }} className="h-full shrink-0">
              <OutlinePanel
                outline={outline}
                onSelect={(index) => editorRef.current?.goToHeading(index)}
                onCollapse={() => changeOutlineLayout({ open: false })}
                collapseTitle={`Collapse outline (${shortcutLabel(shortcuts.toggleOutline)})`}
              />
            </div>
          </>
        ) : (
          <div className="flex shrink-0 flex-col items-center border-l bg-pane p-1.5">
            {/* Like the outline's close button: a thin icon in a square that greys on hover. */}
            <Button
              variant="ghost"
              size="icon"
              aria-label="Show outline"
              title={`Show outline (${shortcutLabel(shortcuts.toggleOutline)})`}
              onClick={() => changeOutlineLayout({ open: true })}
              className="size-8 rounded-[2px] text-foreground/80 hover:bg-accent hover:text-foreground"
            >
              <TableOfContents strokeWidth={1.5} className="size-5" />
            </Button>
          </div>
        )}
      </div>
      <StatusBar />
      {folder && <QuickOpen open={quickOpen} onOpenChange={setQuickOpen} />}
      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      <AboutDialog open={aboutOpen} onOpenChange={setAboutOpen} />
    </div>
  )
}

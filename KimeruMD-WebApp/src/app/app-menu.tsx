import { type ReactNode, type RefObject, useRef, useState } from 'react'
import {
  Menubar,
  MenubarCheckboxItem,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarRadioGroup,
  MenubarRadioItem,
  MenubarSeparator,
  MenubarShortcut,
  MenubarSub,
  MenubarSubContent,
  MenubarSubTrigger,
  MenubarTrigger,
} from '@/components/ui/menubar'
import { shortcutLabel } from '@/lib/shortcut'
import type { EditorCommandId, EditorCommandState, EditorHandle } from '@/modules/document-editing'
import { type ExplorerRequest, useWorkspace } from '@/modules/document-management'
import { type ShortcutName, shortcuts } from './shortcuts'
import { type ThemePreference, themePreferences } from './theme'

// The menus look like Word's ribbon tabs: plain text, a light hover, and a blue underline under
// the open one.
const RIBBON_TAB =
  'relative h-8 rounded-[4px] px-2.5 py-0 text-[15px] font-normal hover:bg-accent aria-expanded:bg-transparent aria-expanded:hover:bg-accent after:absolute after:inset-x-2.5 after:bottom-0.5 after:h-[3px] after:rounded-full after:bg-primary after:opacity-0 aria-expanded:after:opacity-100'
const themeLabels: Record<ThemePreference, string> = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
}

interface AppMenuProps {
  editorRef: RefObject<EditorHandle | null>
  menuBarRef: RefObject<HTMLDivElement | null>
  explorerOpen: boolean
  onToggleExplorer: () => void
  outlineOpen: boolean
  onToggleOutline: () => void
  /** New file or folder, Rename or Delete: done in the explorer, which opens if collapsed. */
  onExplorerRequest: (request: ExplorerRequest) => void
  onQuickOpen: () => void
  /** File > Close tab: closes the active tab, asking if it can't be saved (KIMP-040). */
  onCloseTab: () => void
  /** View > Next tab (1) and Previous tab (-1). */
  onSwitchTab: (step: 1 | -1) => void
  onShowShortcuts: () => void
  onShowAbout: () => void
  /** The theme choice, shown and changed in View > Theme (KIMP-038). */
  theme: ThemePreference
  onThemeChange: (theme: ThemePreference) => void
}

/** What a menu item does: an editor command, or one of the app's and workspace's actions. */
type MenuAction =
  | { editor: EditorCommandId }
  | {
      app:
        | 'newFile'
        | 'newFolder'
        | 'openFolder'
        | 'openReadOnlyFolder'
        | 'openFile'
        | 'quickOpen'
        | 'close'
        | 'closeTab'
        | 'nextTab'
        | 'previousTab'
        | 'goBack'
        | 'goForward'
        | 'save'
        | 'saveACopy'
        | 'rename'
        | 'delete'
        | 'cut'
        | 'copy'
        | 'paste'
        | 'pastePlainText'
        | 'find'
        | 'replace'
        | 'toggleExplorer'
        | 'toggleOutline'
        | 'keyboardShortcuts'
        | 'about'
        | 'focusEditor'
    }

const canReadClipboard = () => typeof navigator !== 'undefined' && !!navigator.clipboard?.read

interface ItemProps {
  label: string
  action: MenuAction
  shortcut?: ShortcutName
  enabled?: boolean
  /** A toggle's state: the item shows a check mark when it's on. */
  checked?: boolean
  onChoose: (action: MenuAction) => void
}

function Item({ label, action, shortcut, enabled = true, checked, onChoose }: ItemProps) {
  const props = { disabled: !enabled, onSelect: () => onChoose(action) }
  const content = (
    <>
      {label}
      {shortcut && <MenubarShortcut>{shortcutLabel(shortcuts[shortcut])}</MenubarShortcut>}
    </>
  )
  return checked === undefined ? (
    <MenubarItem {...props}>{content}</MenubarItem>
  ) : (
    <MenubarCheckboxItem {...props} checked={checked}>
      {content}
    </MenubarCheckboxItem>
  )
}

// The menu bar (KIMP-006): File, Edit, Format, Insert, View and Help. Each item runs a command
// defined elsewhere (DR-MN-01.3): the workspace's, the editor's through its handle, or the app
// shell's. Its shortcut comes from the shortcut map; its enabled and checked state is read when a
// menu opens (FR-MN-007). The chosen action runs once the menu has closed, so the focus can go
// where the action needs it: the editor, by default.
export function AppMenu({
  editorRef,
  menuBarRef,
  explorerOpen,
  onToggleExplorer,
  outlineOpen,
  onToggleOutline,
  onExplorerRequest,
  onQuickOpen,
  onCloseTab,
  onSwitchTab,
  onShowShortcuts,
  onShowAbout,
  theme,
  onThemeChange,
}: AppMenuProps) {
  const workspace = useWorkspace()
  const { file, folder, folderReadOnly, tabs } = workspace
  const [editor, setEditor] = useState<EditorCommandState | null>(null)
  const uploadRef = useRef<HTMLInputElement>(null)
  const chosen = useRef<MenuAction | null>(null)

  const choose = (action: MenuAction) => {
    chosen.current = action
  }

  const focusEditor = () => {
    if (editorRef.current) editorRef.current.focus()
    else (document.activeElement as HTMLElement | null)?.blur()
  }

  const perform = (action: MenuAction) => {
    if ('editor' in action) {
      editorRef.current?.runCommand(action.editor)
      return
    }
    const handle = editorRef.current
    switch (action.app) {
      case 'newFile':
        return folder ? onExplorerRequest({ kind: 'file' }) : void workspace.newSingleFile()
      case 'newFolder':
        return onExplorerRequest({ kind: 'folder' })
      case 'openFolder':
        return void workspace.openFolder()
      case 'openReadOnlyFolder':
        return void workspace.openReadOnlyFolder()
      case 'openFile':
        return workspace.canPickFile ? void workspace.openFile() : uploadRef.current?.click()
      case 'quickOpen':
        return onQuickOpen()
      case 'close':
        return void workspace.closeWorkspace()
      case 'closeTab':
        return onCloseTab()
      case 'nextTab':
        return onSwitchTab(1)
      case 'previousTab':
        return onSwitchTab(-1)
      case 'goBack':
        return workspace.goBack()
      case 'goForward':
        return workspace.goForward()
      case 'save':
        focusEditor()
        return void workspace.save({ ask: true })
      case 'saveACopy':
        return void workspace.saveACopy()
      case 'rename':
        return file && onExplorerRequest({ kind: 'rename', path: file.path })
      case 'delete':
        return file && onExplorerRequest({ kind: 'delete', path: file.path })
      case 'cut':
      case 'copy':
        return handle?.clipboard(action.app)
      case 'paste':
      case 'pastePlainText':
        return void handle?.paste(action.app === 'pastePlainText')
      case 'find':
      case 'replace':
        return handle?.openFind(action.app === 'replace')
      case 'toggleExplorer':
        return onToggleExplorer()
      case 'toggleOutline':
        return onToggleOutline()
      case 'keyboardShortcuts':
        return onShowShortcuts()
      case 'about':
        return onShowAbout()
      case 'focusEditor':
        return focusEditor()
    }
  }

  const onCloseAutoFocus = (event: Event) => {
    const action = chosen.current
    if (!action) return
    chosen.current = null
    event.preventDefault()
    perform(action)
  }

  const readOnly = !!file?.readOnly
  const inFolder = !!(folder && !folderReadOnly && file?.handle)
  const canPaste = !!editor && !readOnly && canReadClipboard()

  /** An item for an editor command, enabled and checked as the editor says. */
  const command = (label: string, id: EditorCommandId, shortcut?: ShortcutName) => (
    <Item
      label={label}
      action={{ editor: id }}
      shortcut={shortcut}
      enabled={!!editor?.enabled[id]}
      checked={editor?.active[id]}
      onChoose={choose}
    />
  )
  const app = (
    label: string,
    action: Extract<MenuAction, { app: string }>['app'],
    options: { shortcut?: ShortcutName; enabled?: boolean; checked?: boolean } = {},
  ) => <Item label={label} action={{ app: action }} onChoose={choose} {...options} />

  const content = (children: ReactNode) => (
    <MenubarContent
      className="min-w-56"
      onCloseAutoFocus={onCloseAutoFocus}
      // Escape closes the menu and gives the focus back to the editor (DR-MN-02.1).
      onEscapeKeyDown={() => choose({ app: 'focusEditor' })}
    >
      {children}
    </MenubarContent>
  )

  return (
    <>
      <Menubar
        ref={menuBarRef}
        aria-label="Menu bar"
        className="h-10 gap-1 rounded-none border-0 bg-sidebar px-1.5 shadow-none"
        onValueChange={(value) => {
          if (value) setEditor(editorRef.current?.commandState() ?? null)
        }}
        onKeyDown={(event) => {
          // Escape on the bar itself, with no menu open, also gives the focus back.
          const target = event.target as HTMLElement
          if (event.key === 'Escape' && target.getAttribute('aria-expanded') !== 'true') {
            focusEditor()
          }
        }}
      >
        <MenubarMenu value="file">
          <MenubarTrigger className={RIBBON_TAB}>File</MenubarTrigger>
          {content(
            <>
              {app('New file', 'newFile', {
                shortcut: 'newFile',
                enabled: folder ? !folderReadOnly : workspace.canCreateSingleFile,
              })}
              {app('New folder', 'newFolder', {
                shortcut: 'newFolder',
                enabled: !!folder && !folderReadOnly,
              })}
              <MenubarSeparator />
              {app('Open folder…', 'openFolder', {
                shortcut: 'openFolder',
                enabled: workspace.canOpenFolder,
              })}
              {app('Open read-only folder…', 'openReadOnlyFolder', {
                enabled: workspace.canOpenReadOnlyFolder,
              })}
              {app('Open file…', 'openFile')}
              {app('Quick open…', 'quickOpen', { shortcut: 'quickOpen', enabled: !!folder })}
              {app('Close tab', 'closeTab', { shortcut: 'closeTab', enabled: tabs.length > 0 })}
              {app(folder || !file ? 'Close folder' : 'Close file', 'close', {
                enabled: !!folder || !!file,
              })}
              <MenubarSeparator />
              {app('Save', 'save', { shortcut: 'save', enabled: !!file && !readOnly })}
              {app('Save a copy…', 'saveACopy', {
                shortcut: 'saveACopy',
                enabled: workspace.canSaveACopy,
              })}
              <MenubarSeparator />
              {app('Rename', 'rename', { shortcut: 'rename', enabled: inFolder })}
              {app('Delete', 'delete', { shortcut: 'delete', enabled: inFolder })}
            </>,
          )}
        </MenubarMenu>

        <MenubarMenu value="edit">
          <MenubarTrigger className={RIBBON_TAB}>Edit</MenubarTrigger>
          {content(
            <>
              {command('Undo', 'undo', 'undo')}
              {command('Redo', 'redo', 'redo')}
              <MenubarSeparator />
              {app('Cut', 'cut', { shortcut: 'cut', enabled: !!editor && !readOnly })}
              {app('Copy', 'copy', { shortcut: 'copy', enabled: !!editor })}
              {app('Paste', 'paste', { shortcut: 'paste', enabled: canPaste })}
              {app('Paste as plain text', 'pastePlainText', {
                shortcut: 'pastePlainText',
                enabled: canPaste,
              })}
              <MenubarSeparator />
              {command('Select all', 'selectAll', 'selectAll')}
              <MenubarSeparator />
              {command('Delete block', 'deleteBlock', 'deleteBlock')}
              <MenubarSeparator />
              {app('Find', 'find', { shortcut: 'find', enabled: !!editor })}
              {app('Replace', 'replace', { shortcut: 'replace', enabled: !!editor })}
            </>,
          )}
        </MenubarMenu>

        <MenubarMenu value="format">
          <MenubarTrigger className={RIBBON_TAB}>Format</MenubarTrigger>
          {content(
            <>
              {command('Bold', 'bold', 'bold')}
              {command('Italic', 'italic', 'italic')}
              {command('Strikethrough', 'strikethrough', 'strikethrough')}
              {command('Inline code', 'inlineCode', 'inlineCode')}
              <MenubarSeparator />
              {command('Paragraph', 'paragraph', 'paragraph')}
              {command('Heading 1', 'heading1', 'heading1')}
              {command('Heading 2', 'heading2', 'heading2')}
              {command('Heading 3', 'heading3', 'heading3')}
              {command('Heading 4', 'heading4', 'heading4')}
              {command('Heading 5', 'heading5', 'heading5')}
              {command('Heading 6', 'heading6', 'heading6')}
              <MenubarSeparator />
              {command('Blockquote', 'blockquote', 'blockquote')}
            </>,
          )}
        </MenubarMenu>

        <MenubarMenu value="insert">
          <MenubarTrigger className={RIBBON_TAB}>Insert</MenubarTrigger>
          {content(
            <>
              {command('Link…', 'link', 'link')}
              {command('Image…', 'image')}
              {command('Table', 'table')}
              {command('Code block', 'codeBlock', 'codeBlock')}
              {command('Horizontal rule', 'horizontalRule')}
              <MenubarSeparator />
              {command('Bulleted list', 'bulletList', 'bulletList')}
              {command('Numbered list', 'orderedList', 'orderedList')}
              {command('Task list', 'taskList', 'taskList')}
            </>,
          )}
        </MenubarMenu>

        <MenubarMenu value="view">
          <MenubarTrigger className={RIBBON_TAB}>View</MenubarTrigger>
          {content(
            <>
              {app('Explorer', 'toggleExplorer', {
                shortcut: 'toggleExplorer',
                checked: explorerOpen,
              })}
              {app('Outline', 'toggleOutline', {
                shortcut: 'toggleOutline',
                checked: outlineOpen,
              })}
              <MenubarSeparator />
              {app('Next tab', 'nextTab', { shortcut: 'nextTab', enabled: tabs.length > 1 })}
              {app('Previous tab', 'previousTab', {
                shortcut: 'previousTab',
                enabled: tabs.length > 1,
              })}
              <MenubarSeparator />
              {app('Go back', 'goBack', { shortcut: 'goBack', enabled: workspace.canGoBack })}
              {app('Go forward', 'goForward', {
                shortcut: 'goForward',
                enabled: workspace.canGoForward,
              })}
              <MenubarSeparator />
              <MenubarSub>
                <MenubarSubTrigger>Theme</MenubarSubTrigger>
                <MenubarSubContent>
                  <MenubarRadioGroup value={theme}>
                    {themePreferences.map((choice) => (
                      <MenubarRadioItem
                        key={choice}
                        value={choice}
                        // The theme changes at once; the focus goes back to the editor once
                        // the menu has closed, as for other items.
                        onSelect={() => {
                          onThemeChange(choice)
                          choose({ app: 'focusEditor' })
                        }}
                      >
                        {themeLabels[choice]}
                      </MenubarRadioItem>
                    ))}
                  </MenubarRadioGroup>
                </MenubarSubContent>
              </MenubarSub>
            </>,
          )}
        </MenubarMenu>

        <MenubarMenu value="help">
          <MenubarTrigger className={RIBBON_TAB}>Help</MenubarTrigger>
          {content(
            <>
              {app('Keyboard shortcuts', 'keyboardShortcuts', { shortcut: 'keyboardShortcuts' })}
              {app('About Syntaxless', 'about')}
            </>,
          )}
        </MenubarMenu>
      </Menubar>
      <input
        ref={uploadRef}
        type="file"
        accept=".md,.markdown"
        hidden
        data-testid="menu-upload-file"
        onChange={(event) => {
          const upload = event.target.files?.[0]
          event.target.value = ''
          if (upload) void workspace.openUploadedFile(upload)
        }}
      />
    </>
  )
}

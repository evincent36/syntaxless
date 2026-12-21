import { type MouseEvent, type ReactNode, useRef } from 'react'
import {
  Bold,
  Code,
  Image,
  Italic,
  Link,
  List,
  ListOrdered,
  ListTodo,
  type LucideIcon,
  Minus,
  Redo2,
  SquareCode,
  Strikethrough,
  Table,
  TextQuote,
  Undo2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { shortcutLabel } from '@/lib/shortcut'
import type { EditorCommandId, EditorCommandState } from './editor-commands'
import { editingShortcuts } from './shortcuts'

interface ToolbarButton {
  id: EditorCommandId
  label: string
  icon: LucideIcon
}

const buttonGroups: ToolbarButton[][] = [
  [
    { id: 'undo', label: 'Undo', icon: Undo2 },
    { id: 'redo', label: 'Redo', icon: Redo2 },
  ],
  [
    { id: 'bold', label: 'Bold', icon: Bold },
    { id: 'italic', label: 'Italic', icon: Italic },
    { id: 'strikethrough', label: 'Strikethrough', icon: Strikethrough },
    { id: 'inlineCode', label: 'Inline code', icon: Code },
  ],
  [
    { id: 'bulletList', label: 'Bulleted list', icon: List },
    { id: 'orderedList', label: 'Numbered list', icon: ListOrdered },
    { id: 'taskList', label: 'Task list', icon: ListTodo },
  ],
  [
    { id: 'link', label: 'Link', icon: Link },
    { id: 'image', label: 'Image', icon: Image },
    { id: 'table', label: 'Table', icon: Table },
    { id: 'codeBlock', label: 'Code block', icon: SquareCode },
    { id: 'blockquote', label: 'Blockquote', icon: TextQuote },
    { id: 'horizontalRule', label: 'Horizontal rule', icon: Minus },
  ],
]

const blockTypes: { id: EditorCommandId; label: string }[] = [
  { id: 'paragraph', label: 'Paragraph' },
  { id: 'heading1', label: 'Heading 1' },
  { id: 'heading2', label: 'Heading 2' },
  { id: 'heading3', label: 'Heading 3' },
  { id: 'heading4', label: 'Heading 4' },
  { id: 'heading5', label: 'Heading 5' },
  { id: 'heading6', label: 'Heading 6' },
]

/** The tooltip: the label, with the shortcut from the shortcut map where there is one. */
function tooltip(id: EditorCommandId, label: string) {
  const shortcut = editingShortcuts[id as keyof typeof editingShortcuts]
  return shortcut ? `${label} (${shortcutLabel(shortcut)})` : label
}

const Divider = () => <div aria-hidden className="mx-1 h-5 w-px shrink-0 bg-border" />

interface FormattingToolbarProps {
  /** The editor's command state, or null with no file open: every button is disabled. */
  state: EditorCommandState | null
  /** Runs a command in the editor, which takes the focus back (FR-TB-002). */
  onRun: (id: EditorCommandId) => void
  /** Buttons shown first, before Undo and Redo: Back and Forward (KIMP-035 OQ-04). */
  leading?: ReactNode
}

// The fixed formatting toolbar under the menu bar (KIMP-007, ADR-0004). Each button runs the
// menu's command for it (DR-TB-01.3) and shows its state: pressed for a format at the cursor,
// disabled where the command can't apply, a read-only file or no file (DR-TB-03.1, DR-TB-03.2).
// The groups wrap onto another row on a narrow window (FR-TB-003).
export function FormattingToolbar({ state, onRun, leading }: FormattingToolbarProps) {
  // A button keeps the focus, and so the selection, in the editor (FR-TB-002).
  const keepFocus = (event: MouseEvent) => event.preventDefault()
  // The block type chosen in the dropdown. It's run once the dropdown has closed, because the
  // dropdown keeps the focus while it's open, and the command gives it to the editor (FR-TB-002).
  const chosen = useRef<EditorCommandId | null>(null)

  const enabled = (id: EditorCommandId) => !!state?.enabled[id]
  const blockType = blockTypes.find(({ id }) => state?.active[id])?.id ?? ''

  const button = ({ id, label, icon: Icon }: ToolbarButton) => (
    <Button
      key={id}
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      title={tooltip(id, label)}
      aria-pressed={state && id in state.active ? !!state.active[id] : undefined}
      disabled={!enabled(id)}
      onMouseDown={keepFocus}
      onClick={() => onRun(id)}
      className="rounded-[4px] text-foreground/80 hover:bg-accent hover:text-foreground aria-pressed:bg-sidebar-accent aria-pressed:text-foreground aria-pressed:ring-1 aria-pressed:ring-input aria-pressed:ring-inset"
    >
      <Icon aria-hidden />
    </Button>
  )

  const [history, ...formatting] = buttonGroups
  // A white card on the grey chrome, as Word's ribbon.
  return (
    <div className="shrink-0 bg-sidebar px-1.5 pb-1.5">
      <div
        role="toolbar"
        aria-label="Formatting"
        className="flex flex-wrap items-center gap-y-0.5 rounded-lg bg-ribbon px-2 py-1 shadow-[var(--ribbon-shadow)]"
      >
        {leading && (
          <div className="flex items-center">
            <div className="flex items-center gap-0.5">{leading}</div>
            <Divider />
          </div>
        )}
        <div className="flex items-center gap-0.5">{history.map(button)}</div>
        <div className="flex items-center">
          <Divider />
          <Select
            value={blockType}
            disabled={!blockTypes.some(({ id }) => enabled(id))}
            onValueChange={(id) => (chosen.current = id as EditorCommandId)}
          >
            <SelectTrigger
              size="sm"
              aria-label="Block type"
              title="Block type"
              className="w-32 rounded-[2px] border-input bg-background shadow-none dark:bg-background dark:hover:bg-background"
            >
              <SelectValue placeholder="Block type" />
            </SelectTrigger>
            <SelectContent
              position="popper"
              align="start"
              onCloseAutoFocus={(event) => {
                // Without a choice (Escape), the focus goes back to the dropdown's button.
                const id = chosen.current
                if (!id) return
                chosen.current = null
                event.preventDefault()
                onRun(id)
              }}
            >
              {blockTypes.map(({ id, label }) => (
                <SelectItem
                  key={id}
                  value={id}
                  // The current type stays enabled: the list opens with the focus on it, and
                  // choosing it changes nothing.
                  disabled={id !== blockType && !enabled(id)}
                  title={tooltip(id, label)}
                >
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {formatting.map((group) => (
          <div key={group[0].id} className="flex items-center gap-0.5">
            <Divider />
            {group.map(button)}
          </div>
        ))}
      </div>
    </div>
  )
}

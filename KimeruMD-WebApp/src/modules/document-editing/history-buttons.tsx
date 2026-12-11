import type { MouseEvent } from 'react'
import { Redo2, Undo2 } from 'lucide-react'
import { shortcutLabel } from '@/lib/shortcut'
import type { HistoryAvailability } from './history-commands'
import { editingShortcuts } from './shortcuts'

interface HistoryButtonsProps {
  availability: HistoryAvailability
  onUndo: () => void
  onRedo: () => void
}

// Undo and Redo at the start of Crepe's top bar, styled like its items (KIMP-016 DR-UR-01.1,
// KIMP-007 DR-TB-01.2). Disabled when there's nothing to undo or redo (DR-UR-01.4).
export function HistoryButtons({ availability, onUndo, onRedo }: HistoryButtonsProps) {
  // Keep the focus, and so the selection, in the editor.
  const keepFocus = (event: MouseEvent) => event.preventDefault()
  return (
    <>
      <button
        type="button"
        className="top-bar-item"
        aria-label="Undo"
        title={`Undo (${shortcutLabel(editingShortcuts.undo)})`}
        disabled={!availability.canUndo}
        onMouseDown={keepFocus}
        onClick={onUndo}
      >
        <Undo2 aria-hidden />
      </button>
      <button
        type="button"
        className="top-bar-item"
        aria-label="Redo"
        title={`Redo (${shortcutLabel(editingShortcuts.redo)})`}
        disabled={!availability.canRedo}
        onMouseDown={keepFocus}
        onClick={onRedo}
      >
        <Redo2 aria-hidden />
      </button>
      <div className="top-bar-divider" />
    </>
  )
}

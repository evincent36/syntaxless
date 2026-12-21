// The status bar: the current file's path and save status (KIMP-002 FR-OP-007, KIMP-003 HLR-SV-03),
// and Save a copy until the menu exists (KIMP-004 DR-EX-01.1).

import { Button } from '@/components/ui/button'
import { shortcutLabel } from '@/lib/shortcut'
import { cn } from '@/lib/utils'
import { workspaceShortcuts } from './shortcuts'
import { saveStatusLabels, useWorkspace } from './workspace'

export function StatusBar() {
  const {
    file,
    status,
    statusDetail,
    statusNote,
    accessNeeded,
    grantAccess,
    canSaveACopy,
    saveACopy,
  } = useWorkspace()
  const label = saveStatusLabels[status]

  // As Word's status bar: the chrome's grey with no rule above, small dark-grey text, and flat
  // buttons that grey on hover.
  return (
    <footer className="flex h-7 shrink-0 items-center gap-5 bg-sidebar px-3 text-xs text-foreground/75">
      <span className="min-w-0 flex-1 truncate" data-testid="file-path">
        {file?.path ?? ''}
      </span>
      {statusNote && (
        <span role="status" data-testid="status-note">
          {statusNote}
        </span>
      )}
      {file && (
        <span
          aria-live="polite"
          data-testid="save-status"
          className={cn(
            (status === 'failed' || status === 'changed-on-disk') && 'font-medium text-destructive',
          )}
        >
          {statusDetail ? `${label}: ${statusDetail}` : label}
        </span>
      )}
      {file && accessNeeded && (
        <Button
          variant="ghost"
          size="xs"
          className="rounded-[2px] font-normal text-primary hover:bg-accent"
          onClick={() => void grantAccess()}
        >
          Grant access
        </Button>
      )}
      {canSaveACopy && (
        <Button
          variant="ghost"
          size="xs"
          className="-mx-1.5 rounded-[2px] px-1.5 font-normal text-inherit hover:bg-accent"
          title={`Save a copy (${shortcutLabel(workspaceShortcuts.saveACopy)})`}
          onClick={() => void saveACopy()}
        >
          Save a copy
        </Button>
      )}
    </footer>
  )
}

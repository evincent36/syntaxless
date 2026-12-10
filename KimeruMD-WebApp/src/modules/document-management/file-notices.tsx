// Messages above the editor: load problems, the non-UTF-8 warning and the large-file prompt
// (KIMP-002 FR-OP-008 to FR-OP-010).

import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ConflictBanner } from './conflict-banner'
import { useWorkspace } from './workspace'

function formatSize(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function FileNotices() {
  const { notice, dismissNotice, pendingLargeFile, confirmLargeFile, cancelLargeFile, conflict } =
    useWorkspace()
  if (!notice && !pendingLargeFile && !conflict) return null

  return (
    <div className="space-y-2 px-4 pt-3">
      <ConflictBanner />
      {pendingLargeFile && (
        <div
          role="alertdialog"
          aria-label="Large file"
          className="flex items-center gap-3 rounded-lg border bg-muted px-3 py-2 text-sm"
        >
          <span className="flex-1">
            {pendingLargeFile.path} is {formatSize(pendingLargeFile.size)}. Large files can be slow
            to open and edit.
          </span>
          <Button size="sm" onClick={() => void confirmLargeFile()}>
            Open anyway
          </Button>
          <Button size="sm" variant="outline" onClick={cancelLargeFile}>
            Cancel
          </Button>
        </div>
      )}
      {notice && (
        <div
          role={notice.kind === 'info' ? 'status' : 'alert'}
          className={cn(
            'flex items-start gap-3 rounded-lg border px-3 py-2 text-sm',
            notice.kind === 'error' ? 'border-destructive/40 text-destructive' : 'bg-muted',
          )}
        >
          <span className="flex-1">{notice.message}</span>
          <Button variant="ghost" size="icon-xs" aria-label="Dismiss" onClick={dismissNotice}>
            <X />
          </Button>
        </div>
      )}
    </div>
  )
}

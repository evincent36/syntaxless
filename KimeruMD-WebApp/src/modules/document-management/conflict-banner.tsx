// The banner above the editor when the current file and the disk disagree (KIMP-026 HLR-EC-03,
// HLR-EC-04). Nothing is written until the user picks one of its actions.

import { TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useWorkspace } from './workspace'

export function ConflictBanner() {
  const workspace = useWorkspace()
  const { conflict, file } = workspace
  if (!conflict || !file) return null

  const deleted = conflict.kind === 'deleted'
  return (
    <div
      role="alertdialog"
      aria-label={deleted ? 'File no longer exists' : 'Changed on disk'}
      className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-500/50 bg-amber-500/10 px-3 py-2 text-sm"
    >
      <TriangleAlert className="size-4 shrink-0 text-amber-600" />
      <span className="min-w-0 flex-1">
        {deleted
          ? 'This file no longer exists. It was deleted or renamed by another tool.'
          : `${file.name} changed on disk while you had unsaved edits.`}
      </span>
      {deleted ? (
        <>
          <Button size="sm" onClick={() => void workspace.saveAgain()}>
            Save again
          </Button>
          <Button size="sm" variant="outline" onClick={() => void workspace.closeFile()}>
            Close
          </Button>
        </>
      ) : (
        <>
          <Button size="sm" variant="outline" onClick={() => void workspace.reloadFromDisk()}>
            Reload from disk
          </Button>
          <Button size="sm" variant="outline" onClick={() => void workspace.keepMine()}>
            Keep mine
          </Button>
          {workspace.canSaveMineAsCopy && (
            <Button size="sm" onClick={() => void workspace.saveMineAsCopy()}>
              Save mine as a copy
            </Button>
          )}
        </>
      )}
    </div>
  )
}

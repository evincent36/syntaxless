// The explorer's inline name field and its confirmations (KIMP-001, KIMP-033, KIMP-042).

import { type FocusEvent, type KeyboardEvent, type RefObject } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Input } from '@/components/ui/input'
import type { TreeNode } from './workspace-tree'

interface NameInputProps {
  label: string
  value: string
  error: string | null
  inputRef: RefObject<HTMLInputElement | null>
  onChange: (value: string) => void
  onSubmit: () => void
  /** Escape. */
  onCancel: () => void
  /** Leaving the field cancels too, unless the explorer is saving or confirming the name. */
  onBlur: () => void
}

/** Typing a name in the tree: Enter confirms and Escape cancels (FR-CD-002, DR-MF-02.1). */
export function NameInput({
  label,
  value,
  error,
  inputRef,
  onChange,
  onSubmit,
  onCancel,
  onBlur,
}: NameInputProps) {
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // Keys typed here are the name, not tree navigation.
    event.stopPropagation()
    if (event.key === 'Enter') {
      event.preventDefault()
      onSubmit()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      onCancel()
    }
  }
  // Selects the name without its extension, ready to type over.
  const onFocus = (event: FocusEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const dot = input.value.lastIndexOf('.')
    input.setSelectionRange(0, dot > 0 ? dot : input.value.length)
  }
  return (
    <div className="min-w-0 flex-1">
      <Input
        ref={inputRef}
        autoFocus
        aria-label={label}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? 'explorer-name-error' : undefined}
        value={value}
        spellCheck={false}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        onFocus={onFocus}
        onBlur={onBlur}
        onClick={(event) => event.stopPropagation()}
        className="h-6 rounded-sm px-1 text-sm"
      />
      {error && (
        <p id="explorer-name-error" role="alert" className="mt-0.5 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

export type Confirmation =
  | { kind: 'delete'; node: TreeNode; files: number }
  | { kind: 'rename-extension'; path: string; name: string }
  /** KIMP-042 DR-MV-01.2: `target` is the folder's path (`''` for the top), `targetName` its name. */
  | { kind: 'move'; node: TreeNode; target: string; targetName: string; files: number }

interface ConfirmDialogProps {
  confirmation: Confirmation | null
  onConfirm: (confirmation: Confirmation) => void
  onCancel: () => void
}

export function ConfirmDialog({ confirmation, onConfirm, onCancel }: ConfirmDialogProps) {
  const text = confirmation ? confirmationText(confirmation) : null
  return (
    <AlertDialog open={!!confirmation} onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{text?.title}</AlertDialogTitle>
          <AlertDialogDescription>{text?.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant={confirmation?.kind === 'delete' ? 'destructive' : 'default'}
            onClick={() => confirmation && onConfirm(confirmation)}
          >
            {text?.action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function confirmationText(confirmation: Confirmation) {
  if (confirmation.kind === 'rename-extension') {
    // KIMP-033 FR-MF-001.
    return {
      title: `Rename to ${confirmation.name}?`,
      description: `${confirmation.name} isn't a Markdown name (.md or .markdown), so the file will disappear from the explorer.`,
      action: 'Rename',
    }
  }
  if (confirmation.kind === 'move') {
    // KIMP-042 DR-MV-01.2, OQ-01.
    const { node, targetName, files } = confirmation
    const contents =
      node.kind === 'file'
        ? ''
        : files === 0
          ? 'The folder is empty. '
          : `The folder and the ${files} ${files === 1 ? 'file' : 'files'} in it will move. `
    return {
      title: `Move ${node.name} into ${targetName}?`,
      description: `${contents}Links in the moved ${node.kind === 'file' ? 'file' : 'files'}, and links to ${node.kind === 'file' ? 'it' : 'them'} from other files, aren’t updated.`,
      action: 'Move',
    }
  }
  // KIMP-033 DR-MF-03.1 and DR-MF-03.2.
  const { node, files } = confirmation
  const permanent =
    'The browser deletes permanently: it can’t use the Recycle Bin. Files tracked by Git can be restored with Git.'
  const contents =
    node.kind === 'file'
      ? ''
      : files === 0
        ? 'The folder is empty. '
        : `The folder and the ${files} ${files === 1 ? 'file' : 'files'} in it will be deleted. `
  return {
    title: `Delete ${node.name}?`,
    description: `${contents}${permanent}`,
    action: 'Delete',
  }
}

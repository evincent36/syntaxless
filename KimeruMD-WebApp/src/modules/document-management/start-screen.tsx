// The screen shown when nothing is open (KIMP-002 DR-OP-01.2). It offers to reopen the remembered
// workspace when the browser needs a click to grant access again (KIMP-039 DR-SR-02.2).

import { useRef } from 'react'
import { FileText, FolderLock, FolderOpen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useWorkspace } from './workspace'

export function StartScreen() {
  const {
    canOpenFolder,
    canPickFile,
    openFolder,
    canOpenReadOnlyFolder,
    openReadOnlyFolder,
    openFile,
    openUploadedFile,
    restoring,
    restorable,
    reopen,
  } = useWorkspace()
  const uploadRef = useRef<HTMLInputElement>(null)

  // DR-SR-02.6: nothing while checking for a remembered workspace, so it doesn't flash.
  if (restoring) return null
  const ReopenIcon = restorable?.kind === 'file' ? FileText : FolderOpen

  return (
    <div className="flex h-full flex-col items-center justify-center gap-6 p-8 text-center">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">Syntaxless</h1>
        <p className="text-sm text-muted-foreground">
          Open a repository folder to edit its Markdown files.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        {restorable && (
          <Button onClick={() => void reopen()}>
            <ReopenIcon data-icon="inline-start" />
            Reopen {restorable.name}
          </Button>
        )}
        <Button
          variant={restorable ? 'outline' : 'default'}
          onClick={() => void openFolder()}
          disabled={!canOpenFolder}
        >
          <FolderOpen data-icon="inline-start" />
          Open folder
        </Button>
        <Button
          variant="outline"
          onClick={() => (canPickFile ? void openFile() : uploadRef.current?.click())}
        >
          <FileText data-icon="inline-start" />
          Open file
        </Button>
        {canOpenReadOnlyFolder && (
          <Button variant="outline" onClick={() => void openReadOnlyFolder()}>
            <FolderLock data-icon="inline-start" />
            Open read-only folder
          </Button>
        )}
        <input
          ref={uploadRef}
          type="file"
          accept=".md,.markdown"
          hidden
          data-testid="upload-file"
          onChange={(event) => {
            const upload = event.target.files?.[0]
            event.target.value = ''
            if (upload) void openUploadedFile(upload)
          }}
        />
      </div>
      <p className="max-w-sm text-xs text-muted-foreground">
        Folder access needs Edge or Chrome. In other browsers you can open a single file, but it
        can&rsquo;t be saved in place.
      </p>
      {canOpenReadOnlyFolder && (
        <p className="max-w-sm text-xs text-muted-foreground">
          The browser won&rsquo;t open some folders for editing, such as .claude in your home
          folder. Open those read-only. The browser calls it an upload, but the files stay on this
          computer.
        </p>
      )}
    </div>
  )
}

// The screen shown when nothing is open (KIMP-002 DR-OP-01.2).

import { useRef } from 'react'
import { FileText, FolderOpen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useWorkspace } from './workspace'

export function StartScreen() {
  const { canOpenFolder, canPickFile, openFolder, openFile, openUploadedFile } = useWorkspace()
  const uploadRef = useRef<HTMLInputElement>(null)

  return (
    <div className="flex h-full flex-col items-center justify-center gap-6 p-8 text-center">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">KimeruMD</h1>
        <p className="text-sm text-muted-foreground">
          Open a repository folder to edit its Markdown files.
        </p>
      </div>
      <div className="flex gap-3">
        <Button onClick={() => void openFolder()} disabled={!canOpenFolder}>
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
    </div>
  )
}

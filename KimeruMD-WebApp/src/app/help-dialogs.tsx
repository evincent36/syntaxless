import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { shortcutGroups } from './shortcuts'

interface HelpDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Help > Keyboard shortcuts (`Ctrl+/`): every shortcut, grouped (KIMP-017 DR-KS-03.1). */
export function ShortcutsDialog({ open, onOpenChange }: HelpDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>Ctrl+/ shows this list.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {shortcutGroups.map((group) => (
            <section key={group.title} aria-label={group.title}>
              <h3 className="mb-1 text-sm font-semibold">{group.title}</h3>
              <dl className="text-sm">
                {group.entries.map((item) => (
                  <div key={item.name} className="flex justify-between gap-4 py-0.5">
                    <dt>{item.name}</dt>
                    <dd className="flex gap-1">
                      {item.keys.map((key) => (
                        <kbd
                          key={key}
                          className="rounded border bg-muted px-1.5 font-mono text-xs text-muted-foreground"
                        >
                          {key}
                        </kbd>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** Help > About (KIMP-006 FR-MN-006). */
export function AboutDialog({ open, onOpenChange }: HelpDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Kimeru-MarkDown</DialogTitle>
          <DialogDescription>
            A WYSIWYG Markdown editor for the Markdown files in a repository. You edit formatted
            text; Kimeru-MarkDown writes the Markdown, changing only the lines you edited.
          </DialogDescription>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          Files are read and saved in your browser through the File System Access API (Edge or
          Chrome). Nothing is sent anywhere.
        </p>
      </DialogContent>
    </Dialog>
  )
}

import { type FormEvent, type KeyboardEvent, useEffect, useMemo, useState } from 'react'
import { ImageIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import type { ImageDialogRequest, ImageFields } from './image-commands'

// The image dialog (KIMP-013 DR-IM-02.1, DR-IM-02.2): a Path or URL field that suggests the
// workspace's image files (FR-IM-004), and an Alt text field.

const SUGGESTIONS_SHOWN = 8
const optionId = (index: number) => `image-path-option-${index}`

interface ImageDialogProps {
  /** The open request, or null when the dialog is closed. */
  request: ImageDialogRequest | null
  /** The workspace's image files as paths from the current file, once listed. */
  listImages: () => Promise<string[]>
  onClose: () => void
}

export function ImageDialog({ request, listImages, onClose }: ImageDialogProps) {
  return (
    <Dialog open={request !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent aria-describedby={undefined} className="sm:max-w-lg">
        {request && (
          <ImageForm
            request={request}
            listImages={listImages}
            onDone={(fields) => {
              onClose()
              if (fields) request.apply(fields)
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function ImageForm({
  request,
  listImages,
  onDone,
}: {
  request: ImageDialogRequest
  listImages: () => Promise<string[]>
  onDone: (fields: ImageFields | null) => void
}) {
  const [src, setSrc] = useState(request.initial.src)
  const [alt, setAlt] = useState(request.initial.alt)
  const [files, setFiles] = useState<string[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [active, setActive] = useState(-1)

  useEffect(() => {
    let current = true
    listImages().then(
      (paths) => current && setFiles(paths),
      () => {},
    )
    return () => {
      current = false
    }
  }, [listImages])

  const suggestions = useMemo(() => {
    const query = src.trim().toLowerCase()
    if (/^[a-z][a-z0-9+.-]*:/i.test(query)) return []
    return files
      .filter((path) => path.toLowerCase().includes(query) && path !== src)
      .slice(0, SUGGESTIONS_SHOWN)
  }, [files, src])
  const listed = showSuggestions && suggestions.length > 0

  const choose = (path: string) => {
    setSrc(path.replace(/ /g, '%20'))
    setShowSuggestions(false)
    setActive(-1)
  }

  const onPathKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!listed) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((index) =>
        event.key === 'ArrowDown'
          ? Math.min(index + 1, suggestions.length - 1)
          : Math.max(index - 1, -1),
      )
    } else if (event.key === 'Enter' && active >= 0 && active < suggestions.length) {
      event.preventDefault()
      choose(suggestions[active])
    } else if (event.key === 'Escape') {
      // Close the list, not the dialog.
      event.preventDefault()
      event.stopPropagation()
      setShowSuggestions(false)
    }
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    const path = src.trim()
    if (path) onDone({ src: path, alt: alt.trim() })
  }

  const activeIndex = active >= 0 && active < suggestions.length ? active : -1

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{request.mode === 'insert' ? 'Insert image' : 'Edit image'}</DialogTitle>
      </DialogHeader>
      <div className="grid gap-1.5">
        <label htmlFor="image-path" className="text-sm font-medium">
          Path or URL
        </label>
        <div className="relative">
          <Input
            id="image-path"
            autoFocus
            autoComplete="off"
            role="combobox"
            aria-expanded={listed}
            aria-controls="image-path-options"
            aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
            placeholder="images/diagram.png or https://…"
            value={src}
            onChange={(event) => {
              setSrc(event.target.value)
              setShowSuggestions(true)
              setActive(-1)
            }}
            onFocus={() => setShowSuggestions(true)}
            onBlur={() => setShowSuggestions(false)}
            onKeyDown={onPathKeyDown}
          />
          {listed && (
            <div
              id="image-path-options"
              role="listbox"
              aria-label="Workspace images"
              className="absolute inset-x-0 top-full z-10 mt-1 rounded-md border bg-popover p-1 shadow-md"
            >
              {suggestions.map((path, index) => (
                <div
                  key={path}
                  id={optionId(index)}
                  role="option"
                  aria-selected={index === activeIndex}
                  // Keep the keyboard in the field.
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseMove={() => setActive(index)}
                  onClick={() => choose(path)}
                  className={cn(
                    'flex cursor-pointer items-center gap-2 truncate rounded-sm px-2 py-1 text-sm',
                    index === activeIndex && 'bg-accent text-accent-foreground',
                  )}
                >
                  <ImageIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="truncate">{path}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="grid gap-1.5">
        <label htmlFor="image-alt" className="text-sm font-medium">
          Alt text
        </label>
        <Input
          id="image-alt"
          autoComplete="off"
          placeholder="What the image shows"
          value={alt}
          onChange={(event) => setAlt(event.target.value)}
        />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => onDone(null)}>
          Cancel
        </Button>
        <Button type="submit" disabled={!src.trim()}>
          {request.mode === 'insert' ? 'Insert' : 'Save'}
        </Button>
      </DialogFooter>
    </form>
  )
}

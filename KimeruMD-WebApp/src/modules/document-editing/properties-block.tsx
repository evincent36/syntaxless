import { type Ref, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { ChevronDown, ChevronRight, TriangleAlert } from 'lucide-react'
import { yamlError } from '@/modules/markdown-processing'

interface PropertiesBlockProps {
  yaml: string
  readOnly?: boolean
  onChange: (yaml: string) => void
  /** Find's current match, when it's in the frontmatter (KIMP-032 FR-FR-008). */
  findMatch?: { from: number; to: number } | null
  ref?: Ref<PropertiesHandle>
}

export interface PropertiesHandle {
  /** Focuses the field with `from`–`to` selected. */
  select: (from: number, to: number) => void
}

// A file's YAML frontmatter, shown at the top of the document as a collapsible block and
// edited as text (KIMP-027 DR-FM-01.2). Invalid YAML only gets a warning: it's saved as typed.
export function PropertiesBlock({
  yaml,
  readOnly = false,
  onChange,
  findMatch = null,
  ref,
}: PropertiesBlockProps) {
  const [expanded, setOpen] = useState(true)
  // A find match in the frontmatter shows the field even if it was collapsed.
  const open = expanded || !!findMatch
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  useImperativeHandle(
    ref,
    () => ({
      select: (from, to) => {
        textareaRef.current?.focus()
        textareaRef.current?.setSelectionRange(from, to)
      },
    }),
    [],
  )

  // The field can't highlight text, so the match is selected in it and the field is marked and
  // scrolled into view.
  useEffect(() => {
    const textarea = textareaRef.current
    if (!textarea || !findMatch) return
    textarea.setSelectionRange(findMatch.from, findMatch.to)
    textarea.scrollIntoView?.({ block: 'nearest' })
  }, [findMatch])
  const error = yamlError(yaml)
  const Chevron = open ? ChevronDown : ChevronRight

  return (
    <section
      aria-label="Properties"
      data-find-current={findMatch ? '' : undefined}
      className="mx-auto mb-2 max-w-3xl rounded-md border bg-muted/40 data-find-current:ring-2 data-find-current:ring-amber-400/70"
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-1 px-3 py-1.5 text-left text-xs font-medium text-muted-foreground"
      >
        <Chevron className="size-3.5" aria-hidden />
        Properties
      </button>
      {open && (
        <div className="px-3 pb-2">
          <textarea
            ref={textareaRef}
            aria-label="Frontmatter YAML"
            value={yaml}
            readOnly={readOnly}
            spellCheck={false}
            rows={Math.max(1, yaml.split('\n').length)}
            onChange={(event) => onChange(event.target.value)}
            className="w-full resize-y bg-transparent font-mono text-sm outline-none"
          />
          {error && (
            <p role="alert" className="flex items-center gap-1 text-xs text-amber-700">
              <TriangleAlert className="size-3.5" aria-hidden />
              Invalid YAML: {error.split('\n')[0]}. It will still be saved as typed.
            </p>
          )}
        </div>
      )}
    </section>
  )
}

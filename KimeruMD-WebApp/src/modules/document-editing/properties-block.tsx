import { useState } from 'react'
import { ChevronDown, ChevronRight, TriangleAlert } from 'lucide-react'
import { yamlError } from '@/modules/markdown-processing'

interface PropertiesBlockProps {
  yaml: string
  readOnly?: boolean
  onChange: (yaml: string) => void
}

// A file's YAML frontmatter, shown at the top of the document as a collapsible block and
// edited as text (KIMP-027 DR-FM-01.2). Invalid YAML only gets a warning: it's saved as typed.
export function PropertiesBlock({ yaml, readOnly = false, onChange }: PropertiesBlockProps) {
  const [open, setOpen] = useState(true)
  const error = yamlError(yaml)
  const Chevron = open ? ChevronDown : ChevronRight

  return (
    <section
      aria-label="Properties"
      className="mx-auto mb-2 max-w-3xl rounded-md border bg-muted/40"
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

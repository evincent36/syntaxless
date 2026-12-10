import { type Ref, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import type { Crepe } from '@milkdown/crepe'
import '@milkdown/crepe/theme/common/style.css'
import '@milkdown/crepe/theme/frame.css'
import {
  type Frontmatter,
  joinFrontmatter,
  splitFrontmatter,
  withFrontmatterYaml,
} from '@/modules/markdown-processing'
import { createEditor } from './create-editor'
import { PropertiesBlock } from './properties-block'

export interface EditorHandle {
  /** The document's current Markdown, frontmatter included (KIMP-020). */
  getMarkdown: () => string
}

interface EditorProps {
  /** The file's full text, as loaded. A new value loads a new document. */
  markdown?: string
  readOnly?: boolean
  /** Called after the user changes the document (the body after a short pause, or the frontmatter). */
  onChange?: () => void
  ref?: Ref<EditorHandle>
}

// The Crepe editor, with the file's frontmatter in a Properties block above it. Frontmatter is
// kept outside Milkdown's document (Milkdown has no frontmatter node), so it's the one piece of
// document content held in React state.
export function Editor({ markdown = '', readOnly = false, onChange, ref }: EditorProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const crepeRef = useRef<Crepe | null>(null)
  const split = useMemo(() => splitFrontmatter(markdown), [markdown])
  const [frontmatter, setFrontmatter] = useState(split.frontmatter)
  const [loaded, setLoaded] = useState(split)
  if (loaded !== split) {
    setLoaded(split)
    setFrontmatter(split.frontmatter)
  }

  const frontmatterRef = useRef<Frontmatter | null>(frontmatter)
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])
  useEffect(() => {
    frontmatterRef.current = frontmatter
  }, [frontmatter])

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const crepe = createEditor({ root, body: split.body })
    crepeRef.current = crepe
    crepe.on((listener) => {
      listener.updated(() => {
        if (crepeRef.current === crepe) onChangeRef.current?.()
      })
    })
    const created = crepe.create()
    return () => {
      crepeRef.current = null
      void created.then(() => crepe.destroy())
    }
  }, [split])

  useEffect(() => {
    crepeRef.current?.setReadonly(readOnly)
  }, [readOnly, split])

  useImperativeHandle(
    ref,
    () => ({
      getMarkdown: () =>
        joinFrontmatter(frontmatterRef.current, crepeRef.current?.getMarkdown() ?? split.body),
    }),
    [split],
  )

  return (
    <div>
      {frontmatter && (
        <PropertiesBlock
          yaml={frontmatter.yaml}
          readOnly={readOnly}
          onChange={(yaml) => {
            const next = withFrontmatterYaml(frontmatter, yaml)
            frontmatterRef.current = next
            setFrontmatter(next)
            onChangeRef.current?.()
          }}
        />
      )}
      <div ref={rootRef} data-testid="editor" />
    </div>
  )
}

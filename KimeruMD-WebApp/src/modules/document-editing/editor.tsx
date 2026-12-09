import { useEffect, useRef } from 'react'
import { Crepe } from '@milkdown/crepe'
import '@milkdown/crepe/theme/common/style.css'
import '@milkdown/crepe/theme/frame.css'

// The Crepe editor. Latex and AI are off (ADR-0002); the other features are configured in KIMP-005.
export function Editor() {
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return

    const crepe = new Crepe({
      root,
      defaultValue: '',
      features: {
        [Crepe.Feature.Latex]: false,
        [Crepe.Feature.AI]: false,
      },
    })
    const created = crepe.create()

    return () => {
      void created.then(() => crepe.destroy())
    }
  }, [])

  return <div ref={rootRef} data-testid="editor" />
}

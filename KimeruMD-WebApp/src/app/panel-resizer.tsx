import { type KeyboardEvent, type PointerEvent, useRef } from 'react'

interface PanelResizerProps {
  /** The separator's accessible name, such as "Resize explorer". */
  label: string
  width: number
  min: number
  max: number
  /** Which side of the editor the panel is on: dragging towards the editor widens it. */
  side: 'left' | 'right'
  /** Called with each new width while dragging or on an arrow key. */
  onResize: (width: number) => void
  /** Called with the final width when a drag ends or an arrow key resized it, to remember it. */
  onCommit: (width: number) => void
}

/** The line between a side panel and the editor: drag it, or focus it and use the arrow keys. */
export function PanelResizer({
  label,
  width,
  min,
  max,
  side,
  onResize,
  onCommit,
}: PanelResizerProps) {
  const dragStart = useRef<{ x: number; width: number } | null>(null)
  const direction = side === 'left' ? 1 : -1
  const clamp = (value: number) => Math.min(max, Math.max(min, value))

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture?.(event.pointerId)
    dragStart.current = { x: event.clientX, width }
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragStart.current) return
    const { x, width: startWidth } = dragStart.current
    onResize(clamp(startWidth + direction * (event.clientX - x)))
  }
  const onPointerEnd = () => {
    if (!dragStart.current) return
    dragStart.current = null
    onCommit(width)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === 'ArrowLeft' ? -16 : event.key === 'ArrowRight' ? 16 : 0
    if (!step) return
    const next = clamp(width + direction * step)
    onResize(next)
    onCommit(next)
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={width}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onKeyDown={onKeyDown}
      className="relative w-px shrink-0 cursor-col-resize bg-border outline-none before:absolute before:inset-y-0 before:-right-1 before:-left-1 before:content-[''] hover:bg-ring focus-visible:bg-ring"
    />
  )
}

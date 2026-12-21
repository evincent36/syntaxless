import { type ComponentProps, useId } from 'react'
import { cn } from '@/lib/utils'

const MARK_PATH =
  'M35 138V70h20l20 25 20-25h20v68H95V99l-20 25-20-25v39zm125 0-30-33h20V70h20v35h20z'

/** The mark's box and its M↓, on a 208-unit square. */
function Mark() {
  return (
    <>
      <rect
        x="10"
        y="45"
        width="188"
        height="118"
        rx="14"
        fill="none"
        stroke="currentColor"
        strokeWidth="14"
      />
      <path d={MARK_PATH} />
    </>
  )
}

/**
 * The Markdown mark ("M↓" in a box, by Dustin Curtis, dedicated to the public domain) for
 * Markdown files in the explorer. Drawn in the current colour, on a 16px square like Lucide's icons.
 */
export function MarkdownIcon({ className, ...props }: ComponentProps<'svg'>) {
  return (
    <svg
      viewBox="0 0 208 208"
      aria-hidden
      className={cn('size-4', className)}
      fill="currentColor"
      data-icon="markdown"
      {...props}
    >
      <Mark />
    </svg>
  )
}

/**
 * New file: the Markdown mark, smaller and higher, with a + at its lower right. A gap is cut
 * around the + so it reads on any background.
 */
export function NewMarkdownIcon({ className, ...props }: ComponentProps<'svg'>) {
  const mask = useId()
  return (
    <svg
      viewBox="0 0 208 208"
      aria-hidden
      className={cn('size-4', className)}
      fill="currentColor"
      data-icon="markdown-new"
      {...props}
    >
      <mask id={mask}>
        <rect width="208" height="208" fill="white" />
        <circle cx="160" cy="160" r="58" fill="black" />
      </mask>
      <g mask={`url(#${mask})`}>
        <g transform="translate(0 -26) scale(0.85)">
          <Mark />
        </g>
      </g>
      <path
        d="M160 116v88M116 160h88"
        fill="none"
        stroke="currentColor"
        strokeWidth="22"
        strokeLinecap="round"
      />
    </svg>
  )
}

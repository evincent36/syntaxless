import { cn } from '@/lib/utils'

/**
 * The Markdown mark ("M↓" in a box, by Dustin Curtis, dedicated to the public domain) for
 * Markdown files in the explorer. Drawn in the current colour, on a 16px square like Lucide's icons.
 */
export function MarkdownIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 208 208"
      aria-hidden
      className={cn('size-4', className)}
      fill="currentColor"
      data-icon="markdown"
    >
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
      <path d="M35 138V70h20l20 25 20-25h20v68H95V99l-20 25-20-25v39zm125 0-30-33h20V70h20v35h20z" />
    </svg>
  )
}

// Back and Forward, at the left end of the formatting toolbar (KIMP-035 DR-NV-02.1, OQ-04).

import type { MouseEvent } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { shortcutLabel } from '@/lib/shortcut'
import { workspaceShortcuts } from './shortcuts'
import { useWorkspace } from './workspace'

export function NavigationButtons() {
  const { canGoBack, canGoForward, goBack, goForward } = useWorkspace()
  // The button keeps the focus where it was: the editor gets its file's place back.
  const keepFocus = (event: MouseEvent) => event.preventDefault()
  const buttons = [
    {
      label: 'Go back',
      icon: ArrowLeft,
      enabled: canGoBack,
      run: goBack,
      shortcut: workspaceShortcuts.goBack,
    },
    {
      label: 'Go forward',
      icon: ArrowRight,
      enabled: canGoForward,
      run: goForward,
      shortcut: workspaceShortcuts.goForward,
    },
  ]
  return buttons.map(({ label, icon: Icon, enabled, run, shortcut }) => (
    <Button
      key={label}
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      title={`${label} (${shortcutLabel(shortcut)})`}
      disabled={!enabled}
      onMouseDown={keepFocus}
      onClick={run}
      className="rounded-[4px] text-foreground/80 hover:bg-accent hover:text-foreground"
    >
      <Icon aria-hidden />
    </Button>
  ))
}

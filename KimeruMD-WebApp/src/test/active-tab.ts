// The active tab's panel in whole-app tests (KIMP-040): other tabs keep their editors, hidden.

import { within } from '@testing-library/react'

/** Selector of the active tab's panel. */
export const ACTIVE_PANEL = '[role="tabpanel"][data-active]'

/** Queries within the active tab's panel. */
export function activePanel() {
  const panel = document.querySelector<HTMLElement>(ACTIVE_PANEL)
  if (!panel) throw new Error('No active tab')
  return within(panel)
}

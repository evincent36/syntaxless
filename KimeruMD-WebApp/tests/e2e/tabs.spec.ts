// Tabs (KIMP-040) in real Chromium: what jsdom can't show. The shortcuts reach Kimeru-MarkDown and not the
// browser, hidden tabs keep their scroll and cursor, tabs drag with the mouse, and a reload brings
// the tabs back from IndexedDB. Undo history per tab is in undo-redo.spec.ts.

import { expect, type Page, test } from '@playwright/test'
import { activeEditor, activePanel, openWorkspace, readFile, treeItem } from './helpers.ts'

const LONG_DOC = ['# Long document', ...Array.from({ length: 60 }, (_, i) => `Paragraph ${i + 1}.`)]
  .join('\n\n')
  .concat('\n')

const FILES = {
  'long.md': LONG_DOC,
  'other.md': '# Other\n\nText.\n',
  'third.md': '# Third\n',
}

const tab = (page: Page, name: string) =>
  page.getByRole('tablist', { name: 'Open files' }).getByRole('tab', { name, exact: true })
const tabNames = (page: Page) =>
  page
    .getByRole('tablist', { name: 'Open files' })
    .getByRole('tab')
    .evaluateAll((tabs) => tabs.map((tab) => tab.getAttribute('aria-label')))
const paragraph = (page: Page, text: string) =>
  page.locator('[data-active] .ProseMirror p', { hasText: new RegExp(`^${text}`) })
const scrollTop = (page: Page) => activePanel(page).evaluate((element) => element.scrollTop)

/** Opens a file in a permanent tab: a double-click in the explorer. */
async function keep(page: Page, name: string, text: string) {
  await treeItem(page, name).dblclick()
  await expect(activeEditor(page)).toContainText(text)
  await expect(tab(page, name)).not.toHaveAttribute('data-preview')
}

test.beforeEach(async ({ page }) => {
  await openWorkspace(page, FILES)
})

test('switching tabs keeps each tab’s scroll and cursor; a new tab starts at the top (DR-TS-01.1, DR-TS-01.4)', async ({
  page,
}) => {
  await keep(page, 'long.md', 'Paragraph 60.')
  await paragraph(page, 'Paragraph 50\\.').click()
  await page.keyboard.press('End')
  const before = await scrollTop(page)
  expect(before).toBeGreaterThan(200)

  await keep(page, 'other.md', 'Text.')
  expect(await scrollTop(page)).toBe(0)

  await tab(page, 'long.md').click()
  await expect(activeEditor(page)).toBeFocused()
  expect(Math.abs((await scrollTop(page)) - before)).toBeLessThan(5)
  await page.keyboard.type(' typed')
  await expect(paragraph(page, 'Paragraph 50\\.')).toHaveText('Paragraph 50. typed')
})

test('Alt+PgDn, Alt+PgUp and Alt+W work the tabs, not the browser (DR-TS-01.3, DR-TS-03.1, OQ-01)', async ({
  page,
}) => {
  await keep(page, 'long.md', 'Paragraph 60.')
  await keep(page, 'other.md', 'Text.')
  await keep(page, 'third.md', 'Third')
  await activeEditor(page).click()

  await page.keyboard.press('Alt+PageDown')
  await expect(tab(page, 'long.md')).toHaveAttribute('aria-selected', 'true')
  await expect(activeEditor(page)).toBeFocused()
  await page.keyboard.press('Alt+PageUp')
  await expect(tab(page, 'third.md')).toHaveAttribute('aria-selected', 'true')

  await page.keyboard.press('Alt+w')
  expect(await tabNames(page)).toEqual(['long.md', 'other.md'])
  // DR-TS-03.3: the last tab closed, so the one to its left is active.
  await expect(tab(page, 'other.md')).toHaveAttribute('aria-selected', 'true')
  await expect(page).toHaveURL(/\/$/)
})

test('a tab drags to a new place (FR-TS-004)', async ({ page }) => {
  await keep(page, 'long.md', 'Paragraph 60.')
  await keep(page, 'other.md', 'Text.')
  await keep(page, 'third.md', 'Third')
  await tab(page, 'third.md').dragTo(tab(page, 'long.md'))
  expect(await tabNames(page)).toEqual(['third.md', 'long.md', 'other.md'])
  await expect(activeEditor(page)).toContainText('Third')
})

test('each tab autosaves; closing a tab saves it first (DR-TS-03.2, DR-TS-04.1)', async ({
  page,
}) => {
  await keep(page, 'other.md', 'Text.')
  await paragraph(page, 'Text\\.').click()
  await page.keyboard.press('End')
  await page.keyboard.type(' More.')
  await page.keyboard.press('Alt+w')
  await expect(tab(page, 'other.md')).toHaveCount(0)
  expect((await readFile(page, 'other.md')).text).toBe('# Other\n\nText. More.\n')
})

test('a reload brings back every tab, the preview tab and the active one (DR-TS-05.1)', async ({
  page,
}) => {
  await keep(page, 'long.md', 'Paragraph 60.')
  await keep(page, 'third.md', 'Third')
  await treeItem(page, 'other.md').click()
  await expect(activeEditor(page)).toContainText('Text.')
  await tab(page, 'long.md').click()
  await expect(tab(page, 'long.md')).toHaveAttribute('aria-selected', 'true')

  await page.reload()
  await expect(activeEditor(page)).toContainText('Paragraph 60.')
  expect(await tabNames(page)).toEqual(['long.md', 'third.md', 'other.md'])
  await expect(tab(page, 'long.md')).toHaveAttribute('aria-selected', 'true')
  await expect(tab(page, 'other.md')).toHaveAttribute('data-preview', 'true')
  // DR-TS-05.3: the others open their files when first shown.
  await expect(page.locator('[role="tabpanel"]')).toHaveCount(1)
  await tab(page, 'third.md').click()
  await expect(activeEditor(page)).toContainText('Third')
})

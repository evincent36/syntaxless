// One editing surface, uninterrupted (KIMP-024), in a real browser: scrolling, focus and page
// loads are what jsdom can't show.

import { expect, type Page, test } from '@playwright/test'
import { openWorkspace, readFile, treeItem } from './helpers.ts'

const LONG_DOC = ['# Long document', ...Array.from({ length: 60 }, (_, i) => `Paragraph ${i + 1}.`)]
  .join('\n\n')
  .concat('\n')

const paragraph = (page: Page, text: string) =>
  page.locator('.ProseMirror p', { hasText: new RegExp(`^${text}`) })
const scrollTop = (page: Page) => page.getByRole('main').evaluate((element) => element.scrollTop)

test.beforeEach(async ({ page }) => {
  await openWorkspace(page, { 'long.md': LONG_DOC, 'other.md': '# Other\n\nText.\n' })
  await treeItem(page, 'long.md').click()
  await expect(page.locator('.ProseMirror')).toContainText('Paragraph 60.')
})

test('the editor is the only view of the document (DR-SE-01.1)', async ({ page }) => {
  await expect(page.locator('.ProseMirror')).toHaveCount(1)
  await expect(page.locator('.ProseMirror')).toHaveAttribute('contenteditable', 'true')
  await page.getByRole('menuitem', { name: 'View' }).click()
  await expect(page.getByRole('menuitem', { name: /preview|source/i })).toHaveCount(0)
})

test('autosave and the disk check keep the cursor, scroll and focus (DR-SE-02.1)', async ({
  page,
}) => {
  await paragraph(page, 'Paragraph 50\\.').click()
  await page.keyboard.press('End')
  const before = await scrollTop(page)
  expect(before).toBeGreaterThan(200)

  await page.keyboard.type(' one')
  await expect
    .poll(async () => (await readFile(page, 'long.md')).text)
    .toContain('Paragraph 50. one')
  // Past the next background check for changes on disk (every 2 s).
  await page.waitForTimeout(2500)

  expect(Math.abs((await scrollTop(page)) - before)).toBeLessThan(5)
  await page.keyboard.type(' two')
  await expect(paragraph(page, 'Paragraph 50\\.')).toHaveText('Paragraph 50. one two')
})

test('switching files loads the new file without reloading the page (DR-SE-02.2)', async ({
  page,
}) => {
  await page.evaluate(() => ((window as unknown as { loadMarker: number }).loadMarker = 1))
  await treeItem(page, 'other.md').click()
  await expect(page.locator('.ProseMirror')).toContainText('Text.')
  await treeItem(page, 'long.md').click()
  await expect(page.locator('.ProseMirror')).toContainText('Paragraph 60.')
  expect(await page.evaluate(() => (window as unknown as { loadMarker?: number }).loadMarker)).toBe(
    1,
  )
})

test('a file opened from the explorer again opens at the top (OQ-02)', async ({ page }) => {
  await paragraph(page, 'Paragraph 50\\.').click()
  expect(await scrollTop(page)).toBeGreaterThan(200)
  await treeItem(page, 'other.md').click()
  await expect(page.locator('.ProseMirror')).toContainText('Text.')
  await treeItem(page, 'long.md').click()
  await expect(page.locator('.ProseMirror')).toContainText('Paragraph 60.')
  await expect.poll(() => scrollTop(page)).toBe(0)
})

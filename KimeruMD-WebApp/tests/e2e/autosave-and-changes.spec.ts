// Autosave (KIMP-031) and external changes (KIMP-026) in a real browser: what jsdom can't show,
// such as the cursor, scrolling and undo history.

import { expect, type Page, test } from '@playwright/test'
import { activeEditor, activePanel, openWorkspace, readFile, seed, treeItem } from './helpers.ts'

const LONG_DOC = ['# Long document', ...Array.from({ length: 60 }, (_, i) => `Paragraph ${i + 1}.`)]
  .join('\n\n')
  .concat('\n')

const paragraph = (page: Page, text: string) =>
  page.locator('[data-active] .ProseMirror p', { hasText: new RegExp(`^${text}`) })

test.beforeEach(async ({ page }) => {
  await openWorkspace(page, { 'long.md': LONG_DOC, 'other.md': '# Other\n' })
  await treeItem(page, 'long.md').click()
  await expect(activeEditor(page)).toContainText('Paragraph 60.')
})

test('autosaves after a pause without moving the cursor or losing undo (DR-AS-01.1, DR-AS-01.2)', async ({
  page,
}) => {
  await paragraph(page, 'Paragraph 3\\.').click()
  await page.keyboard.press('End')
  await page.keyboard.type(' one')
  await expect
    .poll(async () => (await readFile(page, 'long.md')).text)
    .toContain('Paragraph 3. one')
  await expect(page.getByTestId('save-status')).toHaveText('Saved')

  await page.keyboard.type(' two')
  await expect
    .poll(async () => (await readFile(page, 'long.md')).text)
    .toContain('Paragraph 3. one two')

  await page.keyboard.press('Control+z')
  await expect(paragraph(page, 'Paragraph 3\\.')).toHaveText('Paragraph 3. one')
})

test('reloads a file changed on disk, keeping the cursor block, scroll and focus (FR-EC-003, FR-EC-005)', async ({
  page,
}) => {
  const main = activePanel(page)
  await paragraph(page, 'Paragraph 50\\.').click()
  const scrollTop = await main.evaluate((element) => element.scrollTop)
  expect(scrollTop).toBeGreaterThan(200)

  await seed(page, { 'long.md': LONG_DOC.replace('Paragraph 1.', 'Paragraph 1 changed.') })
  await expect(activeEditor(page)).toContainText('Paragraph 1 changed.')
  await expect(page.getByTestId('status-note')).toHaveText('Reloaded: changed on disk')
  // KIMP-016 DR-UR-02.3: the reload starts an empty history.
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled()
  expect(Math.abs((await main.evaluate((element) => element.scrollTop)) - scrollTop)).toBeLessThan(
    5,
  )

  await page.keyboard.type('Z')
  await expect(paragraph(page, 'ZParagraph 50\\.')).toHaveCount(1)

  // The reload cleared undo history: undo removes the Z, but not the change made on disk.
  await page.keyboard.press('Control+z')
  await page.keyboard.press('Control+z')
  await expect(activeEditor(page)).toContainText('Paragraph 1 changed.')
  await expect(paragraph(page, 'Paragraph 50\\.')).toHaveText('Paragraph 50.')
})

test('asks when both sides changed, and Keep mine writes my version (DR-EC-03.1, FR-EC-007)', async ({
  page,
}) => {
  await paragraph(page, 'Paragraph 2\\.').click()
  await page.keyboard.press('End')
  await page.keyboard.type(' mine')
  await seed(page, { 'long.md': '# Theirs\n' })
  const banner = page.getByRole('alertdialog', { name: 'Changed on disk' })
  await expect(banner).toBeVisible()
  await expect(page.getByTestId('save-status')).toHaveText('Changed on disk')
  expect((await readFile(page, 'long.md')).text).toBe('# Theirs\n')

  await banner.getByRole('button', { name: 'Keep mine' }).click()
  await expect(page.getByTestId('save-status')).toHaveText('Saved')
  expect((await readFile(page, 'long.md')).text).toBe(
    LONG_DOC.replace('Paragraph 2.', 'Paragraph 2. mine'),
  )
})

test('shows files created by other tools in the explorer (DR-EC-04.2)', async ({ page }) => {
  await seed(page, { 'docs/added.md': '# Added\n' })
  await expect(treeItem(page, 'docs')).toBeVisible()
  await treeItem(page, 'docs').click()
  await expect(treeItem(page, 'added.md')).toBeVisible()
  await expect(treeItem(page, 'long.md')).toHaveAttribute('aria-selected', 'true')
})

// Unsupported content shown raw and edited in place (KIMP-023 HLR-UC-02), in a real browser:
// typing into the raw text and the saved file, line by line.

import { expect, test } from '@playwright/test'
import { activeEditor, openWorkspace, readFile, treeItem } from './helpers.ts'

const DOC = [
  '# Raw content',
  '',
  '<!-- A one-line comment -->',
  '',
  '<details>',
  '<summary>More</summary>',
  '',
  'Inside the details.',
  '',
  '</details>',
  '',
  '<!--',
  'TODO: first',
  'TODO: second',
  '-->',
  '',
  'Text with <kbd>Ctrl</kbd> and a note[^1].',
  '',
  '[^1]: The footnote.',
  '',
  '$$',
  'x^2',
  '$$',
  '',
  'Last paragraph.',
  '',
].join('\n')

test.beforeEach(async ({ page }) => {
  await openWorkspace(page, { 'raw.md': DOC })
  await treeItem(page, 'raw.md').click()
  await expect(activeEditor(page)).toContainText('Last paragraph.')
})

test('shows unsupported content raw and labelled (DR-UC-02.1, DR-UC-02.3)', async ({ page }) => {
  await expect(page.locator('.kimeru-raw-block')).toHaveCount(4)
  await expect(page.getByRole('textbox', { name: 'HTML comment' })).toHaveValue(
    '<!-- A one-line comment -->',
  )
  await expect(page.getByRole('button', { name: 'Expand comment' })).toBeVisible()
  await expect(page.locator('sup')).toHaveText('[^1]')
})

test('typing into raw HTML saves it as typed, changing only its line (DR-UC-02.2)', async ({
  page,
}) => {
  const raw = page.getByRole('textbox', { name: 'Raw HTML' }).first()
  await expect(raw).toHaveValue('<details>\n<summary>More</summary>')
  await raw.click()
  await page.keyboard.press('Control+Home')
  await page.keyboard.press('End')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.type(' open')
  await expect
    .poll(async () => (await readFile(page, 'raw.md')).text)
    .toBe(DOC.replace('<details>', '<details open>'))
  await expect(page.getByTestId('save-status')).toHaveText('Saved')
  await expect(raw).toBeFocused()
})

test('a long comment expands to edit and collapses again (DR-UC-02.3)', async ({ page }) => {
  await page.getByRole('button', { name: 'Expand comment' }).click()
  const comment = page.getByRole('textbox', { name: 'HTML comment' }).nth(1)
  await expect(comment).toBeFocused()
  await page.keyboard.press('Control+End')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('End')
  await page.keyboard.type(' (done)')
  await expect
    .poll(async () => (await readFile(page, 'raw.md')).text)
    .toBe(DOC.replace('TODO: second', 'TODO: second (done)'))
  await page.getByRole('button', { name: 'Collapse comment' }).click()
  await expect(page.getByRole('textbox', { name: 'HTML comment' })).toHaveCount(1)
})

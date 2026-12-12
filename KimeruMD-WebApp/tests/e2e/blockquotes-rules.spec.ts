// Blockquotes and horizontal rules in a real browser (KIMP-015): how they look, Ctrl+Shift+B,
// typing `> ` and `---`, and leaving a quote with Enter. Each change is saved and checked.

import { expect, type Page, test } from '@playwright/test'
import { activeEditor, openWorkspace, readFile, treeItem } from './helpers.ts'

const DOC = ['Intro paragraph.', '', '> Quoted.', '', '---', '', 'Last paragraph.', ''].join('\n')

const editor = (page: Page) => activeEditor(page)
const paragraph = (page: Page, text: string) =>
  page.locator('[data-active] .ProseMirror p', { hasText: text })

test.beforeEach(async ({ page }) => {
  await openWorkspace(page, { 'notes.md': DOC })
  await treeItem(page, 'notes.md').click()
  await expect(editor(page)).toContainText('Last paragraph.')
})

async function saved(page: Page) {
  await page.keyboard.press('Control+s')
  await expect(page.getByTestId('save-status')).toHaveText('Saved')
  return (await readFile(page, 'notes.md')).text
}

test('a blockquote has a left border and a rule is a divider (DR-BQ-01.1, DR-BQ-02.1)', async ({
  page,
}) => {
  // Crepe draws the left border as a bar in the quote's ::before.
  const bar = await editor(page)
    .locator('blockquote')
    .evaluate((el) => {
      const style = getComputedStyle(el, '::before')
      return { width: parseFloat(style.width), left: style.left, colour: style.backgroundColor }
    })
  expect(bar.width).toBeGreaterThan(0)
  expect(bar.left).toBe('0px')
  expect(bar.colour).not.toBe('rgba(0, 0, 0, 0)')
  await expect(editor(page).locator('hr')).toBeVisible()
})

test('Ctrl+Shift+B wraps the current block in a blockquote (DR-BQ-01.2)', async ({ page }) => {
  await paragraph(page, 'Intro paragraph.').click()
  await page.keyboard.press('Control+Shift+B')
  await expect(editor(page).locator('blockquote', { hasText: 'Intro paragraph.' })).toBeVisible()
  expect(await saved(page)).toBe(DOC.replace('Intro paragraph.', '> Intro paragraph.'))
})

test('typing > starts a quote and Enter on an empty last line leaves it (DR-BQ-01.2, DR-BQ-01.3)', async ({
  page,
}) => {
  await paragraph(page, 'Last paragraph.').click()
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await page.keyboard.type('> Typed quote.')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await page.keyboard.type('After.')
  await expect(editor(page).locator('blockquote', { hasText: 'Typed quote.' })).toBeVisible()
  await expect(editor(page).locator('blockquote', { hasText: 'After.' })).toHaveCount(0)
  expect(await saved(page)).toBe(DOC + '\n> Typed quote.\n\nAfter.\n')
})

test('typing --- inserts a rule and keeps typing below it (DR-BQ-02.1)', async ({ page }) => {
  await paragraph(page, 'Last paragraph.').click()
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await page.keyboard.type('---')
  await page.keyboard.type('Below.')
  await expect(editor(page).locator('hr')).toHaveCount(2)
  expect(await saved(page)).toBe(DOC + '\n---\n\nBelow.\n')
})

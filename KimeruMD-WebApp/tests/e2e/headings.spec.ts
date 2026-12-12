// Headings and paragraphs in a real browser (KIMP-008): sizes, the Ctrl+Alt shortcuts, typing
// `#`s, and Shift+Enter. Each change is saved and checked against the file's lines.

import { expect, type Page, test } from '@playwright/test'
import { activeEditor, openWorkspace, readFile, treeItem } from './helpers.ts'

const DOC = [
  '# One',
  '',
  '## Two',
  '',
  '### Three',
  '',
  '#### Four',
  '',
  '##### Five',
  '',
  '###### Six',
  '',
  'A paragraph.',
  '',
  'Last paragraph.',
  '',
].join('\n')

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

test('headings 1 to 6 have distinct sizes, larger than body text (DR-HD-01.1)', async ({
  page,
}) => {
  const sizes = await editor(page).evaluate((el) =>
    ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p'].map((tag) =>
      parseFloat(getComputedStyle(el.querySelector(tag)!).fontSize),
    ),
  )
  for (let i = 1; i < sizes.length; i++) expect(sizes[i]).toBeLessThan(sizes[i - 1])
})

test('Ctrl+Alt+1 to 6 set heading levels and Ctrl+Alt+0 a paragraph (FR-HD-002)', async ({
  page,
}) => {
  await paragraph(page, 'A paragraph.').click()
  for (const level of [1, 2, 3, 4, 5, 6]) {
    await page.keyboard.press(`Control+Alt+${level}`)
    await expect(editor(page).locator(`h${level}`, { hasText: 'A paragraph.' })).toBeVisible()
  }
  expect(await saved(page)).toBe(DOC.replace('A paragraph.', '###### A paragraph.'))
  await page.keyboard.press('Control+Alt+0')
  await expect(paragraph(page, 'A paragraph.')).toBeVisible()
  expect(await saved(page)).toBe(DOC)
})

test('typing # to ###### and a space starts a heading (FR-HD-003)', async ({ page }) => {
  await paragraph(page, 'Last paragraph.').click()
  await page.keyboard.press('End')
  for (const level of [1, 2, 3, 4, 5, 6]) {
    // Enter at the end of a block, heading or paragraph, starts a new paragraph.
    await page.keyboard.press('Enter')
    await page.keyboard.type(`${'#'.repeat(level)} Typed ${level}`)
    await expect(editor(page).locator(`h${level}`, { hasText: `Typed ${level}` })).toBeVisible()
  }
  const added = [1, 2, 3, 4, 5, 6].map((level) => `\n${'#'.repeat(level)} Typed ${level}\n`)
  expect(await saved(page)).toBe(DOC + added.join(''))
})

test('Shift+Enter inserts a hard line break, kept on save (FR-HD-001, DR-HD-01.2)', async ({
  page,
}) => {
  await paragraph(page, 'A paragraph.').click()
  await page.keyboard.press('End')
  await page.keyboard.press('Shift+Enter')
  await page.keyboard.type('Second line.')
  await expect(paragraph(page, 'A paragraph.').locator('br')).toHaveCount(1)
  expect(await saved(page)).toBe(DOC.replace('A paragraph.', 'A paragraph.\\\nSecond line.'))
})

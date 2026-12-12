// Lists in a real browser (KIMP-010): how they look, the Ctrl+Shift+8/7/9 shortcuts, typing a
// marker, Enter, Tab and Shift+Tab, and ticking a task item with a click. Each change is saved and
// checked.

import { expect, type Page, test } from '@playwright/test'
import { activeEditor, openWorkspace, readFile, treeItem } from './helpers.ts'

const DOC = [
  'Intro paragraph.',
  '',
  '- bullet one',
  '- bullet two',
  '',
  '1. number one',
  '2. number two',
  '',
  '- [ ] todo',
  '- [x] done',
  '',
  'Last paragraph.',
  '',
].join('\n')

const editor = (page: Page) => activeEditor(page)
const paragraph = (page: Page, text: string) =>
  page.locator('[data-active] .ProseMirror p', { hasText: text })
const item = (page: Page, text: string) =>
  page.locator('[data-active] .ProseMirror li.list-item', { hasText: text }).last()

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

async function endOf(page: Page, text: string) {
  await paragraph(page, text).click()
  await page.keyboard.press('End')
}

test('bullets, numbers and checkboxes are shown (DR-LS-01.1, DR-LS-01.2)', async ({ page }) => {
  await expect(item(page, 'bullet one').locator('.label')).toHaveClass(/bullet/)
  await expect(item(page, 'number two').locator('.label-wrapper')).toContainText('2.')
  await expect(item(page, 'todo').locator('.label')).toHaveClass(/unchecked/)
  await expect(item(page, 'done').locator('.label')).toHaveClass(/(^|\s)checked/)
})

test('clicking a checkbox ticks and unticks the item (DR-LS-01.2)', async ({ page }) => {
  await item(page, 'todo').locator('.label-wrapper').click()
  await item(page, 'done').locator('.label-wrapper').click()
  await expect(item(page, 'todo').locator('.label')).toHaveClass(/(^|\s)checked/)
  expect(await saved(page)).toBe(DOC.replace('- [ ] todo\n- [x] done', '- [x] todo\n- [ ] done'))
})

test('Ctrl+Shift+7, 9 and 8 make lists (FR-LS-001)', async ({ page }) => {
  await paragraph(page, 'Intro paragraph.').click()
  await page.keyboard.press('Control+Shift+7')
  await expect(item(page, 'Intro paragraph.').locator('.label-wrapper')).toContainText('1.')
  const numbered = DOC.replace('Intro paragraph.', '1. Intro paragraph.')
  expect(await saved(page)).toBe(numbered)

  // Below a `-` task list, a new list takes `*` so the two stay apart and that list keeps its lines.
  await paragraph(page, 'Last paragraph.').click()
  await page.keyboard.press('Control+Shift+9')
  await expect(item(page, 'Last paragraph.').locator('.label')).toHaveClass(/unchecked/)
  expect(await saved(page)).toBe(numbered.replace('Last paragraph.', '* [ ] Last paragraph.'))

  await page.keyboard.press('Control+Shift+8')
  await expect(item(page, 'Last paragraph.').locator('.label')).toHaveClass(/bullet/)
  expect(await saved(page)).toBe(numbered.replace('Last paragraph.', '* Last paragraph.'))
})

test('a list shortcut switches the list it is in (DR-LS-02.2)', async ({ page }) => {
  await endOf(page, 'bullet two')
  await page.keyboard.press('Control+Shift+7')
  await expect(editor(page).locator('ol')).toHaveCount(2)
  expect(await saved(page)).toBe(
    // It's next to a numbered list, so it takes `)` and that list keeps its lines.
    DOC.replace('- bullet one\n- bullet two', '1) bullet one\n2) bullet two'),
  )
})

test('typing - [ ] starts a task list, and Enter on an empty item ends it (DR-LS-01.1, DR-LS-01.3)', async ({
  page,
}) => {
  await endOf(page, 'Last paragraph.')
  await page.keyboard.press('Enter')
  await page.keyboard.type('- [ ] first')
  await page.keyboard.press('Enter')
  await page.keyboard.type('second')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await page.keyboard.type('After.')
  await expect(paragraph(page, 'After.')).toBeVisible()
  await expect(item(page, 'After.')).toHaveCount(0)
  expect(await saved(page)).toBe(DOC + '\n- [ ] first\n- [ ] second\n\nAfter.\n')
})

test('Tab indents an item and Shift+Tab outdents it (DR-LS-02.1)', async ({ page }) => {
  await endOf(page, 'bullet two')
  await page.keyboard.press('Tab')
  await expect(item(page, 'bullet one').locator('ul li', { hasText: 'bullet two' })).toBeVisible()
  expect(await saved(page)).toBe(DOC.replace('- bullet two', '  - bullet two'))
  await page.keyboard.press('Shift+Tab')
  expect(await saved(page)).toBe(DOC)
})

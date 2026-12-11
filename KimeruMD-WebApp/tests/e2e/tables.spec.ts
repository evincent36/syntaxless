// Tables in a real browser (KIMP-011): inserting from the top bar, typing in cells, Tab, and
// Crepe's row and column handles with KimeruMD's No alignment and Delete table buttons. Each
// change is saved and the file compared in full.

import { expect, type Page, test } from '@playwright/test'
import { openWorkspace, readFile, treeItem } from './helpers.ts'

const TABLE = ['| Name | Kind |', '|---|---|', '| alpha | one |', '| beta | two |']
const DOC = ['Intro paragraph.', '', ...TABLE, '', 'Last paragraph.', ''].join('\n')
const withTable = (lines: string[]) => DOC.replace(TABLE.join('\n'), lines.join('\n'))

const editor = (page: Page) => page.locator('.ProseMirror')
const cell = (page: Page, text: string) =>
  page.locator('.ProseMirror .milkdown-table-block :is(td, th)', { hasText: text })
const columnHandle = (page: Page) => page.locator('[data-role="col-drag-handle"]')
const rowHandle = (page: Page) => page.locator('[data-role="row-drag-handle"]')
// Crepe's top bar buttons have no labels: this is the one with Crepe's table icon.
const topBarTable = (page: Page) =>
  page.locator('.milkdown-top-bar .top-bar-item:has(path[d^="M20 3H5C3.9"])')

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

/** Hovers `text`'s cell and clicks the column (or row) handle, which opens its button group. */
async function openHandle(page: Page, text: string, which: 'column' | 'row') {
  // Crepe reopens a handle's buttons after an alignment only once a cell has been clicked.
  await cell(page, text).click()
  await cell(page, text).hover()
  const handle = which === 'column' ? columnHandle(page) : rowHandle(page)
  await expect(handle).toHaveAttribute('data-show', 'true')
  const group = handle.locator('.button-group')
  await handle.click()
  await expect(group).toHaveAttribute('data-show', 'true')
  return group
}

test('the top bar inserts a 3 × 3 table with no column alignment (DR-TA-01.1, FR-TA-003)', async ({
  page,
}) => {
  await page.locator('.ProseMirror p', { hasText: 'Last paragraph.' }).click()
  await page.keyboard.press('End')
  await topBarTable(page).click()
  await expect(page.locator('.ProseMirror table.children')).toHaveCount(2)
  // Crepe leaves the cursor where it was, so click into the new table's first cell.
  await page.locator('.ProseMirror .milkdown-table-block').last().locator('th').first().click()
  await page.keyboard.type('h1')
  await page.keyboard.press('Tab')
  await page.keyboard.type('h2')
  expect(await saved(page)).toBe(
    DOC + ['', '| h1 | h2 | |', '| - | - | - |', '| | | |', '| | | |', ''].join('\n'),
  )
})

test('typing in a cell, a pipe, and Tab in the last cell (DR-TA-02.1, FR-TA-001, FR-TA-002)', async ({
  page,
}) => {
  // Tab from the cell before selects the cell's text; End puts the cursor after it.
  await cell(page, 'beta').click()
  await page.keyboard.press('Tab')
  await page.keyboard.press('End')
  await page.keyboard.type(' a|b')
  await page.keyboard.press('Tab')
  await page.keyboard.type('new')
  await page.keyboard.press('Tab')
  await page.keyboard.type('row')
  expect(await saved(page)).toBe(
    withTable([
      '| Name | Kind |',
      '| - | - |',
      '| alpha | one |',
      '| beta | two a\\|b |',
      '| new | row |',
    ]),
  )
})

test('the column handle sets alignment, including none (DR-TA-02.3, OQ-04)', async ({ page }) => {
  let group = await openHandle(page, 'Kind', 'column')
  // Crepe's buttons: left, centre, right; then KimeruMD's No alignment.
  await group.locator('button').nth(1).click()
  expect(await saved(page)).toBe(
    withTable(['| Name | Kind |', '| - | :-: |', '| alpha | one |', '| beta | two |']),
  )
  group = await openHandle(page, 'Kind', 'column')
  await group.getByRole('button', { name: 'No alignment' }).click()
  // The table is as it was loaded again, so preserveSource writes its original lines.
  expect(await saved(page)).toBe(DOC)
})

test('the handles add and delete rows and columns (DR-TA-02.2)', async ({ page }) => {
  // Crepe's delete buttons are the last of its own in each group, before Delete table.
  let group = await openHandle(page, 'alpha', 'row')
  await group.locator('button:not([aria-label])').last().click()
  group = await openHandle(page, 'Kind', 'column')
  await group.locator('button:not([aria-label])').last().click()
  expect(await saved(page)).toBe(withTable(['| Name |', '| - |', '| beta |']))
})

test('Delete table removes the whole table (DR-TA-02.4, OQ-05)', async ({ page }) => {
  const group = await openHandle(page, 'alpha', 'row')
  await group.getByRole('button', { name: 'Delete table' }).click()
  await expect(page.locator('.ProseMirror .milkdown-table-block')).toHaveCount(0)
  expect(await saved(page)).toBe(DOC.replace(TABLE.join('\n') + '\n\n', ''))
})

test('Delete table is on the column handle too', async ({ page }) => {
  const group = await openHandle(page, 'Kind', 'column')
  await group.getByRole('button', { name: 'Delete table' }).click()
  await expect(page.locator('.ProseMirror .milkdown-table-block')).toHaveCount(0)
})

test('a row is dragged by its handle to another place (DR-TA-02.5)', async ({ page }) => {
  await cell(page, 'beta').hover()
  await expect(rowHandle(page)).toHaveAttribute('data-show', 'true')
  const from = (await rowHandle(page).boundingBox())!
  const to = (await cell(page, 'alpha').boundingBox())!
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(to.x + 10, to.y + 2, { steps: 10 })
  await page.mouse.up()
  expect(await saved(page)).toBe(
    withTable(['| Name | Kind |', '| - | - |', '| beta | two |', '| alpha | one |']),
  )
})

// The menu bar (KIMP-006) and keyboard shortcuts (KIMP-017) in a real browser: menus from the
// keyboard, Alt and F10, the clipboard items, and shortcuts the browser also uses. The commands'
// round-trips are in markdown-processing/menu-commands.test.ts.

import { expect, type Page, test } from '@playwright/test'
import { activeEditor, openWorkspace, readFile, treeItem } from './helpers.ts'

const DOC = ['# Notes', '', 'Plain words here.', '', 'Last paragraph.', ''].join('\n')

const editor = (page: Page) => activeEditor(page)
const paragraph = (page: Page, text: string) =>
  page.locator('[data-active] .ProseMirror p', { hasText: text })
const menuBar = (page: Page) => page.getByRole('menubar', { name: 'Menu bar' })
const trigger = (page: Page, name: string) => menuBar(page).getByRole('menuitem', { name })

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

test('F10, arrows and Enter run a menu item, and the edit saves (DR-MN-02.1)', async ({ page }) => {
  await endOf(page, 'Plain words')
  await page.keyboard.press('F10')
  await expect(trigger(page, 'File')).toBeFocused()
  // Radix records the focused trigger on the next render; a person never presses that fast.
  await page.evaluate(() => new Promise(requestAnimationFrame))
  // File → Edit → Format, open it, down to Heading 2. Each arrow waits for the focus to move.
  for (const name of ['Edit', 'Format']) {
    await page.keyboard.press('ArrowRight')
    await expect(trigger(page, name)).toBeFocused()
    await page.evaluate(() => new Promise(requestAnimationFrame))
  }
  await page.keyboard.press('Enter')
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  await menu.getByRole('menuitemcheckbox', { name: /^Heading 2/ }).focus()
  await page.keyboard.press('Enter')
  await expect(menu).toHaveCount(0)
  await expect(editor(page)).toBeFocused()
  expect(await saved(page)).toBe(DOC.replace('Plain words here.', '## Plain words here.'))
})

test('Alt on its own focuses the menu bar, and Escape gives the focus back (OQ-02)', async ({
  page,
}) => {
  await endOf(page, 'Plain words')
  await page.keyboard.press('Alt')
  await expect(trigger(page, 'File')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(editor(page)).toBeFocused()
  // The cursor is where it was: typing goes on at the end of the paragraph.
  await page.keyboard.type('!')
  expect(await saved(page)).toBe(DOC.replace('Plain words here.', 'Plain words here.!'))
})

test('a menu shows the current state: check marks and disabled items (FR-MN-007)', async ({
  page,
}) => {
  await endOf(page, 'Plain words')
  await page.keyboard.press('Shift+Home')
  await page.keyboard.press('Control+b')
  await trigger(page, 'Format').click()
  const menu = page.getByRole('menu')
  await expect(menu.getByRole('menuitemcheckbox', { name: /^Bold/ })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await expect(menu.getByRole('menuitemcheckbox', { name: /^Italic/ })).toHaveAttribute(
    'aria-checked',
    'false',
  )
  await page.keyboard.press('Escape')
  await trigger(page, 'Edit').click()
  await expect(page.getByRole('menuitem', { name: /^Undo/ })).toBeEnabled()
  await expect(page.getByRole('menuitem', { name: /^Redo/ })).toBeDisabled()
})

test('Edit > Copy and Paste go through the clipboard (FR-MN-002, OQ-04)', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await endOf(page, 'Plain words')
  await page.keyboard.press('Shift+Home')
  await trigger(page, 'Edit').click()
  await page.getByRole('menuitem', { name: /^Copy/ }).click()
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe('Plain words here.')
  await endOf(page, 'Last paragraph')
  await trigger(page, 'Edit').click()
  await page
    .getByRole('menuitem')
    .filter({ hasText: /^PasteCtrl\+V$/ })
    .click()
  await expect(paragraph(page, 'Last paragraph')).toHaveText('Last paragraph.Plain words here.')
  expect(await saved(page)).toBe(DOC.replace('Last paragraph.', 'Last paragraph.Plain words here.'))
})

test('Edit > Paste as plain text drops the formatting', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.evaluate(() =>
    navigator.clipboard.write([
      new ClipboardItem({
        'text/html': new Blob(['<strong>Bold</strong> text'], { type: 'text/html' }),
        'text/plain': new Blob(['Bold text'], { type: 'text/plain' }),
      }),
    ]),
  )
  await endOf(page, 'Last paragraph')
  await trigger(page, 'Edit').click()
  await page.getByRole('menuitem', { name: /^Paste as plain text/ }).click()
  await expect(paragraph(page, 'Last paragraph')).toHaveText('Last paragraph.Bold text')
  expect(await saved(page)).toBe(DOC.replace('Last paragraph.', 'Last paragraph.Bold text'))
})

test('Ctrl+/ shows the shortcuts, and Ctrl+P opens Quick open, not Print (DR-KS-02.3)', async ({
  page,
}) => {
  await endOf(page, 'Plain words')
  await page.keyboard.press('Control+/')
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.keyboard.press('Control+p')
  await expect(page.getByRole('dialog', { name: /Quick open/i })).toBeVisible()
})

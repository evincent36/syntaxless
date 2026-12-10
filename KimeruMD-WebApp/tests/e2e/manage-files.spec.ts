// Creating, renaming and deleting files and folders in a real browser (KIMP-001, KIMP-033), with
// real File System Access handles, including the browser's own move() (see helpers.ts).

import { expect, type Page, test } from '@playwright/test'
import { openWorkspace, readFile, treeItem } from './helpers.ts'

const GUIDE = '# Guide\r\n\r\nKeep CRLF.\r\n'

test.beforeEach(async ({ page }) => {
  await openWorkspace(page, {
    'CLAUDE.md': '# Claude\n',
    'docs/guide.md': GUIDE,
    'docs/logo.png': 'png bytes',
  })
})

/** Whether a file or folder exists in the test folder. */
function exists(page: Page, path: string): Promise<boolean> {
  return page.evaluate(async (path) => {
    const parts = path.split('/')
    const name = parts.pop()!
    try {
      let dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('repo')
      for (const part of parts) dir = await dir.getDirectoryHandle(part)
      for await (const key of dir.keys()) if (key === name) return true
      return false
    } catch {
      return false
    }
  }, path)
}

test('Alt+N creates a file in the selected folder, and typing in it autosaves', async ({
  page,
}) => {
  await treeItem(page, 'docs').click()
  await page.keyboard.press('Alt+n')
  await page.getByRole('textbox', { name: 'New file name' }).fill('setup')
  await page.keyboard.press('Enter')
  await expect(treeItem(page, 'setup.md')).toHaveAttribute('aria-current', 'page')
  expect((await readFile(page, 'docs/setup.md')).text).toBe('')
  // The cursor is already in the first line.
  await page.keyboard.type('Hello')
  await expect(page.getByTestId('save-status')).toHaveText('Saved', { timeout: 5000 })
  await expect.poll(async () => (await readFile(page, 'docs/setup.md')).text).toBe('Hello\n')
})

test('the context menu creates a folder that stays while empty', async ({ page }) => {
  await treeItem(page, 'docs').click({ button: 'right' })
  await page.getByRole('menuitem', { name: /New folder/ }).click()
  await page.getByRole('textbox', { name: 'New folder name' }).fill('adr')
  await page.keyboard.press('Enter')
  await expect(treeItem(page, 'adr')).toBeVisible()
  expect(await exists(page, 'docs/adr')).toBe(true)
  // Several rounds of external-change checks rescan the tree.
  await page.waitForTimeout(4500)
  await expect(treeItem(page, 'adr')).toBeVisible()
})

test('F2 renames the current file, which stays open', async ({ page }) => {
  await treeItem(page, 'docs').click()
  await treeItem(page, 'guide.md').click()
  await expect(page.locator('.ProseMirror')).toContainText('Guide')
  await page.getByRole('tree').press('F2')
  await page.getByRole('textbox', { name: 'New name' }).fill('intro.md')
  await page.keyboard.press('Enter')
  await expect(treeItem(page, 'intro.md')).toHaveAttribute('aria-current', 'page')
  await expect(page.getByTestId('file-path')).toHaveText('docs/intro.md')
  expect((await readFile(page, 'docs/intro.md')).text).toBe(GUIDE)
  expect(await exists(page, 'docs/guide.md')).toBe(false)
  // No "deleted" banner after the next checks.
  await page.waitForTimeout(2500)
  await expect(page.getByTestId('save-status')).toHaveText('Saved')
})

test('renames a folder with its non-Markdown files', async ({ page }) => {
  await treeItem(page, 'docs').click({ button: 'right' })
  await page.getByRole('menuitem', { name: /Rename/ }).click()
  await page.getByRole('textbox', { name: 'New name' }).fill('documentation')
  await page.keyboard.press('Enter')
  await expect(treeItem(page, 'documentation')).toBeVisible()
  // Edge and Chrome can't move() a folder, so it's copied and then deleted. A rescan during the
  // copy can show the new folder before the old one is gone.
  await expect.poll(() => exists(page, 'docs')).toBe(false)
  await expect(treeItem(page, 'docs')).toHaveCount(0)
  expect((await readFile(page, 'documentation/logo.png')).text).toBe('png bytes')
  expect((await readFile(page, 'documentation/guide.md')).text).toBe(GUIDE)
})

test('Delete asks, then deletes the current file and clears the editor', async ({ page }) => {
  await treeItem(page, 'CLAUDE.md').click()
  await expect(page.locator('.ProseMirror')).toContainText('Claude')
  await page.getByRole('tree').press('Delete')
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toContainText('Delete CLAUDE.md?')
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect(treeItem(page, 'CLAUDE.md')).toHaveCount(0)
  await expect(page.locator('.ProseMirror')).toHaveCount(0)
  expect(await exists(page, 'CLAUDE.md')).toBe(false)
})

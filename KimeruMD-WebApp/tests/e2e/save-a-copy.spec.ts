// Save a copy (KIMP-004) in a real browser, with real File System Access handles. The save dialog
// can't be driven by Playwright, so it's replaced with a file in the test folder (see helpers.ts).

import { expect, test } from '@playwright/test'
import { activeEditor, openWorkspace, readFile, treeItem } from './helpers.ts'

const RULES = '---\r\npaths:\r\n  - "src/**"\r\n---\r\n\r\n# Frontend rules\r\n\r\nUse React.\r\n'
const EDITED = RULES.replace('paths:\r\n  - "src/**"', 'paths: []')

async function openRules(page: import('@playwright/test').Page) {
  await openWorkspace(page, { 'CLAUDE.md': '# Claude\n', '.claude/rules/frontend.md': RULES })
  await treeItem(page, '.claude').click()
  await treeItem(page, 'rules').click()
  await treeItem(page, 'frontend.md').click()
  await expect(activeEditor(page)).toContainText('Frontend rules')
}

test('Ctrl+Shift+S writes the edited Markdown to a new file and leaves the open file alone', async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.showSaveFilePicker = async () => {
      const repo = await (await navigator.storage.getDirectory()).getDirectoryHandle('repo')
      return repo.getFileHandle('frontend-copy.md', { create: true })
    }
  })
  await openRules(page)
  await page.getByLabel('Frontmatter YAML').fill('paths: []')
  await page.getByRole('heading', { name: 'Frontend rules' }).click()
  await page.keyboard.press('Control+Shift+s')
  await expect(page.getByText('Saved a copy as frontend-copy.md.')).toBeVisible()
  expect((await readFile(page, 'frontend-copy.md')).text).toBe(EDITED)
  // The copy shows in the explorer, but the original stays current.
  await expect(treeItem(page, 'frontend-copy.md')).toBeVisible()
  await expect(treeItem(page, 'frontend.md')).toHaveAttribute('aria-current', 'page')
  await expect(page.getByTestId('file-path')).toHaveText('.claude/rules/frontend.md')
  // Autosave then saves the original, with the same bytes as the copy.
  await expect(page.getByTestId('save-status')).toHaveText('Saved', { timeout: 5000 })
  expect((await readFile(page, '.claude/rules/frontend.md')).text).toBe(EDITED)
})

test('downloads the copy in a browser without a save dialog', async ({ page }) => {
  await page.addInitScript(() => {
    delete window.showSaveFilePicker
  })
  await openRules(page)
  await page.getByLabel('Frontmatter YAML').fill('paths: []')
  const download = page.waitForEvent('download')
  await page.getByRole('contentinfo').getByRole('button', { name: 'Save a copy' }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('frontend.md')
  const path = await file.path()
  const { readFileSync } = await import('node:fs')
  expect(readFileSync(path, 'utf8')).toBe(EDITED)
})

// Session restore (KIMP-039) in real Chromium: the workspace handle is stored in IndexedDB and
// read back after a reload. Folders in the origin private file system keep their access, as a
// folder picked by the user does until the last tab is closed, so a reload restores silently. The
// case where the browser asks again is simulated by making queryPermission answer 'prompt'.

import { expect, test, type Page } from '@playwright/test'
import { activeEditor, openWorkspace, seed, treeItem } from './helpers.ts'

const FILES = {
  'README.md': '# Readme\n',
  'docs/guide.md': '# Guide\n',
  'docs/deep/notes.md': '# Notes\n',
}

const editor = (page: Page) => activeEditor(page)
const separator = (page: Page) => page.getByRole('separator', { name: 'Resize explorer' })

async function openNotes(page: Page) {
  await openWorkspace(page, FILES)
  await treeItem(page, 'docs').click()
  await treeItem(page, 'deep').click()
  await treeItem(page, 'notes.md').click()
  await expect(editor(page)).toContainText('Notes')
}

/** From the next page load, the browser asks again for access, and answers the request as given. */
async function needPermission(page: Page, answer: 'granted' | 'denied') {
  await page.evaluate((answer) => sessionStorage.setItem('test.permission', answer), answer)
  await page.addInitScript(() => {
    const answer = sessionStorage.getItem('test.permission') as PermissionState | null
    if (!answer) return
    const proto = FileSystemHandle.prototype as FileSystemHandle & {
      queryPermission: () => Promise<PermissionState>
      requestPermission: () => Promise<PermissionState>
    }
    let granted = false
    proto.queryPermission = async () => (granted ? 'granted' : 'prompt')
    proto.requestPermission = async () => {
      granted = answer === 'granted'
      return answer
    }
  })
}

test('a reload restores the folder, the current file and the explorer layout (DR-SR-02.1, FR-SR-001)', async ({
  page,
}) => {
  await openNotes(page)
  await separator(page).focus()
  await page.keyboard.press('ArrowRight')
  await expect(separator(page)).toHaveAttribute('aria-valuenow', '296')

  await page.reload()
  await expect(editor(page)).toContainText('Notes')
  await expect(treeItem(page, 'docs')).toHaveAttribute('aria-expanded', 'true')
  await expect(treeItem(page, 'deep')).toHaveAttribute('aria-expanded', 'true')
  await expect(treeItem(page, 'notes.md')).toHaveAttribute('aria-selected', 'true')
  await expect(separator(page)).toHaveAttribute('aria-valuenow', '296')
  await expect(page.getByRole('button', { name: 'Reopen repo' })).toHaveCount(0)
})

test('a reload keeps the explorer collapsed', async ({ page }) => {
  await openNotes(page)
  await page.getByRole('button', { name: 'Collapse explorer' }).click()
  await page.reload()
  await expect(editor(page)).toContainText('Notes')
  await expect(page.getByRole('tree')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Show explorer' })).toBeVisible()
})

test('a restored file shows changes made on disk while Kimeru-MarkDown was away (DR-SR-03.1)', async ({
  page,
}) => {
  await openNotes(page)
  await seed(page, { 'docs/deep/notes.md': '# Notes rewritten by Claude Code\n' })
  await page.reload()
  await expect(editor(page)).toContainText('Notes rewritten by Claude Code')
})

test('File > Close folder returns to the start screen, and a reload stays there (DR-SR-04.1)', async ({
  page,
}) => {
  await openNotes(page)
  await page.getByRole('menuitem', { name: 'File' }).click()
  await page.getByRole('menuitem', { name: 'Close folder' }).click()
  const main = page.getByRole('main')
  await expect(main.getByRole('button', { name: 'Open folder' })).toBeVisible()
  await page.reload()
  await expect(main.getByRole('button', { name: 'Open folder' })).toBeVisible()
  await expect(main.getByRole('button', { name: /Reopen/ })).toHaveCount(0)
  await expect(page.getByRole('tree')).toHaveCount(0)
})

test('when the browser asks again, Reopen restores the workspace on a click (DR-SR-02.2)', async ({
  page,
}) => {
  await openNotes(page)
  await needPermission(page, 'granted')
  await page.reload()
  const reopen = page.getByRole('main').getByRole('button', { name: 'Reopen repo' })
  await expect(reopen).toBeVisible()
  await expect(editor(page)).toHaveCount(0)
  await reopen.click()
  await expect(editor(page)).toContainText('Notes')
  await expect(treeItem(page, 'deep')).toHaveAttribute('aria-expanded', 'true')
})

test('a refused permission keeps the start screen and the remembered workspace (FR-SR-002)', async ({
  page,
}) => {
  await openNotes(page)
  await needPermission(page, 'denied')
  await page.reload()
  const reopen = page.getByRole('main').getByRole('button', { name: 'Reopen repo' })
  await reopen.click()
  await expect(reopen).toBeVisible()
  await expect(editor(page)).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('main').getByRole('button', { name: 'Reopen repo' })).toBeVisible()
})

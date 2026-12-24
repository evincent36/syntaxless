// Shared helpers for the workspace specs. The folder picker can't be driven by Playwright, so it's
// replaced with a folder in the origin private file system: real File System Access handles, with
// real reads, writes and modified times.

import { expect, type Page } from '@playwright/test'

/** Writes files into the test folder, as another tool (such as Claude Code) would. */
export async function seed(page: Page, files: Record<string, string>) {
  await page.evaluate(async (files) => {
    const root = await navigator.storage.getDirectory()
    const repo = await root.getDirectoryHandle('repo', { create: true })
    for (const [path, text] of Object.entries(files)) {
      const parts = path.split('/')
      const name = parts.pop()!
      let dir = repo
      for (const part of parts) dir = await dir.getDirectoryHandle(part, { create: true })
      const file = await dir.getFileHandle(name, { create: true })
      const writable = await file.createWritable()
      await writable.write(text)
      await writable.close()
    }
  }, files)
}

export async function readFile(
  page: Page,
  path: string,
): Promise<{ text: string; lastModified: number }> {
  return page.evaluate(async (path) => {
    const parts = path.split('/')
    const name = parts.pop()!
    let dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('repo')
    for (const part of parts) dir = await dir.getDirectoryHandle(part)
    const file = await (await dir.getFileHandle(name)).getFile()
    return { text: await file.text(), lastModified: file.lastModified }
  }, path)
}

/**
 * Presses Ctrl+S and waits until the save is done. Just after typing, the status still says Saved
 * from the last save, so two frames pass first, for the app to show Saving.
 */
export async function save(page: Page) {
  await page.keyboard.press('Control+s')
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve))),
      ),
  )
  await expect(page.getByTestId('save-status')).toHaveText('Saved')
}

/** Opens the app with the files in a folder named `repo`, and opens that folder. */
export async function openWorkspace(page: Page, files: Record<string, string>) {
  await page.addInitScript(() => {
    window.showDirectoryPicker = async () =>
      (await navigator.storage.getDirectory()).getDirectoryHandle('repo', { create: true })
  })
  await page.goto('/')
  await seed(page, files)
  await page.getByRole('main').getByRole('button', { name: 'Open folder' }).click()
  await expect(page.getByRole('tree')).toBeVisible()
  await expect(page.getByLabel('Scanning folder')).toHaveCount(0)
}

export const treeItem = (page: Page, name: string) =>
  page.getByRole('treeitem', { name, exact: true })

/** A button of the formatting toolbar under the menu bar (KIMP-007), by its label. */
export const toolbarButton = (page: Page, name: string) =>
  page.getByRole('toolbar', { name: 'Formatting' }).getByRole('button', { name, exact: true })

/** The active tab's panel (KIMP-040): it scrolls the editor; other tabs keep theirs hidden. */
export const activePanel = (page: Page) => page.locator('[role="tabpanel"][data-active]')

/** The active tab's editor. */
export const activeEditor = (page: Page) => activePanel(page).locator('.ProseMirror')

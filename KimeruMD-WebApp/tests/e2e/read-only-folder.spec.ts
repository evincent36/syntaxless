// Opening a folder read-only (KIMP-002 HLR-OP-04) through the browser's real folder upload, with a
// real dot-folder on disk.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { activeEditor, treeItem } from './helpers.ts'

test('shows a dot-folder’s Markdown read-only and notices a change on disk', async ({
  page,
}, testInfo) => {
  const folder = testInfo.outputPath('.claude')
  mkdirSync(join(folder, 'rules'), { recursive: true })
  const rule = join(folder, 'rules', 'style.md')
  writeFileSync(rule, '# Style\n\nBe brief.\n')
  writeFileSync(join(folder, '.credentials.json'), '{}')

  await page.goto('/')
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('main').getByRole('button', { name: 'Open read-only folder' }).click()
  await (await chooser).setFiles(folder)
  await treeItem(page, 'rules').click()
  await treeItem(page, 'style.md').click()
  await expect(activeEditor(page)).toContainText('Be brief.')
  await expect(activeEditor(page)).toHaveAttribute('contenteditable', 'false')
  await expect(page.getByTestId('save-status')).toHaveText(
    'Read-only: the folder was opened read-only',
  )

  writeFileSync(rule, '# Style\n\nChanged by another tool.\n')
  await expect(page.getByTestId('save-status')).toContainText('open the folder again', {
    timeout: 10_000,
  })
  expect(readFileSync(rule, 'utf8')).toBe('# Style\n\nChanged by another tool.\n')

  // Opening the folder again shows the new text.
  const again = page.waitForEvent('filechooser')
  await page.getByRole('menuitem', { name: 'File' }).click()
  await page.getByRole('menuitem', { name: 'Open read-only folder…' }).click()
  await (await again).setFiles(folder)
  await treeItem(page, 'rules').click()
  await treeItem(page, 'style.md').click()
  await expect(activeEditor(page)).toContainText('Changed by another tool.')
})

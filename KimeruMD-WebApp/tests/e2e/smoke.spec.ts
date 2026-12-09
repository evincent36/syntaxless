import { expect, test } from '@playwright/test'

test('opens with an empty Crepe editor that accepts typing', async ({ page }) => {
  await page.goto('/')
  const editor = page.locator('.milkdown .ProseMirror')
  await expect(editor).toBeVisible()
  await editor.click()
  await page.keyboard.type('Hello KimeruMD')
  await expect(editor).toContainText('Hello KimeruMD')
})

import { expect, test } from '@playwright/test'

test('opens on the start screen', async ({ page }) => {
  await page.goto('/')
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { name: 'Kimeru-MarkDown' })).toBeVisible()
  await expect(main.getByRole('button', { name: 'Open folder' })).toBeEnabled()
  await expect(main.getByRole('button', { name: 'Open file' })).toBeVisible()
})

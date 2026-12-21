// The theme (KIMP-038) in a real browser: System follows the OS, a choice in View > Theme applies
// at once and is still there after a reload, before the app has run (no flash).

import { expect, type Page, test } from '@playwright/test'

const html = (page: Page) => page.locator('html')
const DARK_BACKGROUND = 'rgb(41, 41, 41)' // --background in the dark theme
const LIGHT_BACKGROUND = 'rgb(255, 255, 255)'

test.use({ colorScheme: 'dark' })

async function chooseTheme(page: Page, name: 'System' | 'Light' | 'Dark') {
  await page
    .getByRole('menubar', { name: 'Menu bar' })
    .getByRole('menuitem', { name: 'View' })
    .click()
  await page.getByRole('menuitem', { name: 'Theme' }).click()
  await page.getByRole('menuitemradio', { name }).click()
  await expect(page.getByRole('menu')).toHaveCount(0)
}

const bodyBackground = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor)

test('System follows the OS: dark here (FR-TH-001, FR-TH-002)', async ({ page }) => {
  await page.goto('/')
  await expect(html(page)).toHaveAttribute('data-theme', 'dark')
  expect(await bodyBackground(page)).toBe(DARK_BACKGROUND)
})

test('a choice applies at once and is kept after a reload, before the app runs (FR-TH-003, DR-TH-02.1)', async ({
  page,
}) => {
  await page.goto('/')
  await chooseTheme(page, 'Light')
  await expect(html(page)).toHaveAttribute('data-theme', 'light')
  expect(await bodyBackground(page)).toBe(LIGHT_BACKGROUND)

  // The script in index.html sets the theme before any module runs.
  await page.route('**/src/main.tsx', (route) => route.abort())
  await page.reload()
  await expect(html(page)).toHaveAttribute('data-theme', 'light')
  await page.unroute('**/src/main.tsx')

  await page.reload()
  await chooseTheme(page, 'System')
  await expect(html(page)).toHaveAttribute('data-theme', 'dark')
})

test('System changes with the OS while the app is open (FR-TH-002)', async ({ page }) => {
  await page.goto('/')
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(html(page)).toHaveAttribute('data-theme', 'light')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(html(page)).toHaveAttribute('data-theme', 'dark')
})

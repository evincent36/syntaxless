// The document outline (KIMP-030) in a real browser: scrolling, the highlight following it, and
// updates while typing are what jsdom can't show.

import { expect, type Page, test } from '@playwright/test'
import { activeEditor, activePanel, openWorkspace, readFile, treeItem } from './helpers.ts'

const section = (n: number) => [
  `## Section ${n}`,
  ...Array.from({ length: 12 }, (_, i) => `Text ${n}.${i + 1}.`),
]
const DOC = ['# Long document', ...[1, 2, 3, 4, 5].flatMap(section)].join('\n\n').concat('\n')

const outline = (page: Page) => page.getByRole('complementary', { name: 'Outline' })
const outlineHeading = (page: Page, name: string) =>
  outline(page).getByRole('button', { name, exact: true })
const current = (page: Page) => outline(page).locator('[aria-current="location"]')
const scrollTop = (page: Page) => activePanel(page).evaluate((element) => element.scrollTop)
const editorHeading = (page: Page, name: string) =>
  activeEditor(page).getByRole('heading', { name, exact: true })

test.beforeEach(async ({ page }) => {
  await openWorkspace(page, { 'long.md': DOC })
  await treeItem(page, 'long.md').click()
  await expect(outlineHeading(page, 'Section 5')).toBeVisible()
})

test('clicking a heading scrolls it to the top, with the cursor at its start (DR-OL-02.1)', async ({
  page,
}) => {
  await outlineHeading(page, 'Section 4').click()
  const panelTop = await activePanel(page).evaluate((el) => el.getBoundingClientRect().top)
  const headingTop = await editorHeading(page, 'Section 4').evaluate(
    (el) => el.getBoundingClientRect().top,
  )
  expect(Math.abs(headingTop - panelTop)).toBeLessThan(40)
  await expect(current(page)).toHaveText('Section 4')
  // The cursor is at the heading's start, in the editor.
  await page.keyboard.type('New ')
  await expect(editorHeading(page, 'New Section 4')).toBeVisible()
})

test('the highlight follows scrolling, and then the cursor (DR-OL-02.2)', async ({ page }) => {
  await expect(current(page)).toHaveText('Long document')
  await editorHeading(page, 'Section 3').evaluate((el) => el.scrollIntoView({ block: 'start' }))
  await expect(current(page)).toHaveText('Section 3')
  await page.mouse.move(600, 400)
  await page.mouse.wheel(0, 3000)
  await expect(current(page)).not.toHaveText('Section 3')
  // A click in the text moves the highlight to the cursor's section.
  await activeEditor(page).getByText('Text 5.12.', { exact: true }).click()
  await expect(current(page)).toHaveText('Section 5')
})

test('works from the keyboard: arrow keys and Enter (DR-OL-02.3)', async ({ page }) => {
  await outlineHeading(page, 'Long document').focus()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await expect(outlineHeading(page, 'Section 2')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(current(page)).toHaveText('Section 2')
  await expect(activeEditor(page)).toBeFocused()
})

test('updates after a pause in typing, without moving the cursor or the scroll (DR-OL-01.2, KIMP-024 DR-SE-02.1)', async ({
  page,
}) => {
  await activeEditor(page).getByText('Text 3.6.', { exact: true }).click()
  await page.keyboard.press('End')
  const before = await scrollTop(page)
  await page.keyboard.press('Enter')
  await page.keyboard.type('## Added')
  await expect(outlineHeading(page, 'Added')).toBeVisible()
  await expect(current(page)).toHaveText('Added')
  expect(Math.abs((await scrollTop(page)) - before)).toBeLessThan(60)
  // The cursor stayed where the typing was.
  await page.keyboard.type(' here')
  await expect(editorHeading(page, 'Added here')).toBeVisible()
  await expect.poll(async () => (await readFile(page, 'long.md')).text).toContain('## Added here')
})

test('collapses with Alt+Shift+O and shows again (DR-OL-03.1)', async ({ page }) => {
  await activeEditor(page).click()
  await page.keyboard.press('Alt+Shift+O')
  await expect(outline(page)).toHaveCount(0)
  await page.keyboard.press('Alt+Shift+O')
  await expect(outline(page)).toBeVisible()
})

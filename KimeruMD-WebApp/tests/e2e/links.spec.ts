// Links in a real browser (KIMP-012): Ctrl+K and the toolbar's link button with Crepe's URL field,
// pasting a URL over a selection, and Crepe's link popover on hover and on the text cursor, with
// Edit and Remove link. Each change is saved and the file compared in full.

import { expect, type Page, test } from '@playwright/test'
import { activeEditor, openWorkspace, readFile, toolbarButton, treeItem } from './helpers.ts'

const DOC = [
  'Plain words here.',
  '',
  'See [the docs](docs/a.md) and [the site](https://example.com) now.',
  '',
  'Last paragraph.',
  '',
].join('\n')

const editor = (page: Page) => activeEditor(page)
const urlField = (page: Page) => page.locator('.milkdown-link-edit input')
const popover = (page: Page) => page.locator('.milkdown-link-preview')
const link = (page: Page, text: string) =>
  page.locator('[data-active] .ProseMirror a', { hasText: text })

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

/** Selects the word `word` by double-clicking it. */
async function selectWord(page: Page, word: string) {
  await editor(page)
    .getByText(word, { exact: false })
    .first()
    .dblclick({
      position: await wordPosition(page, word),
    })
}

/** The click position of `word` inside the paragraph that holds it. */
async function wordPosition(page: Page, word: string) {
  return page.evaluate((word) => {
    const walker = document.createTreeWalker(
      document.querySelector('[data-active] .ProseMirror')!,
      NodeFilter.SHOW_TEXT,
    )
    while (walker.nextNode()) {
      const node = walker.currentNode as Text
      const at = node.data.indexOf(word)
      if (at < 0) continue
      const range = document.createRange()
      range.setStart(node, at)
      range.setEnd(node, at + word.length)
      const rect = range.getBoundingClientRect()
      const parent = node.parentElement!.closest('p')!.getBoundingClientRect()
      return { x: rect.x - parent.x + rect.width / 2, y: rect.y - parent.y + rect.height / 2 }
    }
    throw new Error(`"${word}" isn't in the editor`)
  }, word)
}

test('Ctrl+K links the selected text to the URL typed (DR-LK-01.1, FR-LK-001)', async ({
  page,
}) => {
  await selectWord(page, 'words')
  await page.keyboard.press('Control+k')
  await expect(urlField(page)).toBeFocused()
  await page.keyboard.type('https://new.example.com')
  await page.keyboard.press('Enter')
  expect(await saved(page)).toBe(
    DOC.replace('Plain words', 'Plain [words](https://new.example.com)'),
  )
})

test('the toolbar link button opens the same URL field (DR-LK-01.1)', async ({ page }) => {
  await selectWord(page, 'Last')
  await toolbarButton(page, 'Link').click()
  await expect(urlField(page)).toBeFocused()
  await page.keyboard.type('docs/b.md')
  await page.keyboard.press('Enter')
  expect(await saved(page)).toBe(DOC.replace('Last paragraph.', '[Last](docs/b.md) paragraph.'))
})

test('pasting a URL over selected text makes it a link (FR-LK-002)', async ({ page }) => {
  await selectWord(page, 'Last')
  await page.evaluate(() => {
    const data = new DataTransfer()
    data.setData('text/plain', 'https://pasted.example.com')
    document
      .querySelector('[data-active] .ProseMirror')!
      .dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }))
  })
  expect(await saved(page)).toBe(
    DOC.replace('Last paragraph.', '[Last](https://pasted.example.com) paragraph.'),
  )
})

test('the popover shows while the text cursor is in a link, and hides when it leaves (DR-LK-01.2)', async ({
  page,
}) => {
  // Reach the link with the keyboard only, the mouse resting on another paragraph.
  await page.locator('[data-active] .ProseMirror p', { hasText: 'Plain words' }).click()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Home')
  await expect(popover(page)).toHaveAttribute('data-show', 'false')
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight') // "See th|e docs"
  await expect(popover(page)).toHaveAttribute('data-show', 'true')
  await expect(popover(page).locator('.link-display')).toHaveText('docs/a.md')

  // Moving the mouse over other text doesn't hide it while the cursor is in the link.
  await page.locator('[data-active] .ProseMirror p', { hasText: 'Last paragraph' }).hover()
  await page.waitForTimeout(200)
  await expect(popover(page)).toHaveAttribute('data-show', 'true')

  // Moving the cursor out of the link hides it.
  await page.keyboard.press('End')
  await expect(popover(page)).toHaveAttribute('data-show', 'false')
  await page.keyboard.press('Home')
  await expect(popover(page)).toHaveAttribute('data-show', 'false')
})

test('the popover shows on mouse hover over a link (DR-LK-01.2, Crepe)', async ({ page }) => {
  await page.locator('[data-active] .ProseMirror p', { hasText: 'Last paragraph.' }).click()
  await link(page, 'the site').hover()
  await expect(popover(page)).toHaveAttribute('data-show', 'true')
  await expect(popover(page).locator('.link-display')).toHaveText('https://example.com')
})

test('Edit in the popover changes the URL, keeping the text (DR-LK-01.2)', async ({ page }) => {
  await link(page, 'the docs').click()
  await popover(page).locator('.link-edit-button').click()
  await expect(urlField(page)).toHaveValue('docs/a.md')
  await urlField(page).fill('docs/c.md')
  await page.keyboard.press('Enter')
  expect(await saved(page)).toBe(DOC.replace('(docs/a.md)', '(docs/c.md)'))
})

test('Remove link in the popover keeps the text (FR-LK-003)', async ({ page }) => {
  await link(page, 'the site').click()
  await popover(page).locator('.link-remove-button').click()
  await expect(link(page, 'the site')).toHaveCount(0)
  expect(await saved(page)).toBe(DOC.replace('[the site](https://example.com)', 'the site'))
})

test('a relative URL in the popover is followed in Kimeru-MarkDown, not in a browser tab (FR-LK-004, KIMP-029)', async ({
  page,
}) => {
  await link(page, 'the docs').click()
  let opened = false
  page.context().on('page', () => (opened = true))
  await popover(page).locator('.link-display').click()
  // docs/a.md isn't in this workspace.
  await expect(page.getByRole('status').filter({ hasText: 'Not found: docs/a.md' })).toBeVisible()
  expect(opened).toBe(false)
  expect(page.url()).not.toContain('docs/a.md')
})

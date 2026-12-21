// Find and replace in a real browser (KIMP-032): the shortcuts, highlights in text and in code
// blocks, scrolling to the current match, Escape and the focus, and replacing then undoing. The
// matching and round-trips are in markdown-processing/find-replace.test.ts, and the bar's
// behaviour in jsdom in document-editing/find-bar.test.tsx.

import { expect, type Page, test } from '@playwright/test'
import { activeEditor, openWorkspace, readFile, treeItem } from './helpers.ts'

const filler = Array.from({ length: 40 }, (_, i) => `Filler paragraph ${i + 1}.`)

const DOC = [
  '---',
  'title: alpha notes',
  '---',
  '',
  '# Alpha plan',
  '',
  'The **alpha** idea, and more alpha.',
  '',
  '```ts',
  'const alpha = 1',
  '```',
  '',
  '<div>alpha html</div>',
  '',
  ...filler.flatMap((line) => [line, '']),
  'Far down: alpha at the end.',
  '',
].join('\n')

const editor = (page: Page) => activeEditor(page)
const findField = (page: Page) => page.getByRole('textbox', { name: 'Find' })
const replaceField = (page: Page) => page.getByRole('textbox', { name: 'Replace with' })
const status = (page: Page) => page.getByRole('search').getByRole('status')
const current = (page: Page) => page.locator('.kimeru-editor .kimeru-find-current')

test.beforeEach(async ({ page }) => {
  await openWorkspace(page, { 'notes.md': DOC })
  await treeItem(page, 'notes.md').click()
  await expect(editor(page)).toContainText('Far down')
})

async function saved(page: Page) {
  await page.keyboard.press('Control+s')
  await expect(page.getByTestId('save-status')).toHaveText('Saved')
  return (await readFile(page, 'notes.md')).text
}

test('Ctrl+F opens the bar with the selected text, and highlights text and code blocks (DR-FR-01.1, FR-FR-001, FR-FR-008)', async ({
  page,
}) => {
  await page.locator('[data-active] .ProseMirror strong', { hasText: 'alpha' }).dblclick()
  await page.keyboard.press('Control+f')
  await expect(findField(page)).toBeFocused()
  await expect(findField(page)).toHaveValue('alpha')
  // The frontmatter, the heading, two in the paragraph, the code block, the HTML block, the end.
  await expect(status(page)).toHaveText('3 of 7')
  await expect(current(page)).toHaveText('alpha')
  // Every other match: the heading, the paragraph, the code block, the HTML block and the end.
  await expect(page.locator('[data-active] .ProseMirror .kimeru-find-match')).toHaveCount(5)
  await expect(page.locator('.cm-content .kimeru-find-match')).toHaveText('alpha')
  await expect(page.locator('.kimeru-raw-block.kimeru-find-match')).toHaveCount(1)
  // The browser's find isn't opened, nor CodeMirror's own search panel.
  await expect(page.locator('.cm-search')).toHaveCount(0)
})

test('Enter, F3 and Shift+F3 step through the matches, scrolling to them and wrapping round (FR-FR-001, FR-FR-002)', async ({
  page,
}) => {
  await page.keyboard.press('Control+f')
  await findField(page).fill('alpha')
  await expect(status(page)).toHaveText('2 of 7')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await expect(status(page)).toHaveText('4 of 7')
  // The code block's match is the current one, inside its CodeMirror.
  await page.keyboard.press('Enter')
  await expect(page.locator('.cm-content .kimeru-find-current')).toHaveText('alpha')
  await page.keyboard.press('Enter')
  await expect(page.locator('.kimeru-raw-block.kimeru-find-current')).toBeVisible()
  await page.keyboard.press('F3')
  await expect(status(page)).toHaveText('7 of 7')
  await expect(current(page)).toBeInViewport()
  await page.keyboard.press('F3')
  await expect(status(page)).toHaveText('1 of 7')
  // The frontmatter's match is selected in its field, which is marked.
  await expect(page.getByRole('region', { name: 'Properties' })).toHaveAttribute(
    'data-find-current',
    '',
  )
  await page.keyboard.press('Shift+F3')
  await expect(status(page)).toHaveText('7 of 7')
  await page.keyboard.press('Shift+Enter')
  await expect(status(page)).toHaveText('6 of 7')
})

test('Escape closes the bar, clears the highlights and selects the current match in the editor (DR-FR-01.3)', async ({
  page,
}) => {
  await page.keyboard.press('Control+f')
  await findField(page).fill('more alpha')
  await expect(status(page)).toHaveText('1 of 1')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('search')).toHaveCount(0)
  await expect(page.locator('.kimeru-find-match, .kimeru-find-current')).toHaveCount(0)
  await expect(editor(page)).toBeFocused()
  // The match is selected: typing replaces it.
  await page.keyboard.type('beta')
  await expect(
    page.locator('[data-active] .ProseMirror p', { hasText: 'The alpha idea' }),
  ).toHaveText('The alpha idea, and beta.')
})

test('Ctrl+F in a code block opens Kimeru-MarkDown’s find bar, not CodeMirror’s (DR-FR-01.1)', async ({
  page,
}) => {
  await page.locator('.cm-content').click()
  await page.keyboard.press('Control+f')
  await expect(findField(page)).toBeFocused()
  await expect(page.locator('.cm-search')).toHaveCount(0)
})

test('Ctrl+H opens the replace field, not the browser’s History; Replace keeps bold and Replace all is one undo step (FR-FR-004 to 006)', async ({
  page,
}) => {
  const url = page.url()
  await page.keyboard.press('Control+h')
  await expect(replaceField(page)).toBeVisible()
  expect(page.url()).toBe(url)
  await findField(page).fill('alpha')
  await expect(page.getByText('1 in Properties not replaced')).toBeVisible()
  await replaceField(page).fill('gamma')
  // The current match is the heading's: Enter in the replace field replaces it and moves on.
  await expect(status(page)).toHaveText('2 of 7')
  await page.keyboard.press('Enter')
  await expect(status(page)).toHaveText('2 of 6')
  await page.keyboard.press('Enter')
  await expect(page.locator('[data-active] .ProseMirror strong')).toHaveText('gamma')

  await page.getByRole('button', { name: 'Replace all' }).click()
  await expect(status(page)).toHaveText('1 of 1')
  let text = await saved(page)
  expect(text).toBe(DOC.replace(/(?<!title: )alpha/gi, 'gamma'))

  // The one match left is in the frontmatter, so Escape puts the focus there (DR-FR-01.3).
  await page.keyboard.press('Escape')
  await expect(page.getByLabel('Frontmatter YAML')).toBeFocused()
  await page.locator('[data-active] .ProseMirror p', { hasText: 'Filler paragraph 1.' }).click()
  await page.keyboard.press('Control+z')
  text = await saved(page)
  expect(text).toBe(DOC.replace('Alpha plan', 'gamma plan').replace('**alpha**', '**gamma**'))
})

test('typing in a code block while the bar is open updates its highlights (FR-FR-008)', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.keyboard.press('Control+f')
  await findField(page).fill('alpha')
  await expect(page.locator('.cm-content .kimeru-find-match')).toHaveCount(1)
  await page.locator('.cm-line', { hasText: 'const alpha' }).click()
  await page.keyboard.press('End')
  await page.keyboard.type(' // alpha')
  await expect(
    page.locator('.cm-content :is(.kimeru-find-match, .kimeru-find-current)'),
  ).toHaveCount(2)
  await expect(page.getByRole('search').getByRole('status')).toContainText('of 8')
  expect(errors).toEqual([])
})

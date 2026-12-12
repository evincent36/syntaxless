// Mermaid diagrams in a real browser (KIMP-037): drawn with the real library, opening showing only
// the diagram, the error for a broken one, the toggle and redrawing while editing, the theme, and
// the library loaded only for files that need it. Saves are compared with the file in full.

import { expect, type Page, test } from '@playwright/test'
import { activeEditor, openWorkspace, readFile, treeItem } from './helpers.ts'

const FLOW = ['```mermaid', 'graph TD', '  Start --> Finish', '```']
const BROKEN = ['```mermaid', 'graph TD', '  A -- B -->', '```']
const TS = ['```ts', 'const a = 1', '```']
const DOC = [
  'Intro paragraph.',
  '',
  ...FLOW,
  '',
  ...BROKEN,
  '',
  ...TS,
  '',
  'Last paragraph.',
  '',
].join('\n')
const PLAIN = 'Just text.\n'

const block = (page: Page, index: number) =>
  page.locator('[data-active] .milkdown-code-block').nth(index)
const diagram = (page: Page, index: number, theme: 'light' | 'dark' = 'light') =>
  block(page, index).locator(`.preview .kimeru-mermaid-${theme} svg`)
const source = (page: Page, index: number) => block(page, index).locator('.cm-editor')

async function chooseTheme(page: Page, name: 'Light' | 'Dark') {
  await page
    .getByRole('menubar', { name: 'Menu bar' })
    .getByRole('menuitem', { name: 'View' })
    .click()
  await page.getByRole('menuitem', { name: 'Theme' }).click()
  await page.getByRole('menuitemradio', { name }).click()
  await expect(page.getByRole('menu')).toHaveCount(0)
}

async function openFile(page: Page, name: string, lastLine: string) {
  await treeItem(page, name).click()
  await expect(activeEditor(page)).toContainText(lastLine)
}

/** The URLs of the scripts the page has requested that belong to Mermaid. */
function mermaidRequests(page: Page) {
  const urls: string[] = []
  page.on('request', (request) => {
    if (/mermaid/i.test(request.url())) urls.push(request.url())
  })
  return urls
}

test.beforeEach(async ({ page }) => {
  await openWorkspace(page, { 'diagrams.md': DOC, 'plain.md': PLAIN })
  await chooseTheme(page, 'Light')
})

test('a mermaid block opens showing only its diagram; other blocks are unchanged (DR-MM-01.1, OQ-01)', async ({
  page,
}) => {
  await openFile(page, 'diagrams.md', 'Last paragraph.')
  await expect(diagram(page, 0)).toBeVisible()
  await expect(diagram(page, 0)).toContainText('Start')
  await expect(diagram(page, 0)).toContainText('Finish')
  await expect(source(page, 0)).toBeHidden()
  // The ts block has no preview: its source shows as before.
  await expect(source(page, 2)).toBeVisible()
  await expect(block(page, 2).locator('.preview')).toHaveCount(0)
  await expect(block(page, 2).locator('.preview-toggle-button')).toHaveCount(0)
})

test('a broken diagram shows the error message and its source (FR-MM-001)', async ({ page }) => {
  await openFile(page, 'diagrams.md', 'Last paragraph.')
  const error = block(page, 1).getByRole('alert')
  await expect(error).toBeVisible()
  await expect(error.locator('.kimeru-mermaid-error-message')).toContainText(/error/i)
  await expect(error.locator('.kimeru-mermaid-error-source')).toHaveText(
    BROKEN.slice(1, -1).join('\n'),
  )
})

test('the toggle shows the source; editing it redraws after a pause and saves only that block (DR-MM-02.1, DR-MM-02.2)', async ({
  page,
}) => {
  await openFile(page, 'diagrams.md', 'Last paragraph.')
  await expect(diagram(page, 0)).toBeVisible()
  await block(page, 0).locator('.preview-toggle-button').click()
  await expect(source(page, 0)).toBeVisible()
  await expect(diagram(page, 0)).toBeVisible()

  // Toggling changes nothing in the file.
  await page.keyboard.press('Control+s')
  expect((await readFile(page, 'diagrams.md')).text).toBe(DOC)

  await block(page, 0).locator('.cm-line', { hasText: 'Start --> Finish' }).click()
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Finish --> Again')
  // The previous diagram stays until the pause, then the new one is drawn.
  await expect(diagram(page, 0)).toContainText('Again')

  await page.keyboard.press('Control+s')
  await expect(page.getByTestId('save-status')).toHaveText('Saved')
  expect((await readFile(page, 'diagrams.md')).text).toBe(
    DOC.replace('  Start --> Finish\n', '  Start --> Finish\n  Finish --> Again\n'),
  )

  // The toggle hides the source again.
  await block(page, 0).locator('.preview-toggle-button').click()
  await expect(source(page, 0)).toBeHidden()
  await expect(diagram(page, 0)).toBeVisible()
})

test('diagrams follow the theme without a redraw (DR-MM-01.2)', async ({ page }) => {
  await openFile(page, 'diagrams.md', 'Last paragraph.')
  await expect(diagram(page, 0, 'light')).toBeVisible()
  await expect(diagram(page, 0, 'dark')).toBeHidden()
  await chooseTheme(page, 'Dark')
  await expect(diagram(page, 0, 'dark')).toBeVisible()
  await expect(diagram(page, 0, 'light')).toBeHidden()
})

test('Mermaid is downloaded only when a file has a mermaid block (DR-MM-01.3)', async ({
  page,
}) => {
  const requests = mermaidRequests(page)
  await openFile(page, 'plain.md', 'Just text.')
  await page.waitForLoadState('networkidle')
  expect(requests).toEqual([])

  await openFile(page, 'diagrams.md', 'Last paragraph.')
  await expect(diagram(page, 0)).toBeVisible()
  expect(requests.length).toBeGreaterThan(0)
})

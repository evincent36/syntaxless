// Undo and redo in a real browser (KIMP-016): the buttons and shortcuts, focus and the cursor,
// code blocks, and the history across autosave and switching tabs. The round-trips are in
// markdown-processing/undo-redo.test.ts; reloads clearing the history are in
// autosave-and-changes.spec.ts.

import { expect, type Page, test } from '@playwright/test'
import { activeEditor, openWorkspace, readFile, treeItem } from './helpers.ts'

const DOC = [
  '# Notes',
  '',
  'Plain words here.',
  '',
  '```ts',
  'const a = 1',
  '```',
  '',
  'Last paragraph.',
  '',
].join('\n')

const RULES = '---\npaths: []\n---\n\n# Rules\n'

const editor = (page: Page) => activeEditor(page)
const paragraph = (page: Page, text: string) =>
  page.locator('[data-active] .ProseMirror p', { hasText: text })
const undoButton = (page: Page) => page.getByRole('button', { name: 'Undo', exact: true })
const redoButton = (page: Page) => page.getByRole('button', { name: 'Redo', exact: true })

test.beforeEach(async ({ page }) => {
  await openWorkspace(page, { 'notes.md': DOC, 'other.md': '# Other\n', 'rules.md': RULES })
  await treeItem(page, 'notes.md').click()
  await expect(editor(page)).toContainText('Last paragraph.')
})

async function saved(page: Page) {
  await page.keyboard.press('Control+s')
  await expect(page.getByTestId('save-status')).toHaveText('Saved')
  return (await readFile(page, 'notes.md')).text
}

async function endOf(page: Page, text: string) {
  await paragraph(page, text).click()
  await page.keyboard.press('End')
}

test('the buttons are disabled until there is something to undo or redo (DR-UR-01.4)', async ({
  page,
}) => {
  await expect(undoButton(page)).toBeDisabled()
  await expect(redoButton(page)).toBeDisabled()
  await endOf(page, 'Plain')
  await page.keyboard.type(' More')
  await expect(undoButton(page)).toBeEnabled()
  await expect(redoButton(page)).toBeDisabled()
  await page.keyboard.press('Control+z')
  await expect(undoButton(page)).toBeDisabled()
  await expect(redoButton(page)).toBeEnabled()
})

test('Undo and Redo buttons keep the focus and the cursor in the editor (DR-UR-01.1, DR-UR-01.3)', async ({
  page,
}) => {
  await endOf(page, 'Plain')
  await page.keyboard.type(' More')
  await undoButton(page).click()
  await expect(paragraph(page, 'Plain')).toHaveText('Plain words here.')
  // Typing goes on where the undone text was.
  await page.keyboard.type('!')
  await expect(paragraph(page, 'Plain')).toHaveText('Plain words here.!')
  await page.keyboard.press('Control+z')
  await redoButton(page).click()
  await expect(paragraph(page, 'Plain')).toHaveText('Plain words here.!')
  expect(await saved(page)).toBe(DOC.replace('Plain words here.', 'Plain words here.!'))
})

test('Ctrl+Z undoes, and Ctrl+Y and Ctrl+Shift+Z redo (DR-UR-01.1)', async ({ page }) => {
  await endOf(page, 'Last')
  await page.keyboard.type(' Done.')
  await page.keyboard.press('Control+z')
  await expect(paragraph(page, 'Last')).toHaveText('Last paragraph.')
  await page.keyboard.press('Control+y')
  await expect(paragraph(page, 'Last')).toHaveText('Last paragraph. Done.')
  await page.keyboard.press('Control+z')
  await page.keyboard.press('Control+Shift+z')
  await expect(paragraph(page, 'Last')).toHaveText('Last paragraph. Done.')
  expect(await saved(page)).toBe(DOC.replace('Last paragraph.', 'Last paragraph. Done.'))
})

test('a formatting command is one step, and undo gives back the selection (DR-UR-01.2, DR-UR-01.3)', async ({
  page,
}) => {
  await paragraph(page, 'Plain').click()
  await page.keyboard.press('Home')
  for (let i = 0; i < 'Plain '.length; i++) await page.keyboard.press('ArrowRight')
  for (let i = 0; i < 'words'.length; i++) await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Control+b')
  await expect(paragraph(page, 'Plain').locator('strong')).toHaveText('words')
  await page.keyboard.press('Control+z')
  await expect(paragraph(page, 'Plain').locator('strong')).toHaveCount(0)
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe('words')
})

test('typing after a pause is a new step (DR-UR-01.2)', async ({ page }) => {
  await endOf(page, 'Last')
  await page.keyboard.type(' one')
  await page.waitForTimeout(800)
  await page.keyboard.type(' two')
  await page.keyboard.press('Control+z')
  await expect(paragraph(page, 'Last')).toHaveText('Last paragraph. one')
})

test('undo works inside a code block, in the same history (DR-UR-01.1)', async ({ page }) => {
  await page.locator('.milkdown-code-block .cm-line', { hasText: 'const a = 1' }).click()
  await page.keyboard.press('End')
  await page.keyboard.type('23')
  await expect(page.locator('.milkdown-code-block .cm-line')).toHaveText('const a = 123')
  await page.keyboard.press('Control+z')
  await expect(page.locator('.milkdown-code-block .cm-line')).toHaveText('const a = 1')
  await page.keyboard.press('Control+y')
  await expect(page.locator('.milkdown-code-block .cm-line')).toHaveText('const a = 123')
  expect(await saved(page)).toBe(DOC.replace('const a = 1', 'const a = 123'))
})

test('undo after an autosave changes the document, and the next autosave writes it (DR-UR-02.1)', async ({
  page,
}) => {
  await endOf(page, 'Last')
  await page.keyboard.type(' Done.')
  await expect
    .poll(async () => (await readFile(page, 'notes.md')).text)
    .toBe(DOC.replace('Last paragraph.', 'Last paragraph. Done.'))
  await expect(undoButton(page)).toBeEnabled()
  await page.keyboard.press('Control+z')
  await expect(paragraph(page, 'Last')).toHaveText('Last paragraph.')
  await expect.poll(async () => (await readFile(page, 'notes.md')).text).toBe(DOC)
})

test('each tab keeps its history while open; a closed tab’s history is gone (DR-UR-02.2, KIMP-040)', async ({
  page,
}) => {
  await endOf(page, 'Last')
  await page.keyboard.type(' Done.')
  await treeItem(page, 'other.md').click()
  await expect(editor(page)).toContainText('Other')
  await expect(undoButton(page)).toBeDisabled()

  // Back in its tab, the edit can still be undone.
  await page.getByRole('tab', { name: 'notes.md' }).click()
  await expect(paragraph(page, 'Last')).toHaveText('Last paragraph. Done.')
  await expect(undoButton(page)).toBeEnabled()
  await page.keyboard.press('Control+z')
  await expect(paragraph(page, 'Last')).toHaveText('Last paragraph.')
  await page.keyboard.press('Control+y')
  await expect(paragraph(page, 'Last')).toHaveText('Last paragraph. Done.')

  // Closed and opened again, it starts with an empty history.
  await page.keyboard.press('Alt+w')
  await expect(page.getByRole('tab', { name: 'notes.md' })).toHaveCount(0)
  await treeItem(page, 'notes.md').click()
  await expect(paragraph(page, 'Last')).toHaveText('Last paragraph. Done.')
  await expect(undoButton(page)).toBeDisabled()
})

test("Ctrl+Z in the frontmatter field undoes the field's own typing, not the body (DR-UR-01.5)", async ({
  page,
}) => {
  await treeItem(page, 'rules.md').click()
  await expect(editor(page)).toContainText('Rules')
  await page.locator('[data-active] .ProseMirror h1').click()
  await page.keyboard.press('End')
  await page.keyboard.type(' A')
  const field = page.getByLabel('Frontmatter YAML')
  await field.click()
  await page.keyboard.press('Control+End')
  await page.keyboard.type(' # none yet')
  await expect(field).toHaveValue('paths: [] # none yet')
  // The browser's undo for a field may take a step per character typed: press it once more than
  // that, and the extra press must not reach the body.
  for (let i = 0; i <= ' # none yet'.length; i++) await page.keyboard.press('Control+z')
  await expect(field).toHaveValue('paths: []')
  await expect(page.locator('[data-active] .ProseMirror h1')).toHaveText('Rules A')
})

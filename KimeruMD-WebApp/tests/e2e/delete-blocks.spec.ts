// Delete block in a real browser (KIMP-041): the Delete button on a Mermaid block that shows only
// its diagram and on a code block, the Delete block button on the block handle, the shortcut and
// Edit > Delete block. Each save is compared with the file in full: only the deleted block's lines
// and one blank line leave it.

import { expect, type Locator, type Page, test } from '@playwright/test'
import { activeEditor, openWorkspace, readFile, treeItem, save } from './helpers.ts'

const BLOCKS = {
  intro: ['Intro paragraph.'],
  mermaid: ['```mermaid', 'graph TD', '  Start --> Finish', '```'],
  code: ['```ts', 'const a = 1', '```'],
  table: ['| a | b |', '|---|---|', '| 1 | 2 |'],
  rule: ['---'],
  image: ['![Missing](missing.png)'],
  last: ['Last paragraph.'],
}
type BlockName = keyof typeof BLOCKS
const ORDER = Object.keys(BLOCKS) as BlockName[]
const docOf = (names: BlockName[]) =>
  names.map((name) => BLOCKS[name].join('\n')).join('\n\n') + '\n'
const DOC = docOf(ORDER)
const without = (...names: BlockName[]) => docOf(ORDER.filter((it) => !names.includes(it)))

const codeBlock = (page: Page, index: number) =>
  page.locator('[data-active] .milkdown-code-block').nth(index)

async function saved(page: Page) {
  await save(page)
  return (await readFile(page, 'notes.md')).text
}

test.beforeEach(async ({ page }) => {
  await openWorkspace(page, { 'notes.md': DOC })
  await treeItem(page, 'notes.md').click()
  await expect(activeEditor(page)).toContainText('Last paragraph.')
  // The diagram draws late and pushes the blocks below it down. The block handle then follows to
  // whichever block is under the pointer, so a test that had already pointed deletes the wrong one.
  await expect(codeBlock(page, 0).locator('.preview .kimeru-mermaid-light svg')).toBeVisible()
})

test('a Mermaid block showing only its diagram is deleted by its Delete button (DR-DB-02.3)', async ({
  page,
}) => {
  const mermaid = codeBlock(page, 0)
  await expect(mermaid.locator('.preview .kimeru-mermaid-light svg')).toBeVisible()
  await expect(mermaid.locator('.cm-editor')).toBeHidden()
  await mermaid.hover()
  // Delete is last on the toolbar, after Copy and the preview toggle.
  const buttons = mermaid.locator('.tools-button-group > button')
  await expect(buttons.last()).toHaveAccessibleName('Delete code block')
  await expect(mermaid.locator('.preview-toggle-button')).toHaveCount(1)
  await buttons.last().click()
  await expect(page.locator('[data-active] .milkdown-code-block')).toHaveCount(1)
  expect(await saved(page)).toBe(without('mermaid'))
})

test('a code block is deleted by its Delete button, and undo brings it back', async ({ page }) => {
  const code = codeBlock(page, 1)
  await code.hover()
  await code.getByRole('button', { name: 'Delete code block' }).click()
  expect(await saved(page)).toBe(without('code'))
  await page.keyboard.press('Control+z')
  expect(await saved(page)).toBe(DOC)
})

/**
 * Points at `block` until the block handle is beside it. Milkdown's block plugin follows the pointer
 * on throttled mousemoves, and Playwright's hover is a single jump, so the pointer is nudged.
 */
async function showHandleFor(page: Page, block: Locator) {
  const handle = page.locator('[data-active] .milkdown-block-handle')
  let step = 0
  await expect(async () => {
    const box = (await block.boundingBox())!
    await page.mouse.move(box.x + 20 + (step++ % 5) * 4, box.y + box.height / 2)
    const at = (await handle.boundingBox())!
    expect(await handle.getAttribute('data-show')).toBe('true')
    expect(Math.abs(at.y + at.height / 2 - (box.y + box.height / 2))).toBeLessThan(at.height)
  }).toPass({ intervals: [250] })
  return handle.getByRole('button', { name: 'Delete block' })
}

test('the block handle deletes the block under the pointer (DR-DB-02.2)', async ({ page }) => {
  await (await showHandleFor(page, activeEditor(page).getByText('Intro paragraph.'))).click()
  await expect(activeEditor(page)).not.toContainText('Intro paragraph.')

  await (await showHandleFor(page, activeEditor(page).locator('hr'))).click()
  await expect(activeEditor(page).locator('hr')).toHaveCount(0)
  expect(await saved(page)).toBe(without('intro', 'rule'))
})

test('Ctrl+Shift+K deletes the table the cursor is in (DR-DB-02.1)', async ({ page }) => {
  await activeEditor(page).locator('td p', { hasText: '2' }).click()
  await page.keyboard.press('Control+Shift+K')
  await expect(activeEditor(page).locator('table')).toHaveCount(0)
  expect(await saved(page)).toBe(without('table'))
})

test('Edit > Delete block deletes a selected image (DR-DB-02.1)', async ({ page }) => {
  await activeEditor(page).locator('.milkdown-image-block').click()
  await page
    .getByRole('menubar', { name: 'Menu bar' })
    .getByRole('menuitem', { name: 'Edit' })
    .click()
  await page.getByRole('menuitem', { name: /Delete block/ }).click()
  await expect(activeEditor(page).locator('.milkdown-image-block')).toHaveCount(0)
  expect(await saved(page)).toBe(without('image'))
})

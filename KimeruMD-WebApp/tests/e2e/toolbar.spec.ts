// The formatting toolbar in a real browser (KIMP-007): where it sits, its state with no file, the
// block type dropdown by mouse and keyboard, focus and selection after a click, pressed states,
// wrapping on a narrow window, and Crepe's floating toolbar. The buttons' labels, states and
// commands are in document-editing/formatting-toolbar.test.tsx.

import { expect, type Page, test } from '@playwright/test'
import { activeEditor, openWorkspace, readFile, toolbarButton, treeItem } from './helpers.ts'

const DOC = ['# Notes', '', 'Some **bold** words here.', '', 'Last paragraph.', ''].join('\n')
const RULES = '---\npaths: []\n---\n\n# Rules\n'

const toolbar = (page: Page) => page.getByRole('toolbar', { name: 'Formatting' })
const blockType = (page: Page) => toolbar(page).getByRole('combobox', { name: 'Block type' })
const editor = (page: Page) => activeEditor(page)
const paragraph = (page: Page, text: string) =>
  page.locator('[data-active] .ProseMirror p', { hasText: text })

async function saved(page: Page, path = 'notes.md') {
  await page.keyboard.press('Control+s')
  await expect(page.getByTestId('save-status')).toHaveText('Saved')
  return (await readFile(page, path)).text
}

/** Selects the word `word` by double-clicking it. */
async function selectWord(page: Page, word: string) {
  const { x, y } = await page.evaluate((word) => {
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
      return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
    }
    throw new Error(`"${word}" isn't in the editor`)
  }, word)
  await page.mouse.dblclick(x, y)
  await expect.poll(() => page.evaluate(() => getSelection()?.toString())).toBe(word)
}

test.describe('with no file open', () => {
  test('the toolbar is under the menu bar, with every button disabled (DR-TB-01.1, DR-TB-03.2)', async ({
    page,
  }) => {
    await page.goto('/')
    await expect(toolbar(page)).toBeVisible()
    const menuBar = await page.getByRole('menubar').boundingBox()
    const bar = await toolbar(page).boundingBox()
    expect(bar!.y).toBeGreaterThanOrEqual(menuBar!.y + menuBar!.height - 1)
    for (const button of await toolbar(page).getByRole('button').all()) {
      await expect(button).toBeDisabled()
    }
    await expect(blockType(page)).toBeDisabled()
  })
})

test.describe('with a file open', () => {
  test.beforeEach(async ({ page }) => {
    await openWorkspace(page, { 'notes.md': DOC, 'rules.md': RULES })
    await treeItem(page, 'notes.md').click()
    await expect(editor(page)).toContainText('Last paragraph.')
  })

  test('sits above the frontmatter Properties block, across the window (OQ-04)', async ({
    page,
  }) => {
    await treeItem(page, 'rules.md').click()
    const properties = page.getByLabel('Frontmatter YAML')
    await expect(properties).toBeVisible()
    const bar = await toolbar(page).boundingBox()
    expect(bar!.y + bar!.height).toBeLessThanOrEqual((await properties.boundingBox())!.y)
    // Across the window, not only over the editor column: a card inset 6px, as Word's ribbon.
    expect(bar!.x).toBeLessThanOrEqual(7)
    expect(bar!.width).toBeGreaterThanOrEqual(page.viewportSize()!.width - 13)
  })

  test('a click keeps the focus and the selection in the editor (FR-TB-002, DR-TB-03.1)', async ({
    page,
  }) => {
    await selectWord(page, 'words')
    await toolbarButton(page, 'Italic').click()
    await expect(toolbarButton(page, 'Italic')).toHaveAttribute('aria-pressed', 'true')
    expect(await page.evaluate(() => getSelection()?.toString())).toBe('words')
    await expect(editor(page)).toBeFocused()
    // Still selected: typing replaces the word, in italics.
    await page.keyboard.type('text')
    expect(await saved(page)).toBe(DOC.replace('words here', '*text* here'))
  })

  test('shows the formats and block type at the cursor (DR-TB-03.1)', async ({ page }) => {
    await page.locator('[data-active] .ProseMirror strong').click()
    await expect(toolbarButton(page, 'Bold')).toHaveAttribute('aria-pressed', 'true')
    await expect(blockType(page)).toHaveText('Paragraph')
    await page.locator('[data-active] .ProseMirror h1').click()
    await expect(blockType(page)).toHaveText('Heading 1')
    await expect(toolbarButton(page, 'Bold')).toHaveAttribute('aria-pressed', 'false')
  })

  test('the block type dropdown sets the block, and typing goes on in it (DR-TB-01.1, FR-TB-002)', async ({
    page,
  }) => {
    await paragraph(page, 'Last').click()
    await page.keyboard.press('End')
    await blockType(page).click()
    await page.getByRole('option', { name: 'Heading 2' }).click()
    await expect(blockType(page)).toHaveText('Heading 2')
    await expect(editor(page)).toBeFocused()
    await page.keyboard.type('!')
    expect(await saved(page)).toBe(DOC.replace('Last paragraph.', '## Last paragraph.!'))
  })

  test('the block type dropdown works from the keyboard (FR-TB-004)', async ({ page }) => {
    await paragraph(page, 'Last').click()
    await blockType(page).focus()
    await page.keyboard.press('Enter')
    // The current block type has the focus; three down is Heading 3.
    await expect(page.getByRole('option', { name: 'Paragraph' })).toBeFocused()
    for (const name of ['Heading 1', 'Heading 2', 'Heading 3']) {
      await page.keyboard.press('ArrowDown')
      await expect(page.getByRole('option', { name })).toBeFocused()
    }
    await expect(page.getByRole('option', { name: 'Heading 3' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('listbox')).toHaveCount(0)
    await expect(blockType(page)).toHaveText('Heading 3')
    expect(await saved(page)).toBe(DOC.replace('Last paragraph.', '### Last paragraph.'))
  })

  test('Escape closes the dropdown without changing the block', async ({ page }) => {
    await paragraph(page, 'Last').click()
    await blockType(page).click()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('listbox')).toHaveCount(0)
    await expect(blockType(page)).toHaveText('Paragraph')
    await page.keyboard.press('Control+s')
    expect((await readFile(page, 'notes.md')).text).toBe(DOC)
  })

  test('wraps onto more rows on a narrow window, with every button on screen (FR-TB-003)', async ({
    page,
  }) => {
    const oneRow = (await toolbar(page).boundingBox())!.height
    await page.setViewportSize({ width: 420, height: 700 })
    await expect
      .poll(async () => (await toolbar(page).boundingBox())!.height)
      .toBeGreaterThan(oneRow * 1.5)
    for (const button of await toolbar(page).getByRole('button').all()) {
      const box = (await button.boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(420)
    }
  })

  test('selecting text shows the floating toolbar, which formats the selection (DR-TB-02.1)', async ({
    page,
  }) => {
    await selectWord(page, 'words')
    const bold = page.locator('.milkdown-toolbar [data-toolbar-item="bold"]')
    await expect(bold).toBeVisible()
    await expect(bold).toHaveAttribute('title', 'Bold (Ctrl+B)')
    await bold.click()
    expect(await saved(page)).toBe(DOC.replace('words here', '**words** here'))
  })
})

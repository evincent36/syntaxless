// Bold, italic, strikethrough and inline code in a real browser (KIMP-009): how they look, the
// shortcuts and typing the markers. Each change is saved and checked against the file's lines.

import { expect, type Page, test } from '@playwright/test'
import { activeEditor, openWorkspace, readFile, treeItem } from './helpers.ts'

const DOC = [
  'Has **bold**, *italic*, ~~struck~~ and `code` text.',
  '',
  'Plain words here.',
  '',
  'Last paragraph.',
  '',
].join('\n')

const editor = (page: Page) => activeEditor(page)
const paragraph = (page: Page, text: string) =>
  page.locator('[data-active] .ProseMirror p', { hasText: text })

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

/** Selects "words" in "Plain words here." with the keyboard. */
async function selectWords(page: Page) {
  await paragraph(page, 'Plain').click()
  await page.keyboard.press('Home')
  for (let i = 0; i < 'Plain '.length; i++) await page.keyboard.press('ArrowRight')
  for (let i = 0; i < 'words'.length; i++) await page.keyboard.press('Shift+ArrowRight')
}

test('each format is shown formatted (DR-IF-01.1)', async ({ page }) => {
  const styles = await paragraph(page, 'Has').evaluate((p) => {
    const style = (selector: string) => getComputedStyle(p.querySelector(selector)!)
    const body = getComputedStyle(p)
    return {
      bold: Number(style('strong').fontWeight) > Number(body.fontWeight),
      italic: style('em').fontStyle,
      struck: style('del, s').textDecorationLine,
      monospace: style('code').fontFamily !== body.fontFamily,
    }
  })
  expect(styles).toEqual({ bold: true, italic: 'italic', struck: 'line-through', monospace: true })
})

test('shortcuts format the selection (FR-IF-001)', async ({ page }) => {
  const keys = [
    ['Control+b', '**words**'],
    ['Control+i', '*words*'],
    ['Control+Alt+x', '~~words~~'],
    ['Control+e', '`words`'],
  ] as const
  for (const [key, written] of keys) {
    await selectWords(page)
    await page.keyboard.press(key)
    expect(await saved(page)).toBe(DOC.replace('Plain words', `Plain ${written}`))
    await page.keyboard.press(key)
    expect(await saved(page)).toBe(DOC)
  }
})

test('typing the markers converts as you type (FR-IF-002)', async ({ page }) => {
  await paragraph(page, 'Last paragraph.').click()
  await page.keyboard.press('End')
  await page.keyboard.type(' **b** *i* ~~s~~ `c`')
  const last = paragraph(page, 'Last paragraph.')
  await expect(last.locator('strong')).toHaveText('b')
  await expect(last.locator('em')).toHaveText('i')
  await expect(last.locator('del, s')).toHaveText('s')
  await expect(last.locator('code')).toHaveText('c')
  expect(await saved(page)).toBe(
    DOC.replace('Last paragraph.', 'Last paragraph. **b** *i* ~~s~~ `c`'),
  )
})

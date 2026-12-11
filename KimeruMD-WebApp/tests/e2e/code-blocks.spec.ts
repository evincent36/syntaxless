// Code blocks in a real browser (KIMP-014, KIMP-036): inserting from the top bar, the slash menu
// and the keyboard, Crepe's language picker with short names and typed languages, Tab, the copy
// button and highlighting. Each change is saved and the file compared in full.

import { expect, type Page, test } from '@playwright/test'
import { openWorkspace, readFile, treeItem } from './helpers.ts'

const META = ['```ts title="a.ts"', 'const a: number = 1', '```']
const MAKE = ['```make', 'all:', '\techo a', 'echo b', '```']
const PLAIN = ['```', 'first line', 'second line', '```']
const DOC = [
  'Intro paragraph.',
  '',
  ...META,
  '',
  ...MAKE,
  '',
  ...PLAIN,
  '',
  'Last paragraph.',
  '',
].join('\n')
const withBlock = (block: string[], lines: string[]) =>
  DOC.replace(block.join('\n'), lines.join('\n'))

const editor = (page: Page) => page.locator('.ProseMirror')
const block = (page: Page, index: number) => page.locator('.milkdown-code-block').nth(index)
const line = (page: Page, index: number, text: string) =>
  block(page, index).locator('.cm-line', { hasText: text })
// Crepe's top bar buttons have no labels: this is the one with Crepe's code block icon.
const topBarCodeBlock = (page: Page) =>
  page.locator('.milkdown-top-bar .top-bar-item:has(path[d^="M3 3h18a1 1 0 0 1 1 1v16"])')

test.beforeEach(async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await openWorkspace(page, { 'notes.md': DOC })
  await treeItem(page, 'notes.md').click()
  await expect(editor(page)).toContainText('Last paragraph.')
})

async function saved(page: Page) {
  await page.keyboard.press('Control+s')
  await expect(page.getByTestId('save-status')).toHaveText('Saved')
  return (await readFile(page, 'notes.md')).text
}

/** Puts the cursor at the end of the last paragraph. */
async function endOfLastParagraph(page: Page) {
  await page.locator('.ProseMirror p', { hasText: 'Last paragraph.' }).click()
  await page.keyboard.press('End')
}

test('the top bar turns the current paragraph into a code block (DR-CB-01.1)', async ({ page }) => {
  await endOfLastParagraph(page)
  await topBarCodeBlock(page).click()
  await expect(page.locator('.milkdown-code-block')).toHaveCount(4)
  expect(await saved(page)).toBe(DOC.replace('Last paragraph.\n', '```\nLast paragraph.\n```\n'))
})

test('the slash menu Code item inserts a code block (DR-CB-01.1)', async ({ page }) => {
  await endOfLastParagraph(page)
  await page.keyboard.press('Enter')
  await page.keyboard.type('/code')
  await page.locator('.milkdown-slash-menu li', { hasText: 'Code' }).click()
  await page.keyboard.type('npm run dev')
  expect(await saved(page)).toBe(DOC + '\n```\nnpm run dev\n```\n')
})

test('three backticks and Enter, and Ctrl+Alt+C, insert code blocks (DR-CB-01.1)', async ({
  page,
}) => {
  await endOfLastParagraph(page)
  await page.keyboard.press('Enter')
  await page.keyboard.type('```')
  await page.keyboard.press('Enter')
  await page.keyboard.type('ls -la')
  await expect(page.locator('.milkdown-code-block')).toHaveCount(4)
  expect(await saved(page)).toBe(DOC + '\n```\nls -la\n```\n')

  await page.locator('.ProseMirror p', { hasText: 'Intro paragraph.' }).click()
  await page.keyboard.press('Control+Alt+c')
  await expect(page.locator('.milkdown-code-block')).toHaveCount(5)
  expect(await saved(page)).toBe(
    ('```\nIntro paragraph.\n```\n' + DOC.slice('Intro paragraph.\n'.length)).replace(
      'Last paragraph.\n',
      'Last paragraph.\n\n```\nls -la\n```\n',
    ),
  )
})

test('the picker lists common languages first and writes the short name, keeping the rest of the info string (FR-CB-002, FR-CB-004)', async ({
  page,
}) => {
  await block(page, 0).locator('.language-button').click()
  const items = block(page, 0).locator('.language-list-item')
  // The current language first, then the common languages.
  await expect(items.nth(0)).toHaveText('TypeScript (ts)')
  await expect(items.nth(1)).toHaveText('Shell (bash)')
  await expect(items.nth(2)).toHaveText('powershell')
  await block(page, 0).locator('.search-input').fill('tsx')
  await block(page, 0).locator('.language-list-item', { hasText: 'TSX' }).click()
  await expect(block(page, 0).locator('.language-button')).toHaveText('tsx')
  expect(await saved(page)).toBe(
    withBlock(META, ['```tsx title="a.ts"', 'const a: number = 1', '```']),
  )
})

test('a language typed into the picker is applied with Enter (FR-CB-003)', async ({ page }) => {
  await block(page, 2).locator('.language-button').click()
  await block(page, 2).locator('.search-input').fill('console')
  await page.keyboard.press('Enter')
  await expect(block(page, 2).locator('.language-picker .list-wrapper')).toHaveCount(0)
  await expect(block(page, 2).locator('.language-button')).toHaveText('console')
  expect(await saved(page)).toBe(
    withBlock(PLAIN, ['```console', 'first line', 'second line', '```']),
  )

  await block(page, 2).locator('.language-button').click()
  await block(page, 2).locator('.search-input').fill('Shell')
  await page.keyboard.press('Enter')
  await expect(block(page, 2).locator('.language-button')).toHaveText('bash')
})

test('Tab indents with the block’s indentation and keeps focus in the block (DR-CB-01.2, FR-CB-001)', async ({
  page,
}) => {
  await line(page, 1, 'echo b').click()
  await page.keyboard.press('Home')
  await page.keyboard.press('Tab')
  await line(page, 2, 'second line').click()
  await page.keyboard.press('Home')
  await page.keyboard.press('Tab')
  await page.keyboard.type('x')
  expect(await saved(page)).toBe(
    withBlock(MAKE, ['```make', 'all:', '\techo a', '\techo b', '```']).replace(
      PLAIN.join('\n'),
      ['```', 'first line', '  xsecond line', '```'].join('\n'),
    ),
  )
})

test('the copy button copies the block’s content (DR-CB-01.4)', async ({ page }) => {
  await block(page, 1).hover()
  await block(page, 1).locator('.copy-button').click()
  // Windows' clipboard gives the text back with CRLF line endings.
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied.replace(/\r\n/g, '\n')).toBe('all:\n\techo a\necho b')
})

test('blocks are highlighted by language in a light theme, unknown ones plain (DR-SH-01.1, 01.3, FR-SH-002)', async ({
  page,
}) => {
  // Highlighted tokens are spans with a style class inside the line.
  await expect(line(page, 0, 'const a').locator('span').first()).toBeVisible()
  await expect(line(page, 2, 'first line').locator('span')).toHaveCount(0)
  // The app's muted surface, not Crepe's default One Dark.
  const background = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundColor)
  const muted = await page.evaluate(() => {
    const probe = document.createElement('div')
    probe.style.backgroundColor = 'var(--muted)'
    document.body.append(probe)
    const colour = getComputedStyle(probe).backgroundColor
    probe.remove()
    return colour
  })
  expect(await background('.milkdown-code-block .cm-editor')).toBe(muted)
  expect(await background('.milkdown-code-block .cm-gutters')).toBe(muted)
  // The monospace font (DR-CB-01.2).
  const font = await line(page, 0, 'const a').evaluate((el) => getComputedStyle(el).fontFamily)
  expect(font).toMatch(/monospace|Cascadia|Consolas/)
})

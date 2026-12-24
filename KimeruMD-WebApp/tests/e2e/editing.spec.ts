// WYSIWYG editing in a real browser (KIMP-005): typing across blocks, Markdown typed as text,
// the clipboard, and the editor column. Each edit is saved and checked against the file's lines.

import { expect, type Page, test } from '@playwright/test'
import { activeEditor, activePanel, openWorkspace, readFile, treeItem } from './helpers.ts'

const DOC = [
  '# Notes',
  '',
  'First paragraph.',
  '',
  'Second paragraph.',
  '',
  '```ts',
  'const x = 1',
  '```',
  '',
  'Last paragraph.',
  '',
].join('\n')

const editor = (page: Page) => activeEditor(page)
const paragraph = (page: Page, text: string) =>
  page.locator('[data-active] .ProseMirror p', { hasText: text })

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

test("renders the code block with CodeMirror, and the formatting toolbar instead of Crepe's top bar (DR-WY-01.1, DR-WY-03.1)", async ({
  page,
}) => {
  await expect(page.getByRole('toolbar', { name: 'Formatting' })).toBeVisible()
  await expect(page.locator('.milkdown-top-bar')).toHaveCount(0)
  await expect(page.locator('.milkdown-code-block .cm-content')).toHaveText('const x = 1')
  await expect(editor(page)).not.toContainText('```')
})

test('typing, Enter and Backspace across blocks change only those lines (DR-WY-02.1)', async ({
  page,
}) => {
  await paragraph(page, 'First paragraph.').click()
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Inserted.')
  // Backspace at the start of "Second paragraph." joins it to the block above.
  await paragraph(page, 'Second paragraph.').click()
  await page.keyboard.press('Home')
  await page.keyboard.press('Backspace')
  expect(await saved(page)).toBe(DOC.replace('Second paragraph.', 'Inserted.Second paragraph.'))
})

test('an empty paragraph left between two blocks saves nothing (KIMP-018 DR-GN-02.4)', async ({
  page,
}) => {
  await paragraph(page, 'First paragraph.').click()
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  expect(await saved(page)).toBe(DOC)
  // They're still there to type in.
  await page.keyboard.type('Typed.')
  await expect(paragraph(page, 'Typed.')).toBeVisible()
  await expect
    .poll(async () => (await readFile(page, 'notes.md')).text)
    .toBe(DOC.replace('First paragraph.\n', 'First paragraph.\n\nTyped.\n'))
})

test('a word selected with the mouse is replaced by typing (DR-WY-02.1)', async ({ page }) => {
  // Double-click the middle of the word "Last".
  const word = await paragraph(page, 'Last paragraph.').evaluate((p) => {
    const range = document.createRange()
    range.setStart(p.firstChild!, 0)
    range.setEnd(p.firstChild!, 4)
    const rect = range.getBoundingClientRect()
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
  })
  await page.mouse.dblclick(word.x, word.y)
  await page.keyboard.type('Final')
  expect(await saved(page)).toBe(DOC.replace('Last paragraph.', 'Final paragraph.'))
})

test('cut removes the selection and puts it on the clipboard (DR-WY-02.1)', async ({ page }) => {
  // Cut "Second " and paste it at the end of the first paragraph.
  await paragraph(page, 'Second paragraph.').click()
  await page.keyboard.press('Home')
  for (let i = 0; i < 'Second '.length; i++) await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Control+x')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('Second ')
  await paragraph(page, 'First paragraph.').click()
  await page.keyboard.press('End')
  await page.keyboard.type(' ')
  await page.keyboard.press('Control+v')
  expect(await saved(page)).toBe(
    DOC.replace('First paragraph.', 'First paragraph. Second ').replace(
      '\nSecond paragraph.',
      '\nparagraph.',
    ),
  )
})

test('Markdown typed as text converts as you type (DR-WY-02.2)', async ({ page }) => {
  await paragraph(page, 'Last paragraph.').click()
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await page.keyboard.type('## Heading two')
  await page.keyboard.press('Enter')
  await page.keyboard.type('- item one')
  await expect(page.locator('[data-active] .ProseMirror h2')).toHaveText('Heading two')
  await expect(page.locator('[data-active] .ProseMirror ul li')).toHaveText('item one')
  expect(await saved(page)).toBe(DOC + '\n## Heading two\n\n- item one\n')
})

test('copying puts Markdown and HTML on the clipboard (FR-WY-004)', async ({ page }) => {
  // Select from the start of the heading to the end of the first paragraph.
  await paragraph(page, 'First paragraph.').click()
  await editor(page).evaluate((el) => {
    const heading = el.querySelector('h1')!.firstChild!
    const first = [...el.querySelectorAll('p')].find((p) => p.textContent === 'First paragraph.')!
    window
      .getSelection()!
      .setBaseAndExtent(heading, 0, first.firstChild!, 'First paragraph.'.length)
  })
  await page.keyboard.press('Control+c')
  const clipboard = await page.evaluate(async () => {
    const [item] = await navigator.clipboard.read()
    return {
      types: item.types,
      text: await (await item.getType('text/plain')).text(),
    }
  })
  expect(clipboard.types).toContain('text/html')
  expect(clipboard.text.trim()).toBe('# Notes\n\nFirst paragraph.')
})

test('copying unformatted text inside one paragraph gives just the text (FR-WY-004)', async ({
  page,
}) => {
  await paragraph(page, 'First paragraph.').click()
  await editor(page).evaluate((el) => {
    const first = [...el.querySelectorAll('p')].find((p) => p.textContent === 'First paragraph.')!
    window.getSelection()!.setBaseAndExtent(first.firstChild!, 6, first.firstChild!, 15)
  })
  await page.keyboard.press('Control+c')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('paragraph')
})

async function writeHtmlToClipboard(page: Page, html: string, text: string) {
  await page.evaluate(
    async ({ html, text }) => {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([text], { type: 'text/plain' }),
        }),
      ])
    },
    { html, text },
  )
}

test('pasting from another app keeps formatting; Ctrl+Shift+V pastes plain text (FR-WY-003)', async ({
  page,
}) => {
  await writeHtmlToClipboard(page, '<p>Pasted <strong>bold</strong> text</p>', 'Pasted bold text')
  await paragraph(page, 'Last paragraph.').click()
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Control+v')
  await expect(page.locator('[data-active] .ProseMirror strong', { hasText: 'bold' })).toBeVisible()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Control+Shift+v')
  expect(await saved(page)).toBe(DOC + '\nPasted **bold** text\n\nPasted bold text\n')
})

test('the editing column has a readable width and scrolls on its own (DR-WY-02.3)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 500 })
  const width = await editor(page).evaluate((el) => el.getBoundingClientRect().width)
  expect(width).toBeLessThanOrEqual(56 * 16)
  const main = activePanel(page)
  await main.evaluate((el) => {
    const filler = document.createElement('div')
    filler.style.height = '3000px'
    el.appendChild(filler)
    el.scrollTop = 1000
  })
  expect(await main.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
  expect(await page.evaluate(() => document.scrollingElement!.scrollTop)).toBe(0)
  await expect(page.getByRole('tree')).toBeInViewport()
})

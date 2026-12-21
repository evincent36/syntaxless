// Following links (KIMP-029) and going back and forward (KIMP-035) in real Chromium: Ctrl+click,
// the popover's Open button, the URL field's suggestions, scrolling to a heading, Alt+Left and
// Alt+Right, the toolbar buttons and the browser's own Back and Forward. Following links never
// writes a file.

import { expect, type Page, test } from '@playwright/test'
import {
  activeEditor,
  activePanel,
  openWorkspace,
  readFile,
  toolbarButton,
  treeItem,
} from './helpers.ts'

const LONG = Array.from({ length: 40 }, (_, i) => `Paragraph ${i + 1}.`).join('\n\n')

const files = {
  'CLAUDE.md': '# Claude\n\n@docs/guide.md\n',
  'docs/guide.md': [
    '# Guide',
    '',
    LONG,
    '',
    'See [the ADR](decisions/ADR-0001.md#context) and [the site](https://example.com).',
    '',
    'Jump to [the end](#the-end) or [a missing file](nowhere.md).',
    '',
    '## The end',
    '',
    'Last.',
    '',
  ].join('\n'),
  'docs/decisions/ADR-0001.md': `# ADR-0001\n\n${LONG}\n\n## Context\n\nWhy.\n\n${LONG}\n`,
}

const link = (page: Page, text: string) =>
  page.locator('[data-active] .ProseMirror a', { hasText: text })
const popover = (page: Page) => page.locator('.milkdown-link-preview')
const tabs = (page: Page) => page.getByRole('tablist', { name: 'Open files' }).getByRole('tab')
const scrollTop = (page: Page) => activePanel(page).evaluate((element) => element.scrollTop)
const cursorText = (page: Page) =>
  page.evaluate(
    () => window.getSelection()?.anchorNode?.parentElement?.closest('h1,h2,h3,p')?.textContent,
  )
const notice = (page: Page) => page.getByRole('status').filter({ hasText: /Not found|Can't open/ })

async function openGuide(page: Page) {
  await treeItem(page, 'docs').click()
  await treeItem(page, 'guide.md').click()
  await expect(activeEditor(page)).toContainText('See the ADR')
}

test.beforeEach(async ({ page }) => {
  await openWorkspace(page, files)
})

test('Ctrl+click follows a link to its heading; Alt+Left and Alt+Right go back and forward to the same place (DR-FL-01.1, DR-FL-01.2, DR-FL-02.1, DR-NV-02.1, FR-NV-001)', async ({
  page,
}) => {
  await openGuide(page)
  const guideBefore = await readFile(page, 'docs/guide.md')

  // A plain click only places the cursor.
  await link(page, 'the ADR').click()
  await expect(activeEditor(page)).toContainText('See the ADR')
  const guideScroll = await scrollTop(page)
  expect(guideScroll).toBeGreaterThan(200)

  await link(page, 'the ADR').click({ modifiers: ['Control'] })
  await expect(activeEditor(page)).toContainText('Why.')
  // The preview tab (KIMP-040 OQ-04), the file highlighted in the explorer, its heading at the top.
  await expect(tabs(page)).toHaveCount(1)
  await expect(treeItem(page, 'ADR-0001.md')).toHaveAttribute('aria-selected', 'true')
  await expect.poll(() => cursorText(page)).toBe('Context')
  const heading = activePanel(page).locator('h2', { hasText: 'Context' })
  await expect
    .poll(async () => (await heading.boundingBox())!.y - (await activePanel(page).boundingBox())!.y)
    .toBeLessThan(60)

  await page.keyboard.press('Alt+ArrowLeft')
  await expect(activeEditor(page)).toContainText('See the ADR')
  await expect.poll(async () => Math.abs((await scrollTop(page)) - guideScroll)).toBeLessThan(5)

  await page.keyboard.press('Alt+ArrowRight')
  await expect(activeEditor(page)).toContainText('Why.')

  // Following links writes nothing.
  expect(await readFile(page, 'docs/guide.md')).toEqual(guideBefore)
})

test('the popover’s Open button and its relative URL follow the link (DR-FL-01.5)', async ({
  page,
}) => {
  await openGuide(page)
  await page.locator('[data-active] .ProseMirror p', { hasText: 'Last.' }).click()
  await link(page, 'the ADR').hover()
  await expect(popover(page)).toHaveAttribute('data-show', 'true')
  await popover(page).getByRole('button', { name: 'Open link' }).click()
  await expect(activeEditor(page)).toContainText('Why.')

  await page.keyboard.press('Alt+ArrowLeft')
  await expect(activeEditor(page)).toContainText('See the ADR')
  await page.locator('[data-active] .ProseMirror p', { hasText: 'Last.' }).click()
  await link(page, 'the ADR').hover()
  let opened = false
  page.context().on('page', () => (opened = true))
  await popover(page).locator('.link-display').click()
  await expect(activeEditor(page)).toContainText('Why.')
  expect(opened).toBe(false)
})

test('a web link opens in a new browser tab (DR-FL-03.1)', async ({ page }) => {
  await openGuide(page)
  await page
    .context()
    .route('https://example.com/**', (route) => route.fulfill({ body: 'example' }))
  const opened = page.context().waitForEvent('page')
  await link(page, 'the site').click({ modifiers: ['Control'] })
  expect((await opened).url()).toContain('example.com')
  await expect(activeEditor(page)).toContainText('See the ADR')
})

test('a heading in the same file, and a missing file (DR-FL-02.1, DR-FL-03.2)', async ({
  page,
}) => {
  await openGuide(page)
  await link(page, 'the end').click({ modifiers: ['Control'] })
  await expect.poll(() => cursorText(page)).toBe('The end')
  await link(page, 'a missing file').click({ modifiers: ['Control'] })
  await expect(notice(page)).toHaveText(/Not found: docs\/nowhere\.md/)
  await expect(activeEditor(page)).toContainText('See the ADR')
})

test('Ctrl+click on an @path import in CLAUDE.md opens it (DR-FL-01.3)', async ({ page }) => {
  await treeItem(page, 'CLAUDE.md').click()
  await activePanel(page)
    .locator('.kimeru-at-path')
    .click({ modifiers: ['Control'] })
  await expect(activeEditor(page)).toContainText('See the ADR')
})

test('the URL field suggests workspace files (DR-FL-01.6)', async ({ page }) => {
  await treeItem(page, 'CLAUDE.md').click()
  await activePanel(page).locator('h1').click()
  await page.keyboard.press('End')
  await page.keyboard.press('Shift+Home')
  await page.keyboard.press('Control+k')
  const field = page.locator('.milkdown-link-edit input')
  await expect(field).toBeFocused()
  const options = await field.evaluate((input) =>
    [...((input as HTMLInputElement).list?.options ?? [])].map((option) => option.value),
  )
  expect(options).toEqual(['docs/decisions/ADR-0001.md', 'docs/guide.md'])
})

test('the toolbar buttons and the browser’s own Back and Forward move through the same history (DR-NV-01.2, DR-NV-02.4)', async ({
  page,
}) => {
  await treeItem(page, 'CLAUDE.md').click()
  await expect(activeEditor(page)).toContainText('Claude')
  // Nothing to go back to: Kimeru-MarkDown's Back is disabled, and Alt+Left stays in the app.
  await expect(toolbarButton(page, 'Go back')).toBeDisabled()
  await page.keyboard.press('Alt+ArrowLeft')
  await expect(activeEditor(page)).toContainText('Claude')

  await openGuide(page)
  await toolbarButton(page, 'Go back').click()
  await expect(activeEditor(page)).toContainText('Claude')
  await expect(toolbarButton(page, 'Go forward')).toBeEnabled()
  await toolbarButton(page, 'Go forward').click()
  await expect(activeEditor(page)).toContainText('See the ADR')

  await page.goBack()
  await expect(activeEditor(page)).toContainText('Claude')
  await page.goForward()
  await expect(activeEditor(page)).toContainText('See the ADR')
  await expect(page.getByRole('tree')).toBeVisible()
})

// Quick open (KIMP-034) in a real browser, with real File System Access handles (see helpers.ts).

import { expect, test } from '@playwright/test'
import { activeEditor, openWorkspace, readFile, treeItem } from './helpers.ts'

const RULES = '---\npaths:\n  - "src/**"\n---\n\n# Frontend rules\n'

test('Ctrl+P finds a file by fuzzy name and opens it, autosaving the current file first', async ({
  page,
}) => {
  await openWorkspace(page, {
    'CLAUDE.md': '# Claude\n',
    '.claude/rules/frontend.md': RULES,
    'docs/03-design/architecture/tech-stack.md': '# Tech Stack\n',
    'docs/glossary.md': '# Glossary\n',
  })
  await page.keyboard.press('Control+p')
  await page.keyboard.type('frontend')
  await page.keyboard.press('Enter')
  await expect(treeItem(page, 'frontend.md')).toHaveAttribute('aria-current', 'page')

  await page.getByLabel('Frontmatter YAML').fill('paths: []')
  await page.keyboard.press('Control+p')
  const search = page.getByRole('combobox', { name: 'Search files by name' })
  await expect(search).toBeFocused()
  await page.keyboard.type('techst')
  const option = page.getByRole('option', { name: 'docs/03-design/architecture/tech-stack.md' })
  await expect(option.locator('mark')).toHaveText(['tech', 'st'])
  await page.keyboard.press('Enter')

  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(activeEditor(page)).toContainText('Tech Stack')
  await expect(treeItem(page, 'tech-stack.md')).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('tree')).toBeFocused()
  expect((await readFile(page, '.claude/rules/frontend.md')).text).toBe(
    RULES.replace('paths:\n  - "src/**"', 'paths: []'),
  )

  // FR-QO-002: Ctrl+P, Enter goes back to the previous file.
  await page.keyboard.press('Control+p')
  await page.keyboard.press('Enter')
  await expect(treeItem(page, 'frontend.md')).toHaveAttribute('aria-current', 'page')
})

test('Escape closes Quick open and keeps the current file', async ({ page }) => {
  await openWorkspace(page, { 'CLAUDE.md': '# Claude\n', 'docs/glossary.md': '# Glossary\n' })
  await treeItem(page, 'CLAUDE.md').click()
  await page.keyboard.press('Control+p')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(treeItem(page, 'CLAUDE.md')).toHaveAttribute('aria-current', 'page')
})

test('results stay fast in a workspace of 2,000 files (DR-QO-01.3)', async ({ page }) => {
  const files: Record<string, string> = {}
  for (let i = 0; i < 2000; i++) {
    files[`docs/section-${i % 40}/part-${i % 7}/requirement-${i}-name.md`] = `# File ${i}\n`
  }
  await openWorkspace(page, files)

  // Time from each key to the list's update, measured in the page.
  await page.evaluate(() => {
    const timing = { start: 0, times: [] as number[] }
    ;(window as unknown as { quickOpenTiming: typeof timing }).quickOpenTiming = timing
    const onKey = () => (timing.start = performance.now())
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('input', onKey, true)
    new MutationObserver(() => {
      if (!timing.start || !document.getElementById('quick-open-results')) return
      timing.times.push(performance.now() - timing.start)
      timing.start = 0
    }).observe(document.body, { childList: true, subtree: true, characterData: true })
  })

  await page.keyboard.press('Control+p')
  // Every file is listed, though only the rows in view are drawn.
  await expect(page.getByRole('option').first()).toHaveAttribute('aria-setsize', '2000')
  // ArrowUp wraps to the last file, which scrolls into view.
  await page.keyboard.press('ArrowUp')
  const lastRow = page.getByRole('option', { selected: true })
  await expect(lastRow).toHaveAttribute('aria-posinset', '2000')
  await expect(lastRow).toBeInViewport()
  for (const key of 'req1999') {
    await page.keyboard.type(key)
    await page.waitForTimeout(150)
  }
  await expect(page.getByRole('option').first()).toHaveAttribute(
    'aria-label',
    'docs/section-39/part-4/requirement-1999-name.md',
  )

  const times = await page.evaluate(
    () => (window as unknown as { quickOpenTiming: { times: number[] } }).quickOpenTiming.times,
  )
  expect(times.length).toBeGreaterThanOrEqual(8)
  // The requirement is 100 ms in the built app, where this measures 20-60 ms. This suite runs on
  // the dev server, whose development build of React is several times slower, so it allows 200 ms:
  // enough to catch the list drawing every row again (over 1 s).
  expect(Math.max(...times)).toBeLessThan(200)
})

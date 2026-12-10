// Open, edit and save in a real browser (KIMP-002, KIMP-003, KIMP-025). The folder picker can't be
// driven by Playwright, so it's replaced with a folder in the origin private file system: real
// File System Access handles, with real reads, writes and modified times.

import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, type Page, test } from '@playwright/test'

const RULES = [
  '---',
  'paths:',
  '  - "src/**"',
  '---',
  '',
  '# Frontend rules',
  '',
  '* Use React.',
  '* Use __Tailwind__.',
  '',
  '| a | b |',
  '|:-|-:|',
  '| 1 | 2 |',
  '',
  'Last paragraph.',
  '',
].join('\r\n')

const FILES: Record<string, string> = {
  'CLAUDE.md': '# Claude\n\nSee @docs/guide.md\n',
  '.claude/rules/frontend.md': RULES,
  'docs/guide.md': '# Guide\n\nRead me.\n',
  'package.json': '{}',
}

async function seed(page: Page, files: Record<string, string>) {
  await page.evaluate(async (files) => {
    const root = await navigator.storage.getDirectory()
    const repo = await root.getDirectoryHandle('repo', { create: true })
    for (const [path, text] of Object.entries(files)) {
      const parts = path.split('/')
      const name = parts.pop()!
      let dir = repo
      for (const part of parts) dir = await dir.getDirectoryHandle(part, { create: true })
      const file = await dir.getFileHandle(name, { create: true })
      const writable = await file.createWritable()
      await writable.write(text)
      await writable.close()
    }
  }, files)
}

async function readFile(page: Page, path: string): Promise<{ text: string; lastModified: number }> {
  return page.evaluate(async (path) => {
    const parts = path.split('/')
    const name = parts.pop()!
    let dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('repo')
    for (const part of parts) dir = await dir.getDirectoryHandle(part)
    const file = await (await dir.getFileHandle(name)).getFile()
    return { text: await file.text(), lastModified: file.lastModified }
  }, path)
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.showDirectoryPicker = async () =>
      (await navigator.storage.getDirectory()).getDirectoryHandle('repo', { create: true })
  })
  await page.goto('/')
  await seed(page, FILES)
  await page.getByRole('main').getByRole('button', { name: 'Open folder' }).click()
  await expect(page.getByRole('tree')).toBeVisible()
})

const treeItem = (page: Page, name: string) => page.getByRole('treeitem', { name, exact: true })

async function openRules(page: Page) {
  await treeItem(page, '.claude').click()
  await treeItem(page, 'rules').click()
  await treeItem(page, 'frontend.md').click()
  await expect(page.locator('.ProseMirror')).toContainText('Frontend rules')
}

test('shows the Markdown tree and opens a file', async ({ page }) => {
  await expect(page.getByRole('treeitem')).toHaveText(['.claude', 'docs', 'CLAUDE.md'])
  await expect(page).toHaveTitle('repo - KimeruMD')
  await treeItem(page, 'CLAUDE.md').click()
  await expect(page.locator('.ProseMirror')).toContainText('Claude')
  await expect(page.getByTestId('file-path')).toHaveText('CLAUDE.md')
})

test('Ctrl+S saves an edit and changes only the edited line', async ({ page }) => {
  await openRules(page)
  await page.locator('.ProseMirror p', { hasText: 'Last paragraph.' }).click()
  await page.keyboard.press('End')
  await page.keyboard.type(' Edited.')
  await expect(page.getByTestId('save-status')).toHaveText('Unsaved changes')
  await page.keyboard.press('Control+s')
  await expect(page.getByTestId('save-status')).toHaveText('Saved')
  const { text } = await readFile(page, '.claude/rules/frontend.md')
  expect(text).toBe(RULES.replace('Last paragraph.', 'Last paragraph. Edited.'))
})

test('saving without edits writes nothing', async ({ page }) => {
  await openRules(page)
  const before = await readFile(page, '.claude/rules/frontend.md')
  await page.keyboard.press('Control+s')
  await treeItem(page, 'CLAUDE.md').click()
  await expect(page.getByTestId('file-path')).toHaveText('CLAUDE.md')
  expect(await readFile(page, '.claude/rules/frontend.md')).toEqual(before)
})

test('switching files saves the edited file first', async ({ page }) => {
  await openRules(page)
  await page.locator('.ProseMirror h1').click()
  await page.keyboard.press('End')
  await page.keyboard.type('!')
  await treeItem(page, 'CLAUDE.md').click()
  await expect(page.getByTestId('file-path')).toHaveText('CLAUDE.md')
  const { text } = await readFile(page, '.claude/rules/frontend.md')
  expect(text).toBe(RULES.replace('# Frontend rules', '# Frontend rules!'))
})

test('does not overwrite a file changed on disk', async ({ page }) => {
  await openRules(page)
  await page.locator('.ProseMirror p', { hasText: 'Last paragraph.' }).click()
  await page.keyboard.type('x')
  await seed(page, { '.claude/rules/frontend.md': '# Changed by Claude Code\n' })
  await page.keyboard.press('Control+s')
  await expect(page.getByTestId('save-status')).toHaveText('Changed on disk')
  expect((await readFile(page, '.claude/rules/frontend.md')).text).toBe(
    '# Changed by Claude Code\n',
  )
})

// KIMP-003 FR-SV-008, automated: this repository's own Markdown files, saved without edits, stay
// byte-identical with their modified times; an edit changes only the edited block's lines.
test.describe("this repository's Markdown files", () => {
  const repoRoot = path.resolve(process.cwd(), '..')
  const repoFiles: Record<string, string> = {}
  for (const entry of readdirSync(repoRoot, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !/\.md$/i.test(entry.name)) continue
    const full = path.join(entry.parentPath, entry.name)
    const relative = path.relative(repoRoot, full).split(path.sep).join('/')
    if (/^(KimeruMD-WebApp|node_modules|\.git)\//.test(relative)) continue
    repoFiles[relative] = readFileSync(full, 'utf8')
  }
  const paths = Object.keys(repoFiles).sort()

  test.beforeEach(async ({ page }) => {
    await seed(page, repoFiles)
    await page.getByRole('button', { name: 'Open another folder' }).click()
    // README.md is only in the reopened folder, so the new tree has loaded.
    await expect(page.getByRole('treeitem', { name: 'README.md', exact: true })).toBeVisible()
    await expect(page.getByLabel('Scanning folder')).toHaveCount(0)
  })

  async function open(page: Page, filePath: string) {
    await page.getByLabel('Filter files').fill(filePath)
    await page.locator(`[role=treeitem][title="${filePath}"]`).click()
    await expect(page.getByTestId('file-path')).toHaveText(filePath)
    await expect(page.locator('.ProseMirror')).toBeVisible()
  }

  test('saving without edits leaves every file unchanged', async ({ page }) => {
    test.setTimeout(120_000)
    expect(paths.length).toBeGreaterThan(20)
    const before = new Map<string, { text: string; lastModified: number }>()
    for (const filePath of paths) before.set(filePath, await readFile(page, filePath))
    for (const filePath of paths) {
      await open(page, filePath)
      await page.keyboard.press('Control+s')
      await expect(page.getByTestId('save-status')).toHaveText('Saved')
    }
    await page.getByLabel('Filter files').fill('')
    for (const filePath of paths)
      expect(await readFile(page, filePath), filePath).toEqual(before.get(filePath))
  })

  for (const filePath of [
    'CLAUDE.md',
    'docs/01-product/project-scope.md',
    '.claude/rules/frontend.md',
  ]) {
    test(`an edit to ${filePath} changes only the edited block`, async ({ page }) => {
      await open(page, filePath)
      const paragraph = page.locator('.ProseMirror > p').filter({ hasText: /\w/ }).last()
      await paragraph.click()
      await page.keyboard.press('End')
      await page.keyboard.type(' EDITED')
      await page.keyboard.press('Control+s')
      await expect(page.getByTestId('save-status')).toHaveText('Saved')
      const before = repoFiles[filePath].split('\n')
      const after = (await readFile(page, filePath)).text.split('\n')
      let first = 0
      while (before[first] === after[first]) first++
      let lastBefore = before.length - 1
      let lastAfter = after.length - 1
      while (before[lastBefore] === after[lastAfter]) {
        lastBefore--
        lastAfter--
      }
      const changed = after.slice(first, lastAfter + 1)
      expect(changed.join('\n')).toContain('EDITED')
      // The changed lines are one block: no blank line inside them.
      expect(changed.every((line) => line.trim() !== '')).toBe(true)
      expect(lastBefore - first).toBe(lastAfter - first)
    })
  }
})

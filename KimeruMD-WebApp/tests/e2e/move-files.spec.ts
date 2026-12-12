// Moving files and folders by dragging them in the explorer, in a real browser (KIMP-042): real
// HTML drag and drop, and real File System Access handles with the browser's own move() (see
// helpers.ts: the folder is in the origin private file system).

import { expect, type Page, test } from '@playwright/test'
import { activeEditor, openWorkspace, readFile, treeItem } from './helpers.ts'

const GUIDE = '# Guide\r\n\r\nKeep CRLF.\r\n'

test.beforeEach(async ({ page }) => {
  await openWorkspace(page, {
    'CLAUDE.md': '# Claude\n',
    'docs/guide.md': GUIDE,
    'docs/logo.png': 'png bytes',
    'archive/old.md': '# Old\n',
  })
})

/** The names in a folder of the test folder (`''` for its top), sorted. */
function list(page: Page, path = ''): Promise<string[]> {
  return page.evaluate(async (path) => {
    let dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('repo')
    for (const part of path.split('/').filter(Boolean)) dir = await dir.getDirectoryHandle(part)
    const names: string[] = []
    for await (const key of dir.keys()) names.push(key)
    return names.sort()
  }, path)
}

async function confirmMove(page: Page, title: string) {
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toContainText(title)
  await dialog.getByRole('button', { name: 'Move' }).click()
  await expect(dialog).toHaveCount(0)
}

test('a file dragged onto a folder moves there, unchanged, and stays open (DR-MV-01.1, DR-MV-02.1)', async ({
  page,
}) => {
  await treeItem(page, 'CLAUDE.md').click()
  await expect(activeEditor(page)).toContainText('Claude')
  await activeEditor(page).getByText('Claude').click()
  await page.keyboard.press('End')
  await page.keyboard.type(' notes')

  await treeItem(page, 'CLAUDE.md').dragTo(treeItem(page, 'docs'))
  await confirmMove(page, 'Move CLAUDE.md into docs?')
  await expect(treeItem(page, 'CLAUDE.md')).toHaveAttribute('title', 'docs/CLAUDE.md')
  await expect(treeItem(page, 'CLAUDE.md')).toHaveAttribute('aria-current', 'page')
  // The edit was saved before the move, and the file moved with it.
  expect((await readFile(page, 'docs/CLAUDE.md')).text).toBe('# Claude notes\n')
  expect(await list(page)).toEqual(['archive', 'docs'])

  // The tab is the same: more typing saves at the new path. The tree has the focus after a move.
  await activeEditor(page).getByText('Claude notes').click()
  await page.keyboard.press('End')
  await page.keyboard.type('!')
  await expect(page.getByTestId('save-status')).toHaveText('Saved', { timeout: 5000 })
  await expect
    .poll(async () => (await readFile(page, 'docs/CLAUDE.md')).text)
    .toBe('# Claude notes!\n')
})

test('a folder dragged onto another moves with its non-Markdown files (FR-MV-004)', async ({
  page,
}) => {
  await treeItem(page, 'docs').dragTo(treeItem(page, 'archive'))
  await confirmMove(page, 'Move docs into archive?')
  await expect(treeItem(page, 'docs')).toHaveAttribute('title', 'archive/docs')
  expect(await list(page, 'archive/docs')).toEqual(['guide.md', 'logo.png'])
  expect((await readFile(page, 'archive/docs/guide.md')).text).toBe(GUIDE)
  expect((await readFile(page, 'archive/docs/logo.png')).text).toBe('png bytes')
  expect(await list(page)).toEqual(['CLAUDE.md', 'archive'])
})

test('holding over a collapsed folder expands it, and a drop on the empty tree goes to the top (FR-MV-002)', async ({
  page,
}) => {
  await expect(treeItem(page, 'archive')).toHaveAttribute('aria-expanded', 'false')
  // Drag CLAUDE.md, hold it over archive until it expands, then drop it on old.md (into archive).
  await treeItem(page, 'CLAUDE.md').hover()
  await page.mouse.down()
  const archive = (await treeItem(page, 'archive').boundingBox())!
  await page.mouse.move(archive.x + 30, archive.y + archive.height / 2, { steps: 5 })
  await expect(treeItem(page, 'archive')).toHaveAttribute('data-drop-target', '')
  await expect(treeItem(page, 'archive')).toHaveAttribute('aria-expanded', 'true', {
    timeout: 2000,
  })
  const old = (await treeItem(page, 'old.md').boundingBox())!
  await page.mouse.move(old.x + 30, old.y + old.height / 2, { steps: 5 })
  await page.mouse.up()
  await confirmMove(page, 'Move CLAUDE.md into archive?')
  expect(await list(page, 'archive')).toEqual(['CLAUDE.md', 'old.md'])

  // Back to the top, by dropping below the rows.
  const tree = page.getByRole('tree')
  const box = (await tree.boundingBox())!
  await treeItem(page, 'CLAUDE.md').dragTo(tree, {
    targetPosition: { x: box.width / 2, y: box.height - 10 },
  })
  await confirmMove(page, 'Move CLAUDE.md into repo?')
  expect(await list(page)).toEqual(['CLAUDE.md', 'archive', 'docs'])
})

test('a row dropped in the editor inserts nothing, and the file stays put (FR-MV-003)', async ({
  page,
}) => {
  await treeItem(page, 'CLAUDE.md').click()
  await expect(activeEditor(page)).toContainText('Claude')
  await treeItem(page, 'docs').dragTo(activeEditor(page))
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
  await expect(activeEditor(page)).toHaveText('Claude')
  expect(await list(page)).toEqual(['CLAUDE.md', 'archive', 'docs'])
})

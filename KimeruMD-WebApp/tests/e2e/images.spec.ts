// Images in a real browser (KIMP-013): workspace images shown from relative paths, the missing
// image placeholder, the image dialog from the top bar and slash menu with workspace suggestions,
// Edit and Remove on an image, and pasted and dropped images saved into images/. Each change is
// saved and the file compared in full.

import { expect, type Page, test } from '@playwright/test'
import { openWorkspace, readFile, treeItem } from './helpers.ts'

// A 1 × 1 PNG.
const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>'

const DOC = [
  'Intro paragraph.',
  '',
  '![Tree](tree.png "The tree")',
  '',
  '![Logo](/logo.svg)',
  '',
  '![Missing](missing.png)',
  '',
  '![Remote](https://example.invalid/remote.png)',
  '',
  'Last paragraph.',
  '',
].join('\n')

const editor = (page: Page) => page.locator('.ProseMirror')
const image = (page: Page, alt: string) =>
  page.locator('.ProseMirror .milkdown-image-block', { has: page.locator(`img[alt="${alt}"]`) })
const dialog = (page: Page) => page.getByRole('dialog')
// Crepe's top bar buttons have no labels: this is the one with Crepe's image icon.
const topBarImage = (page: Page) =>
  page.locator('.milkdown-top-bar .top-bar-item:has(path[d^="M19 5V19H5V5H19Z"])')

/** Writes a binary file into the test folder. */
async function seedBinary(page: Page, path: string, base64: string) {
  await page.evaluate(
    async ({ path, base64 }) => {
      const parts = path.split('/')
      const name = parts.pop()!
      let dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('repo')
      for (const part of parts) dir = await dir.getDirectoryHandle(part, { create: true })
      const writable = await (await dir.getFileHandle(name, { create: true })).createWritable()
      await writable.write(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)))
      await writable.close()
    },
    { path, base64 },
  )
}

/** The names in a folder of the test folder, sorted. */
async function listFolder(page: Page, path: string): Promise<string[]> {
  return page.evaluate(async (path) => {
    let dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('repo')
    for (const part of path.split('/')) dir = await dir.getDirectoryHandle(part)
    const names: string[] = []
    for await (const name of dir.keys()) names.push(name)
    return names.sort()
  }, path)
}

test.beforeEach(async ({ page }) => {
  await openWorkspace(page, {
    'docs/guide.md': DOC,
    'logo.svg': SVG,
    'notes.md': '# Notes\n',
  })
  await seedBinary(page, 'docs/tree.png', PNG_BASE64)
  await seedBinary(page, 'docs/pictures/diagram.png', PNG_BASE64)
  await page.getByRole('treeitem', { name: 'docs' }).click()
  await treeItem(page, 'guide.md').click()
  await expect(editor(page)).toContainText('Last paragraph.')
})

async function saved(page: Page) {
  await page.keyboard.press('Control+s')
  await expect(page.getByTestId('save-status')).toHaveText('Saved')
  return (await readFile(page, 'docs/guide.md')).text
}

/** Whether the image has loaded with real pixels. */
const loaded = (page: Page, alt: string) =>
  image(page, alt)
    .locator('img')
    .evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)

test('relative and root paths are read from the workspace (DR-IM-01.1, FR-IM-001)', async ({
  page,
}) => {
  await expect.poll(() => loaded(page, 'Tree')).toBe(true)
  await expect.poll(() => loaded(page, 'Logo')).toBe(true)
  await expect(image(page, 'Tree').locator('img')).toHaveAttribute('src', /^blob:/)
})

test('a URL is given to the browser as it is (FR-IM-002)', async ({ page }) => {
  await expect(image(page, 'Remote').locator('img')).toHaveAttribute(
    'src',
    'https://example.invalid/remote.png',
  )
})

test('a missing image shows its path and alt text, and the file is unchanged (FR-IM-003)', async ({
  page,
}) => {
  await expect(image(page, 'Missing').locator('.image-wrapper')).toHaveAttribute(
    'data-missing',
    'Image not found: missing.png (Missing)',
  )
  await page.locator('.ProseMirror p', { hasText: 'Last paragraph.' }).click()
  await page.keyboard.press('End')
  await page.keyboard.type(' More.')
  expect(await saved(page)).toBe(DOC.replace('Last paragraph.', 'Last paragraph. More.'))
})

test('the resize handle is hidden; the caption button stays (DR-IM-02.3)', async ({ page }) => {
  await image(page, 'Tree').hover()
  await expect(image(page, 'Tree').locator('.image-resize-handle')).toBeHidden()
  await expect(image(page, 'Tree').locator('.operation-item').first()).toBeVisible()
})

test('the top bar opens the image dialog, which suggests workspace images (DR-IM-02.1, FR-IM-004)', async ({
  page,
}) => {
  await page.locator('.ProseMirror p', { hasText: 'Intro paragraph.' }).click()
  await topBarImage(page).click()
  await expect(dialog(page).getByRole('heading', { name: 'Insert image' })).toBeVisible()
  await page.keyboard.type('diag')
  const option = dialog(page).getByRole('option', { name: 'pictures/diagram.png' })
  await expect(option).toBeVisible()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(dialog(page).getByLabel('Path or URL')).toHaveValue('pictures/diagram.png')
  await dialog(page).getByLabel('Alt text').fill('Diagram')
  await dialog(page).getByRole('button', { name: 'Insert' }).click()
  await expect(dialog(page)).toBeHidden()
  await expect.poll(() => loaded(page, 'Diagram')).toBe(true)
  expect(await saved(page)).toBe(
    DOC.replace('Intro paragraph.\n', 'Intro paragraph.\n\n![Diagram](pictures/diagram.png)\n'),
  )
})

test('suggestions include images above the file, as ../ paths (FR-IM-004)', async ({ page }) => {
  await page.locator('.ProseMirror p', { hasText: 'Intro paragraph.' }).click()
  await topBarImage(page).click()
  await page.keyboard.type('logo')
  await expect(dialog(page).getByRole('option', { name: '../logo.svg' })).toBeVisible()
  await page.keyboard.press('Escape') // closes the list
  await expect(dialog(page)).toBeVisible()
  await page.keyboard.press('Escape') // closes the dialog
  await expect(dialog(page)).toBeHidden()
  expect(await readFile(page, 'docs/guide.md')).toMatchObject({ text: DOC })
})

test('the slash menu Image item opens the dialog (DR-IM-02.1)', async ({ page }) => {
  await page.locator('.ProseMirror p', { hasText: 'Last paragraph.' }).click()
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await page.keyboard.type('/image')
  await page.locator('.milkdown-slash-menu li', { hasText: 'Image' }).click()
  await expect(dialog(page).getByRole('heading', { name: 'Insert image' })).toBeVisible()
  await page.keyboard.type('https://example.invalid/new.png')
  await page.keyboard.press('Enter')
  expect(await saved(page)).toBe(DOC + '\n![](https://example.invalid/new.png)\n')
})

test('Edit on an image changes its path and alt text, keeping the caption (DR-IM-02.2)', async ({
  page,
}) => {
  await image(page, 'Tree').hover()
  await image(page, 'Tree').getByRole('button', { name: 'Edit image' }).click()
  await expect(dialog(page).getByRole('heading', { name: 'Edit image' })).toBeVisible()
  await expect(dialog(page).getByLabel('Path or URL')).toHaveValue('tree.png')
  await expect(dialog(page).getByLabel('Alt text')).toHaveValue('Tree')
  await dialog(page).getByLabel('Alt text').fill('The tree view')
  await dialog(page).getByRole('button', { name: 'Save' }).click()
  expect(await saved(page)).toBe(
    DOC.replace('![Tree](tree.png "The tree")', '![The tree view](tree.png "The tree")'),
  )
})

test('Remove on an image deletes only it (DR-IM-02.2)', async ({ page }) => {
  await image(page, 'Missing').hover()
  await image(page, 'Missing').getByRole('button', { name: 'Remove image' }).click()
  await expect(image(page, 'Missing')).toHaveCount(0)
  expect(await saved(page)).toBe(DOC.replace('![Missing](missing.png)\n\n', ''))
})

test('a pasted image is saved into images/ and linked (DR-IM-03.1, FR-IM-006)', async ({
  page,
}) => {
  await page.locator('.ProseMirror p', { hasText: 'Intro paragraph.' }).click()
  await page.evaluate((base64) => {
    const data = new DataTransfer()
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
    data.items.add(new File([bytes], 'image.png', { type: 'image/png' }))
    document
      .querySelector('.ProseMirror')!
      .dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }))
  }, PNG_BASE64)
  await expect(page.locator('.ProseMirror .milkdown-image-block')).toHaveCount(5)
  const [name] = await listFolder(page, 'docs/images')
  expect(name).toMatch(/^image-\d{8}-\d{6}\.png$/)
  await expect.poll(() => loaded(page, '')).toBe(true)
  expect(await saved(page)).toBe(
    DOC.replace('Intro paragraph.\n', `Intro paragraph.\n\n![](images/${name})\n`),
  )
})

test('a dropped image keeps its name, and a taken name gets -1 (DR-IM-03.1, FR-IM-006)', async ({
  page,
}) => {
  await seedBinary(page, 'docs/images/photo.png', PNG_BASE64)
  const target = page.locator('.ProseMirror p', { hasText: 'Last paragraph.' })
  const box = (await target.boundingBox())!
  await page.evaluate(
    ({ base64, x, y }) => {
      const data = new DataTransfer()
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
      data.items.add(new File([bytes], 'photo.png', { type: 'image/png' }))
      document.querySelector('.ProseMirror')!.dispatchEvent(
        new DragEvent('drop', {
          dataTransfer: data,
          bubbles: true,
          cancelable: true,
          clientX: x,
          clientY: y,
        }),
      )
    },
    { base64: PNG_BASE64, x: box.x + 5, y: box.y + box.height / 2 },
  )
  await expect(page.locator('.ProseMirror .milkdown-image-block')).toHaveCount(5)
  expect(await listFolder(page, 'docs/images')).toEqual(['photo-1.png', 'photo.png'])
  expect(await saved(page)).toBe(DOC + '\n![](images/photo-1.png)\n')
})

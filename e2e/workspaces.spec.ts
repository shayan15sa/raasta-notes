import { test, expect } from '@playwright/test'

// Use real Chromium handles in a disposable origin. Only the native dialog is replaced.
test('offline disk edits, metadata, bookmarks, conflicts and browser isolation', async ({
  page,
  context,
}) => {
  await page.addInitScript(() => {
    window.showDirectoryPicker = async () =>
      (await navigator.storage.getDirectory()).getDirectoryHandle('Vault', { create: true })
    window.showOpenFilePicker = async () => [
      await (await window.showDirectoryPicker()).getFileHandle('Daily.md'),
    ]
  })
  await page.goto('/')
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const title = page.getByLabel('Note title')
  await title.fill('Browser draft')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    const dir = await window.showDirectoryPicker()
    const file = await dir.getFileHandle('Daily.md', { create: true })
    const stream = await file.createWritable()
    await stream.write('Original')
    await stream.close()
  })
  const disk = () =>
    page.evaluate(async () =>
      (await (await (await window.showDirectoryPicker()).getFileHandle('Daily.md')).getFile()).text(),
    )
  await context.setOffline(true)
  await btn('Workspaces').click()
  await btn('Open local folder').click()
  await expect(title).toHaveValue('Daily')
  const editor = page.locator('.ProseMirror').first()
  await editor.click()
  await page.keyboard.press('End')
  await page.keyboard.insertText(' سلام')
  await expect.poll(disk).toContain('سلام')
  await page.getByLabel('Add tag').fill('daily')
  await page.getByLabel('Add tag').press('Enter')
  await expect.poll(disk).toContain('tags: ["daily"]')
  await btn('Workspaces').click()
  await btn('Browser').click()
  await expect(title).toHaveValue('Browser draft')
  await page.reload()
  await btn('Workspaces').click()
  const forget = btn('Forget access Vault')
  await expect(forget).toBeVisible()
  const menu = page.locator('fieldset').filter({ has: forget })
  await expect.poll(() => menu.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0)
  await btn('Vault').click()
  await expect(title).toHaveValue('Daily')
  await btn('Workspaces').click()
  await btn('Open Markdown file').click()
  await expect(btn('Workspaces')).toContainText('Daily.md')
  await editor.click()
  await page.keyboard.press('Control+End')
  await page.keyboard.insertText('local')
  await page.evaluate(async () => {
    const [file] = await window.showOpenFilePicker()
    const stream = await file.createWritable()
    await stream.write('External')
    await stream.close()
  })
  await expect(page.getByRole('alert')).toContainText('changed on disk')
  expect(await disk()).toBe('External')
  page.once('dialog', (d) => d.accept())
  await btn('Reload from disk').click()
  await expect(editor).toContainText('External')
})

test('empty folder, rename, nested move, safe trash and new browser workspace', async ({ page }) => {
  await page.addInitScript(() => {
    window.showDirectoryPicker = async () =>
      (await navigator.storage.getDirectory()).getDirectoryHandle('Vault', { create: true })
  })
  await page.goto('/')
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const title = page.getByLabel('Note title')
  await btn('Workspaces').click()
  await btn('Open local folder').click()
  await expect(btn('Workspaces')).toContainText('Vault')
  await page.locator('main').getByText('New note').click()
  await expect(title).toHaveValue('Untitled')
  page.once('dialog', (d) => d.accept('Daily'))
  await btn('Rename').click()
  await expect(title).toHaveValue('Daily')
  await btn('New folder').click()
  await page.getByLabel('Folder name').fill('Writing')
  await page.getByLabel('Folder name').press('Enter')
  await expect(btn('Writing')).toBeVisible()
  await page.locator('[data-note-id]').filter({ hasText: 'Daily' }).dragTo(btn('Writing'))
  await expect(page.getByLabel('Move to folder')).toContainText('Writing')
  await btn('Delete note').click()
  await btn('Delete').click()
  await expect(title).toHaveCount(0)
  const trashed = await page.evaluate(async () => {
    const dir = await window.showDirectoryPicker()
    const trash = await dir.getDirectoryHandle('.raasta-trash')
    for await (const name of trash.keys()) return name
  })
  expect(trashed).toMatch(/-Daily.md$/)
  await btn('Workspaces').click()
  page.once('dialog', (d) => d.accept('Personal'))
  await btn('New browser workspace').click()
  await expect(btn('Workspaces')).toContainText('Personal')
  await title.fill('Mine')
  await btn('Workspaces').click()
  await btn('Browser').click()
  await expect(title).toHaveValue('')
})

test('cancel and deny access without losing the browser draft, then handle unsupported browsers', async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.showDirectoryPicker = async () => {
      throw new DOMException('Denied', 'NotAllowedError')
    }
  })
  await page.goto('/')
  const title = page.getByLabel('Note title')
  await title.fill('Preserved')
  await page.getByLabel('Workspaces').click()
  await page.getByText('Open local folder').click()
  await expect(page.getByRole('alert')).toContainText('Denied')
  await expect(title).toHaveValue('Preserved')
  await page.evaluate(() => {
    delete (window as any).showDirectoryPicker
  })
  await page.getByLabel('Workspaces').click()
  await page.getByLabel('Workspaces').click()
  await expect(page.getByText(/Direct folder access requires/)).toBeVisible()
  await expect(title).toHaveValue('Preserved')
})

test('workspace switcher expands above the footer without shifting its trigger', async ({ page }) => {
  await page.goto('/')
  const trigger = page.getByRole('button', { name: 'Workspaces' })
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  const initial = await trigger.boundingBox()
  await trigger.focus()
  await page.keyboard.press('Enter')
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  const panel = page.locator('[id="' + (await trigger.getAttribute('aria-controls')) + '"]')
  await expect(panel).toHaveCSS('animation-name', 'collapsible-down')
  await expect(panel).toBeVisible()
  await expect(panel.getByText('Browser', { exact: true })).toHaveCount(0)
  await panel.evaluate(async (el) => {
    await Promise.all(el.getAnimations().map((a) => a.finished))
  })
  const bounds = await panel.boundingBox()
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(initial!.y + 1)
  expect((await trigger.boundingBox())!.y).toBeCloseTo(initial!.y, 0)
  await page.keyboard.press('Space')
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await expect(panel).toBeHidden()
})

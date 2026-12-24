import { expect, test } from '@playwright/test'

test('editor and reader share a text column', async ({ page }) => {
  await page.goto('/')
  await page.locator('aside input[type=file]').setInputFiles({
    name: 'Morning pages.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from('A little **writing** today.'),
  })
  const title = page.getByLabel('Note title')
  await expect(title).toHaveValue('Morning pages')
  const left = (await title.boundingBox())!.x
  for (const selector of ['.rst-toolbar', '.ProseMirror p', '.lucide-folder']) {
    const box = await page
      .locator('main ' + selector)
      .first()
      .boundingBox()
    expect(Math.abs(box!.x - left)).toBeLessThan(3)
  }
  await page.getByRole('button', { name: 'Reading view' }).click()
  const paragraph = page.locator('article p')
  await expect(paragraph).toContainText('writing')
  expect(Math.abs((await paragraph.boundingBox())!.x - left)).toBeLessThan(3)
  await page.setViewportSize({ width: 375, height: 700 })
  await expect(page.getByRole("navigation")).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Morning pages' })).toBeVisible()
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(375)
})

test('writing surface has no focus outline while keyboard controls retain one', async ({ page }) => {
  await page.goto('/')
  const editor = page.locator('.ProseMirror').first()
  await editor.click()
  await expect(editor).toBeFocused()
  await expect(editor).toHaveCSS('outline-style', 'none')

  await page.getByRole('button', { name: 'Toggle notes' }).focus()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Reading view' })).toHaveCSS('outline-style', 'solid')
})

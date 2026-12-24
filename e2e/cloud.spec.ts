import { expect, test, type Page } from '@playwright/test'

const key = process.env.TEST_SYNC_KEY
const url = process.env.TEST_SYNC_URL ?? 'ws://127.0.0.1:1234'

async function connect(page: Page, password: string) {
  await page.goto('/')
  await page.getByLabel('Workspaces', { exact: true }).click()
  await page.getByRole('button', { name: 'Open cloud workspace' }).click()
  await page.getByLabel('Sync server').fill(url)
  await page.getByLabel('Workspace key').fill(password)
  await page.getByRole('button', { name: 'Connect', exact: true }).click()
}

test('syncs two devices, merges offline edits and keeps browser notes private', async ({
  browser,
  page,
}) => {
  test.skip(!key, 'Requires a disposable cloud server with TEST_SYNC_KEY')
  const other = await browser.newPage()
  const title = 'Cloud ' + crypto.randomUUID()
  const body = (p: Page) => p.locator('.ProseMirror').first()
  const status = (p: Page, text: string) => p.getByText(text, { exact: true }).first()
  await connect(page, 'invalid')
  await expect(page.getByRole('alert')).toHaveText('Access denied')
  await page.getByLabel('Workspace key').fill(key!)
  await page.getByRole('button', { name: 'Connect', exact: true }).click()
  await expect(status(page, 'Connected')).toBeVisible()
  await page.getByRole('button', { name: 'New note', exact: true }).first().click()
  await page.getByLabel('Note title').fill(title)
  await body(page).click()
  await page.keyboard.insertText('سلام ')
  await page.keyboard.type('world')
  await expect(body(page)).toContainText('سلام world')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await connect(other, key!)
  await expect(status(other, 'Connected')).toBeVisible()
  await other.getByRole('navigation').getByText(title).click()
  await expect(body(other)).toContainText('سلام world')
  await other.getByLabel('Note title').fill(title + ' updated')
  await expect(page.getByLabel('Note title')).toHaveValue(title + ' updated')
  await other.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await other.context().setOffline(true)
  await expect(status(other, 'Offline')).toBeVisible()
  await body(other).click()
  await other.keyboard.press('Control+End')
  await other.keyboard.insertText(' offline')
  await body(page).click()
  await page.keyboard.press('Control+Home')
  await page.keyboard.insertText('online ')
  await expect(body(page)).not.toContainText('offline')
  // Reload the PWA without a network to verify the IndexedDB copy.
  await connect(other, key!)
  await expect(status(other, 'Offline')).toBeVisible()
  await expect(body(other)).toContainText('سلام world offline')
  await other.context().setOffline(false)
  for (const p of [page, other]) {
    await expect(body(p)).toContainText('online سلام world offline')
  }
  await page.getByLabel('Workspaces', { exact: true }).click()
  await page.getByRole('button', { name: 'Browser', exact: true }).click()
  await expect(page.getByLabel('Note title')).toHaveValue('')
  await other.close()
})

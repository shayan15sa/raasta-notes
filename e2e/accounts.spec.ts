import { expect, test, type Page } from '@playwright/test'

// Use only the disposable server used for the cloud integration suite.
const server = process.env.TEST_SYNC_URL
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function account(page: Page) {
  await button(page, 'Workspaces').click()
  await button(page, 'Cloud account').click()
}
async function authenticate(page: Page, email: string, register: boolean) {
  await page.goto('/')
  await account(page)
  if (register) await button(page, 'Create account').click()
  await page.getByLabel('Sync server').fill(server!)
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill('test password for this run')
  await button(page, register ? 'Register' : 'Log in').click()
  await expect(button(page, 'Create workspace')).toBeEnabled()
}

test('private workspaces, public snapshots, revocation and offline account reopen', async ({
  page,
  browser,
}) => {
  test.skip(!server, 'Requires a disposable TEST_SYNC_URL')
  test.setTimeout(60_000)
  const email = crypto.randomUUID() + '@example.test'
  const peer = await browser.newPage()
  const reader = await browser.newPage()
  await authenticate(page, email, true)
  for (const name of ['Personal', 'Team']) {
    await page.getByLabel('Workspace name').fill(name)
    await button(page, 'Create workspace').click()
    await expect(button(page, name)).toBeEnabled()
  }
  await button(page, 'Personal').click()
  await button(page, 'New note').first().click()
  await page.getByLabel('Note title').fill('Private note')
  await account(page)
  await button(page, 'Team').click()
  await expect(page.getByRole('navigation')).not.toContainText('Private note')
  await button(page, 'New note').first().click()
  await page.getByLabel('Note title').fill('Public sample')
  await page.locator('.ProseMirror').first().click()
  await page.keyboard.insertText('سلام Raasta')
  await authenticate(peer, email, false)
  await button(peer, 'Team').click()
  await expect(peer.locator('.ProseMirror').first()).toContainText('سلام Raasta')
  await peer.getByLabel('Note title').fill('Edited on another device')
  await expect(page.getByLabel('Note title')).toHaveValue('Edited on another device')

  await page.getByTestId('share-trigger').click()
  await page.getByTestId('share-publish').click()
  const link = page.getByTestId('share-link')
  await expect(link).toBeVisible()
  const url = await link.inputValue()
  await reader.goto(url)
  await expect(reader.getByText('Edited on another device')).toBeVisible()
  await expect(reader.locator('body')).toContainText('سلام Raasta')
  await expect(reader.locator('body')).not.toContainText('Private note')
  await expect(reader.getByLabel('Note title')).toHaveCount(0)
  await peer.getByLabel('Note title').fill('New version')
  await expect(page.getByTestId('share-dialog')).toContainText('New version')
  await reader.reload()
  await expect(reader.getByText('Edited on another device')).toBeVisible()
  await page.getByTestId('share-publish').click()
  await expect(page.getByTestId('share-row')).toContainText('New version')
  await expect(link).toHaveValue(url)
  await reader.reload()
  await expect(reader.getByText('New version')).toBeVisible()
  await page.getByTestId('share-revoke').click()
  await expect(link).toHaveCount(0)
  const revoked = reader.waitForResponse((response) => response.url().includes('/api/shared/'))
  await reader.reload()
  expect((await revoked).status()).toBe(404)
  await expect(reader.locator('body')).not.toContainText('سلام Raasta')
  await page.keyboard.press('Escape')

  await peer.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await peer.context().setOffline(true)
  await peer.reload()
  await account(peer)
  await button(peer, 'Team').click()
  await expect(peer.getByLabel('Note title')).toHaveValue('New version')
  await peer.getByLabel('Note title').fill('Edited offline')
  await peer.context().setOffline(false)
  await expect(page.getByLabel('Note title')).toHaveValue('Edited offline')
  // A published copy must still be manageable when the workspace is empty.
  await page.getByTestId('share-trigger').click()
  await page.getByTestId('share-publish').click()
  await expect(link).toBeVisible()
  const replacement = await link.inputValue()
  expect(replacement).not.toBe(url)
  await page.keyboard.press('Escape')
  await button(page, 'Delete note').click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByLabel('Note title')).toHaveCount(0)
  await page.getByTestId('share-trigger').click()
  await expect(link).toHaveValue(replacement)
  await page.getByTestId('share-revoke').click()
  await expect(link).toHaveCount(0)
  await page.keyboard.press('Escape')
  await account(page)
  await button(page, 'Log out').click()
  await expect(page.getByLabel('Note title')).toHaveValue('')
  await account(page)
  await expect(button(page, 'Log in')).toBeVisible()
  await peer.close()
  await reader.close()
})

test('shared notes follow the main editor in a read-only view and respect revocation', async ({
  page,
  browser,
}) => {
  test.skip(!server, 'Requires a disposable TEST_SYNC_URL')
  test.setTimeout(60_000)
  const guest = await browser.newPage()
  const errors: string[] = []
  for (const p of [page, guest]) {
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error' && !m.text().includes('Failed to load resource'))
        errors.push(m.text())
    })
  }
  const guestName = 'writer-' + crypto.randomUUID().slice(0, 8)
  const email = guestName + '@example.test'
  await authenticate(guest, email, true)
  await authenticate(page, crypto.randomUUID() + '@example.test', true)
  await page.getByLabel('Workspace name').fill('Writing')
  await button(page, 'Create workspace').click()
  await button(page, 'Writing').click()
  await button(page, 'New note').first().click()
  await page.getByLabel('Note title').fill('Private')
  await button(page, 'New note').first().click()
  await page.getByLabel('Note title').fill('Shared draft')
  await page.locator('.ProseMirror').first().click()
  await page.keyboard.insertText('سلام')
  await expect(page.getByText('Connected', { exact: true })).toBeVisible()
  await page.getByTestId('share-trigger').click()
  await page.getByLabel('Collaborator email').fill(email)

  await expect(button(page, 'Open live editor')).toHaveCount(0)
  await expect(page.getByLabel('Access level')).toHaveCount(0)
  const invitation = page.waitForRequest(
    (req) => req.method() === 'PUT' && req.url().endsWith('/collaborators'),
  )
  await button(page, 'Invite').click()
  const request = await invitation
  expect(request.postDataJSON()).toEqual({ email, role: 'viewer' })
  await expect(button(page, 'Remove access ' + email)).toBeVisible()
  await button(guest, 'Refresh invitations').click()
  const invite = guest.getByTestId('shared-with-me-note')
  await expect(invite).toHaveCount(1)
  await expect(invite).toContainText('Shared draft')
  await expect(invite).toContainText('Read only')
  await invite.click()
  const reader = guest.getByTestId('shared-reader')
  const body = reader.getByTestId('shared-markdown')
  await expect(body).toContainText('سلام')
  await expect(reader.locator('[contenteditable=true], textarea, .cm-editor')).toHaveCount(0)
  await guest.context().setOffline(true)
  await expect(reader.getByRole('status')).toContainText('Offline')
  await page.keyboard.press('Escape')
  await page.locator('.ProseMirror').first().click()
  await page.keyboard.press('Control+End')
  await page.keyboard.insertText('!')
  await guest.context().setOffline(false)
  await expect(body).toContainText('سلام!')
  await page.keyboard.insertText('!')
  await expect(body).toContainText('سلام!!')

  // Simulate an existing grant created by a client with the old editor.
  const grant = await page.request.put(request.url(), {
    headers: { authorization: (await request.headerValue('authorization'))! },
    data: { email, role: 'editor' },
  })
  expect(grant.ok()).toBeTruthy()
  await expect(reader.getByRole('alert')).toContainText('Access changed')
  await expect(body).toHaveCount(0)
  await guest.keyboard.press('Escape')
  await page.getByTestId('share-trigger').click()
  await button(page, 'Change editor to viewer').click()
  await expect(page.getByText('Viewer', { exact: true })).toBeVisible()
  await invite.click()
  await expect(body).toContainText('سلام!!')
  await button(page, 'Remove access ' + email).click()
  await expect(reader.getByRole('alert')).toContainText('Access changed')
  await expect(body).toHaveCount(0)
  await guest.keyboard.press('Escape')
  await expect(invite).toHaveCount(0)
  expect(errors).toEqual([])
  await guest.close()
})

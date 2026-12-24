import { expect, test, type Page } from '@playwright/test'

async function createFolder(page: Page, name: string) {
  await page.getByRole('button', { name: 'Create', exact: true }).click()
  await page.getByRole('menuitem', { name: 'New folder' }).click()
  await page.getByLabel('Folder name').fill(name)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('button', { name, exact: true })).toBeVisible()
}

test('move a saved note between folders and root while offline', async ({ page, context }) => {
  await page.goto('/')
  const title = page.getByLabel('Note title')
  await title.fill('Travel')
  await page.locator('.ProseMirror').first().click()
  await page.keyboard.insertText('Keep this text')
  await expect(page.getByText('Saved locally')).toBeVisible()
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await context.setOffline(true)
  await createFolder(page, 'Work')
  await createFolder(page, 'Personal')
  const note = page.locator('[data-note-id]').filter({ hasText: 'Travel' })
  const folder = page.getByLabel('Move to folder')
  for (const name of ['Work', 'Personal']) {
    await note.dragTo(page.getByRole('button', { name, exact: true }))
    await expect(folder).toContainText(name)
  }
  await page.reload()
  await expect(folder).toContainText('Personal')
  await expect(title).toHaveValue('Travel')
  await expect(page.locator('.ProseMirror').first()).toContainText('Keep this text')
  await note.dragTo(page.locator('[data-tree-root]').first())
  await expect(folder).toContainText('Unfiled')
})

test('quick switcher flushes pending edits', async ({ page }) => {
  await page.goto('/')
  const title = page.getByLabel('Note title')
  await title.fill('Inbox')
  await page.getByRole('button', { name: 'New note', exact: true }).click()
  await expect(title).toHaveValue('')
  await title.fill('Second draft')
  await page.keyboard.press('Control+k')
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('combobox').fill('Inbox')
  await page.keyboard.press('Enter')
  await expect(title).toHaveValue('Inbox')
  await page.getByRole('navigation').getByText('Second draft').click()
  await expect(title).toHaveValue('Second draft')
})

test('folder drag prevents cycles and keyboard menu can move back to root', async ({ page }) => {
  await page.goto('/')
  await createFolder(page, 'Parent')
  await createFolder(page, 'Child')
  const parent = page.getByRole('button', { name: 'Parent', exact: true })
  const child = page.getByRole('button', { name: 'Child', exact: true })
  await child.dragTo(parent)
  await parent.click()
  await expect(child).toBeHidden()
  await parent.click()
  await parent.dragTo(child)
  await expect(parent).toBeVisible()
  const more = page.getByRole('button', { name: 'More actions for Child' })
  await more.focus()
  await page.keyboard.press('Enter')
  await page.getByRole('menuitem', { name: 'Move to…' }).focus()
  await page.keyboard.press('ArrowRight')
  await page.getByRole('menuitem', { name: 'Root' }).press('Enter')
  await parent.click()
  await expect(child).toBeVisible()
})

import { expect, test } from 'vitest'
import * as Y from 'yjs'
import { cloudId, workspace } from './cloud'

test('converges after independent edits and rejects stale editor snapshots', async () => {
  const a = new Y.Doc()
  const b = new Y.Doc()
  const left = workspace(a)
  const right = workspace(b)
  const base = await left.create('Title', 'hello 👋')
  Y.applyUpdate(b, Y.encodeStateAsUpdate(a))
  expect(left.save.edit(base, 'content', 'سلام hello 👋')).toBe(true)
  expect(right.save.edit(base, 'content', 'hello 👏')).toBe(true)
  await right.tag(base.id, 'Offline', true)
  Y.applyUpdate(a, Y.encodeStateAsUpdate(b))
  Y.applyUpdate(b, Y.encodeStateAsUpdate(a))
  expect(await left.get(base.id)).toEqual(await right.get(base.id))
  expect(await left.get(base.id)).toMatchObject({ content: 'سلام hello 👏', tags: ['offline'] })
  expect(left.save.edit(base, 'content', 'stale')).toBe(false)
  await expect(left.remove(base)).rejects.toThrow()
})

test('folders and notes move, promote and delete across replicas', async () => {
  const a = new Y.Doc()
  const b = new Y.Doc()
  const left = workspace(a)
  const right = workspace(b)
  const parent = await left.saveFolder('Parent')
  const child = await left.saveFolder('Child', undefined, parent)
  await expect(left.saveFolder('Parent', parent, child)).rejects.toThrow()
  const note = await left.create('Test')
  await left.move(note.id, parent)
  Y.applyUpdate(b, Y.encodeStateAsUpdate(a))
  await right.removeFolder(parent)
  Y.applyUpdate(a, Y.encodeStateAsUpdate(b))
  expect((await left.get(note.id))?.folderId).toBe('')
  expect((await left.refresh()).folders).toEqual([{ name: 'Child', id: child, parentId: '' }])
  await right.remove(note)
  Y.applyUpdate(a, Y.encodeStateAsUpdate(b))
  expect(await left.get(note.id)).toBeUndefined()
})

test('account caches survive token rotation and stay scoped to the user, workspace and server', async () => {
  const account = { url: 'wss://one.example', key: 'token1', userId: 'owner', workspaceId: 'one' }
  const id = await cloudId(account)
  expect(await cloudId({ ...account, key: 'token2' })).toBe(id)
  for (const change of [
    { url: 'wss://two.example' },
    { userId: 'another' },
    { workspaceId: 'two' },
  ])
    expect(await cloudId({ ...account, ...change })).not.toBe(id)
  expect(await cloudId({ url: account.url, key: account.key })).not.toBe(id)
})

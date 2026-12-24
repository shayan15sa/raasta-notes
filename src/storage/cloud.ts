import { HocuspocusProvider } from '@hocuspocus/provider'
import { simpleDiffString } from 'lib0/diff'
import { IndexeddbPersistence } from 'y-indexeddb'
import * as Y from 'yjs'
import type { Note } from '../db'
import { ancestors, cleanName, type Folder } from '../organization'
import type { Snapshot, Store } from './store'

export interface CloudConnection {
  url: string
  key: string
  workspaceId?: string
  userId?: string
}

// Separate caches even for two different keys on the same host. Never put
// the key in the URL, bookmark registry or IndexedDB database name.
export async function cloudId({ url, key, userId, workspaceId }: CloudConnection) {
  // A renewed session must reopen the same offline edits. Preserve the v1
  // cache identity exactly for shared-key workspaces.
  const identity = workspaceId ? [new URL(url).origin, userId, workspaceId] : [url, key]
  const bytes = new TextEncoder().encode(JSON.stringify(identity))
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return 'cloud-' + Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('')
}

export async function connectCloud(
  id: string,
  { url, key, workspaceId }: CloudConnection,
): Promise<Store> {
  const doc = new Y.Doc()
  const cache = new IndexeddbPersistence(id, doc)
  await cache.whenSynced
  const known = await cache.get('connected')
  let sync: Snapshot['sync'] = 'Connecting…'
  const store = workspace(doc)
  let notify = () => {}
  function status(next: Snapshot['sync']) {
    if (sync === next || sync === 'Access denied') return
    sync = next
    notify()
  }
  const ready = Promise.withResolvers<void>()
  const provider = new HocuspocusProvider({
    url,
    name: workspaceId ? 'workspace:' + workspaceId : 'workspace',
    document: doc,
    token: key,
    onSynced({ state }) {
      if (!state) return
      status(provider.hasUnsyncedChanges ? 'Syncing…' : 'Connected')
      ready.resolve()
    },
    onUnsyncedChanges({ number }) {
      if (provider.synced) status(number ? 'Syncing…' : 'Connected')
    },
    onClose({ event }) {
      if (workspaceId && event.reason === 'Session expired') {
        status('Access denied')
        provider.disconnect()
      } else status('Offline')
    },
    onAuthenticationFailed() {
      status('Access denied')
      provider.disconnect()
      ready.reject(new Error('Access denied'))
    },
  })
  function offline() {
    provider.disconnect()
    status('Offline')
  }
  function online() {
    if (sync !== 'Access denied') void provider.connect()
  }
  window.addEventListener('offline', offline)
  window.addEventListener('online', online)
  if (!navigator.onLine) offline()
  function close() {
    window.removeEventListener('offline', offline)
    window.removeEventListener('online', online)
    provider.destroy()
    doc.destroy()
  }

  // First use requires authentication. A previously opened workspace can
  // be reopened from its cache even when the network is down.
  if (known) ready.resolve()
  const timer = setTimeout(() => ready.reject(new Error('Cannot reach sync server.')), 8000)
  try {
    await ready.promise
    if (!known) await cache.set('connected', 1)
  } catch (error) {
    close()
    throw error
  } finally {
    clearTimeout(timer)
  }
  return {
    ...store,
    async refresh() {
      return { ...(await store.refresh()), sync }
    },
    subscribe(listener) {
      const stop = store.subscribe((snapshot) => {
        notify = () => listener({ ...snapshot, sync })
        notify()
      })
      return () => {
        notify = () => {}
        stop()
        close()
      }
    },
  }
}

// A single small workspace is the unit of access and replication in v1.
export function workspace(doc: Y.Doc) {
  const notes = doc.getMap<Y.Map<unknown>>('notes')
  const folders = doc.getMap<Folder>('folders')

  function listFolders() {
    const list = [...folders.values()]
    // Concurrent moves can create cycles or reference a deleted parent.
    return list.map((f) =>
      f.parentId &&
      (!folders.has(f.parentId) || ancestors(list, f.parentId).some((p) => p.id === f.id))
        ? { ...f, parentId: '' }
        : f,
    )
  }
  function checkFolder(id: string) {
    if (id && !folders.has(id)) throw new Error('Folder no longer exists.')
  }
  function requireNote(id: string) {
    const note = notes.get(id)
    if (!note) throw new Error('Note was deleted.')
    return note
  }
  function read(id: string): Note {
    const note = requireNote(id)
    const folderId = note.get('folderId') as string
    return {
      id,
      revision: note.get('revision') as number,
      createdAt: note.get('createdAt') as number,
      updatedAt: note.get('updatedAt') as number,
      title: String(note.get('title')),
      content: String(note.get('content')),
      tags: [...(note.get('tags') as Y.Map<boolean>).keys()].sort(),
      folderId: folders.has(folderId) ? folderId : '',
    }
  }
  function snapshot() {
    return {
      notes: [...notes.keys()]
        .map(read)
        .sort((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id)),
      folders: listFolders(),
    }
  }

  return {
    name: 'Cloud',
    kind: 'cloud',
    async refresh() {
      return snapshot()
    },
    subscribe(listener) {
      const emit = () => listener(snapshot())
      doc.on('update', emit)
      emit()
      return () => doc.off('update', emit)
    },
    async get(id: string) {
      return notes.has(id) ? read(id) : undefined
    },
    async create(title = '', content = '', folderId = '', tags: string[] = []) {
      checkFolder(folderId)
      const id = crypto.randomUUID()
      const now = Date.now()
      const note = new Y.Map<unknown>()
      note.set('title', new Y.Text(title))
      note.set('content', new Y.Text(content))
      note.set('folderId', folderId)
      note.set('tags', new Y.Map(tags.map((tag) => [tag, true])))
      note.set('createdAt', now)
      note.set('updatedAt', now)
      note.set('revision', 0)
      notes.set(id, note)
      return read(id)
    },
    save: {
      edit(base, field, value) {
        const note = notes.get(base.id)
        if (!note) return false
        const text = note.get(field) as Y.Text
        if (text.toString() === value) return true
        // Never diff a stale editor against a newer remote document.
        if (text.toString() !== base[field]) return false
        const { index, remove, insert } = simpleDiffString(base[field], value)
        doc.transact(() => {
          if (remove) text.delete(index, remove)
          if (insert) text.insert(index, insert)
          note.set('updatedAt', Date.now())
          note.set('revision', base.revision + 1)
        })
        return true
      },
    },
    async remove(target, active?) {
      const current = read(target.id)
      const base = active ?? target
      if (current.title !== base.title || current.content !== base.content)
        throw new Error('This note changed in another tab. Reload before deleting.')
      notes.delete(target.id)
    },
    async move(id, folderId) {
      checkFolder(folderId)
      requireNote(id).set('folderId', folderId)
    },
    async tag(id, raw, add) {
      const tag = cleanName(raw, true)
      const tags = requireNote(id).get('tags') as Y.Map<boolean>
      if (add) tags.set(tag, true)
      else tags.delete(tag)
    },
    async saveFolder(raw, id?, parentId = '') {
      checkFolder(parentId)
      if (id) checkFolder(id)
      const name = cleanName(raw)
      const list = listFolders()
      if (id && ancestors(list, parentId).some((f) => f.id === id))
        throw new Error('A folder cannot contain itself.')
      if (
        list.some(
          (f) =>
            f.id !== id && f.parentId === parentId && f.name.toLowerCase() === name.toLowerCase(),
        )
      )
        throw new Error('That folder already exists.')
      const next = id ?? crypto.randomUUID()
      folders.set(next, { ...folders.get(next), id: next, name, parentId })
      return next
    },
    async setFolderIcon(id, icon) {
      checkFolder(id)
      folders.set(id, { ...folders.get(id)!, icon })
    },
    async removeFolder(id) {
      checkFolder(id)
      const parentId = folders.get(id)?.parentId ?? ''
      doc.transact(() => {
        for (const child of listFolders()) {
          if (child.parentId === id) folders.set(child.id, { ...child, parentId })
        }
        for (const note of notes.values()) {
          if (note.get('folderId') === id) note.set('folderId', parentId)
        }
        folders.delete(id)
      })
    },
  } satisfies Store
}

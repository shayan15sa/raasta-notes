import { ancestors, cleanName, type Folder, type OrganizationStore } from './organization'
import Dexie, { type EntityTable } from 'dexie'

export interface Note {
  id: string
  title: string
  content: string
  updatedAt: number
  createdAt: number
  revision: number
  folderId?: string
  tags?: string[]
}

export const db = new Dexie('raasta-notes') as Dexie & {
  notes: EntityTable<Note, 'id'>
  folders: EntityTable<Folder, 'id'>
}
db.version(1).stores({ notes: 'id, updatedAt' })
db.version(2).stores({ folders: 'id', notes: 'id, updatedAt, folderId, *tags' })

export async function createNote(title = '', content = '', folderId = '', tags: string[] = []) {
  const now = Date.now()
  const note: Note = {
    id: crypto.randomUUID(),
    title,
    content,
    folderId,
    tags,
    createdAt: now,
    updatedAt: now,
    revision: 0,
  }
  if (!folderId) await db.notes.add(note)
  else
    await db.transaction('rw', db.notes, db.folders, async () => {
      await checkFolder(folderId)
      await db.notes.add(note)
    })
  return note
}

async function checkFolder(id: string) {
  if (id && !(await db.folders.get(id))) throw new Error('Folder no longer exists.')
}

// Organization changes update separate fields from the editor's revisioned draft.
export const organization: OrganizationStore = {
  async saveFolder(raw, id, parentId = '') {
    const name = cleanName(raw)
    return db.transaction('rw', db.folders, async () => {
      if (id) await checkFolder(id)
      const folders = await db.folders.toArray()
      await checkFolder(parentId)
      if (id && ancestors(folders, parentId).some((f) => f.id === id))
        throw new Error('A folder cannot contain itself.')
      if (
        folders.some(
          (f) =>
            (f.parentId ?? '') === parentId &&
            f.id !== id &&
            f.name.toLowerCase() === name.toLowerCase(),
        )
      )
        throw new Error('That folder already exists.')
      return db.folders.put({ id: id ?? crypto.randomUUID(), name, parentId })
    })
  },
  async removeFolder(id) {
    await db.transaction('rw', db.notes, db.folders, async () => {
      await checkFolder(id)
      const folders = await db.folders.toArray()
      const parentId = folders.find((f) => f.id === id)?.parentId ?? ''
      const names = new Set(
        folders
          .filter((f) => f.id !== id && (f.parentId ?? '') === parentId)
          .map((f) => f.name.toLowerCase()),
      )
      for (const child of folders.filter((f) => f.parentId === id)) {
        let name = child.name
        for (let i = 2; names.has(name.toLowerCase()); i++) name = child.name + ' (' + i + ')'
        names.add(name.toLowerCase())
        await db.folders.update(child.id, { parentId, name })
      }
      await db.notes.where('folderId').equals(id).modify({ folderId: parentId })
      await db.folders.delete(id)
    })
  },
  async move(id, folderId) {
    await db.transaction('rw', db.notes, db.folders, async () => {
      await checkFolder(folderId)
      if (!(await db.notes.update(id, { folderId }))) throw new Error('Note was deleted.')
    })
  },
  async tag(id, raw, add) {
    const name = cleanName(raw, true)
    await db.transaction('rw', db.notes, async () => {
      const note = await db.notes.get(id)
      if (!note) throw new Error('Note was deleted.')
      const tags = new Set(note.tags)
      if (add) tags.add(name)
      else tags.delete(name)
      await db.notes.update(id, { tags: [...tags].sort() })
    })
  },
}

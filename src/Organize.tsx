import { useT } from './i18n'
import { folderPath } from './organization'
import { useState } from 'react'
import { Folder, X, Tag } from 'lucide-react'
import type { Note } from './db'
import type { Folder as Group, OrganizationStore } from './organization'
import s from './Organize.module.css'

export interface Props {
  folders: Group[]
  tags: string[]
  store: OrganizationStore
  run: (action: () => Promise<void>) => void
}

export function Metadata({ note, folders, tags, store, run }: Props & { note: Note }) {
  const t = useT()
  const [tag, setTag] = useState('')
  return (
    <div className={s.meta}>
      <Folder />
      <select
        aria-label={t('Move to folder')}
        value={note.folderId ?? ''}
        onChange={(e) => {
          const id = e.target.value
          run(() => store.move(note.id, id))
        }}
      >
        <option value="">{t('Unfiled')}</option>
        {folders.map((f) => (
          <option value={f.id} key={f.id}>
            {folderPath(folders, f.id)}
          </option>
        ))}
      </select>
      {note.tags?.map((value) => (
        <button
          key={value}
          aria-label={t('Remove tag') + ' ' + value}
          onClick={() => run(() => store.tag(note.id, value, false))}
        >
          #{value}
          <X />
        </button>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (tag.trim())
            run(async () => {
              await store.tag(note.id, tag, true)
              setTag('')
            })
        }}
      >
        <Tag />
        <input
          list="known-tags"
          aria-label={t('Add tag')}
          placeholder={t('Add tag')}
          value={tag}
          onChange={(e) => setTag(e.target.value)}
        />
        {tag && <button>{t('Add')}</button>}
        <datalist id="known-tags">
          {tags.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
      </form>
    </div>
  )
}

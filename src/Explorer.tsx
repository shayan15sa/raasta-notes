import { useState } from 'react'
import {
  ChevronRight,
  FileText,
  FolderPlus,
  Pencil,
  Trash2,
  X,
  ChevronsDownUp,
  ChevronsUpDown,
  FilePlus2,
  FolderOpen,
  Folder,
} from 'lucide-react'
import { ancestors, folderPath, matches, type Folder as Group, type Scope } from './organization'
import type { Props } from './Organize'
import type { Note } from './db'
import { useT } from './i18n'
import s from './Sidebar.module.css'

interface TreeProps extends Props {
  notes: Note[]
  active: string
  scope: Scope
  filter: (s: Scope) => void
  openNote: (note: Note) => void
  newNote: (id: string) => void
}

export function Explorer({
  folders,
  tags,
  notes,
  active,
  scope,
  filter,
  store,
  run,
  openNote,
  newNote,
}: TreeProps) {
  const t = useT()
  const [editing, edit] = useState<Group>()
  const closed = new Set(scope.closed)
  const searching = !!(scope.query.trim() || scope.tag)
  const visible = notes.filter((n) => matches(n, { ...scope, folder: undefined }))
  const paths = new Set(visible.flatMap((n) => ancestors(folders, n.folderId).map((f) => f.id)))
  const title = (n: Note) => n.title.trim() || t('Untitled')
  function branch(parent = '') {
    return (
      <>
        {folders
          .filter((f) => (f.parentId ?? '') === parent && (!searching || paths.has(f.id)))
          .map((f) => {
            const expanded = searching || !closed.has(f.id)
            return (
              <div key={f.id}>
                <div className={s.row} data-selected={scope.folder === f.id}>
                  <button
                    aria-expanded={expanded}
                    onClick={() => {
                      if (expanded) closed.add(f.id)
                      else closed.delete(f.id)
                      filter({ ...scope, query: '', tag: undefined, folder: f.id, closed: [...closed] })
                    }}
                  >
                    <ChevronRight className={s.chevron} />
                    {expanded ? <FolderOpen /> : <Folder />}
                    <span dir="auto">{f.name}</span>
                  </button>
                  <div className={s.actions}>
                    <button
                      aria-label={t('New note in') + ' ' + f.name}
                      title={t('New note')}
                      onClick={() => newNote(f.id)}
                    >
                      <FilePlus2 />
                    </button>
                    <button
                      aria-label={t('New subfolder') + ' ' + f.name}
                      title={t('New subfolder')}
                      onClick={() => edit({ id: '', name: '', parentId: f.id })}
                    >
                      <FolderPlus />
                    </button>
                    <button
                      aria-label={t('Rename') + ' ' + f.name}
                      title={t('Rename') + ' / ' + t('Move folder')}
                      onClick={() => edit(f)}
                    >
                      <Pencil />
                    </button>
                    <button
                      aria-label={t('Delete folder') + ' ' + f.name}
                      title={t('Delete folder')}
                      onClick={() => {
                        if (
                          confirm(
                            t('Delete this folder? Its notes and subfolders will move up one level.'),
                          )
                        )
                          run(async () => {
                            await store.removeFolder(f.id)
                            if (scope.folder === f.id) filter({ ...scope, folder: parent })
                            edit(undefined)
                          })
                      }}
                    >
                      <Trash2 />
                    </button>
                  </div>
                </div>
                {expanded && <div className={s.children}>{branch(f.id)}</div>}
              </div>
            )
          })}
        {visible
          .filter((n) => (n.folderId ?? '') === parent)
          .sort((a, b) => title(a).localeCompare(title(b)))
          .map((n) => (
            <button
              key={n.id}
              className={s.file}
              aria-current={active === n.id}
              onClick={() => openNote(n)}
            >
              <FileText />
              <span dir="auto">{title(n)}</span>
            </button>
          ))}
      </>
    )
  }
  return (
    <>
      <div className={s.tools}>
        <button onClick={() => filter({ query: '' })}>{t('Files')}</button>
        <button
          title={t('New folder')}
          aria-label={t('New folder')}
          onClick={() => edit({ id: '', name: '', parentId: '' })}
        >
          <FolderPlus />
        </button>
        <button
          aria-label={t(closed.size ? 'Expand all' : 'Collapse all')}
          title={t(closed.size ? 'Expand all' : 'Collapse all')}
          onClick={() => filter({ query: '', closed: closed.size ? [] : folders.map((f) => f.id) })}
        >
          {closed.size ? <ChevronsUpDown /> : <ChevronsDownUp />}
        </button>
      </div>
      {editing && (
        <form
          className={s.form}
          onSubmit={(e) => {
            e.preventDefault()
            run(async () => {
              const folder = await store.saveFolder(
                editing.name,
                editing.id || undefined,
                editing.parentId,
              )
              filter({ query: '', folder })
              edit(undefined)
            })
          }}
        >
          <input
            autoFocus
            required
            placeholder={t('Folder name')}
            aria-label={t('Folder name')}
            value={editing.name}
            onChange={(e) => edit({ ...editing, name: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Escape') edit(undefined)
            }}
          />
          <select
            aria-label={t('Parent folder')}
            value={editing.parentId ?? ''}
            onChange={(e) => edit({ ...editing, parentId: e.target.value })}
          >
            <option value="">{t('Root')}</option>
            {folders
              .filter((f) => !ancestors(folders, f.id).some((a) => a.id === editing.id))
              .map((f) => (
                <option key={f.id} value={f.id}>
                  {folderPath(folders, f.id)}
                </option>
              ))}
          </select>
          <button>{t('Save')}</button>
          <button type="button" aria-label={t('Cancel folder')} onClick={() => edit(undefined)}>
            <X />
          </button>
        </form>
      )}
      <nav className={s.tree} aria-label={t('Files')}>
        {branch()}
        {!visible.length && searching && <p>{t('No matching notes')}</p>}
      </nav>
      {tags.length > 0 && (
        <div className={s.tags}>
          <strong>{t('Tags')}</strong>
          {tags.map((tag) => (
            <button
              key={tag}
              aria-pressed={scope.tag === tag}
              onClick={() => filter({ ...scope, tag: scope.tag === tag ? undefined : tag })}
            >
              #{tag}
            </button>
          ))}
        </div>
      )}
    </>
  )
}

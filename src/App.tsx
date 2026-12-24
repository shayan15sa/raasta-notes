import { LanguageContext, useT } from './i18n'
import { Preferences } from './Settings'
import { Explorer } from './Explorer'
import { useContext, useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { RaastaEditor } from '@raasta/react'
import { Metadata } from './Organize'
import { emptyScope, folderPath, type Scope } from './organization'
import { Reading } from './Reading'
import side from './Sidebar.module.css'
import {
  BookOpen,
  Pencil,
  Check,
  Download,
  FileUp,
  PanelLeft,
  Plus,
  Settings,
  Search,
  Trash2,
} from 'lucide-react'
import { createNote, organization, db, type Note } from './db'
import { useDraft } from './useDraft'
import { downloadMarkdown, readMarkdown } from './markdown'
import styles from './App.module.css'

const narrow = () => window.matchMedia('(max-width: 720px)').matches

export function App() {
  const t = useT()
  const {
    needRefresh: [update],
    updateServiceWorker,
  } = useRegisterSW()
  const [scope, filter] = useState(emptyScope)
  const [reading, read] = useState(false)
  const [open, toggle] = useState(() => !narrow())
  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 720px)')
    const resize = () => toggle(!mobile.matches)
    mobile.addEventListener('change', resize)
    return () => mobile.removeEventListener('change', resize)
  }, [])
  const [note, select] = useState<Note>()
  const [error, setError] = useState(false)
  useEffect(() => {
    db.notes
      .orderBy('updatedAt')
      .last()
      .then((last) => last ?? createNote())
      .then(select)
      .catch(() => setError(true))
  }, [])
  if (!note)
    return (
      <p role="status">
        {error
          ? t('Cannot open local storage. Check your browser storage permissions and reload.')
          : t('Opening notes…')}
      </p>
    )
  return (
    <Workspace
      key={note.id}
      {...{ scope, filter, reading, read, open, toggle }}
      note={note}
      select={select}
      update={update ? () => updateServiceWorker(true) : undefined}
    />
  )
}

function Workspace({
  note,
  select,
  update,
  scope,
  filter,
  reading,
  read,
  open,
  toggle,
}: {
  scope: Scope
  filter: (s: Scope) => void
  reading: boolean
  read: (v: boolean) => void
  open: boolean
  toggle: (v: boolean) => void
  note: Note
  select: (note: Note) => void
  update?: () => Promise<void>
}) {
  const t = useT()
  const lang = useContext(LanguageContext)
  const { dark, dir, openSettings } = useContext(Preferences)
  const draft = useDraft(note)
  const notes = useLiveQuery(() => db.notes.orderBy('updatedAt').reverse().toArray()) ?? []
  const folders = useLiveQuery(() =>
    db.folders.toArray().then((rows) => rows.sort((a, b) => a.name.localeCompare(b.name))),
  )
  const tags = [...new Set(notes.flatMap((n) => n.tags ?? []))].sort()
  if (scope.tag && !tags.includes(scope.tag)) tags.push(scope.tag)
  const current = notes.find((n) => n.id === note.id) ?? note
  const query = scope.query
  const controls = {
    folders: folders ?? [],
    tags,
    store: organization,
    run: async (action: () => Promise<void>) => {
      setError('')
      try {
        await action()
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not organize notes.')
      }
    },
  }
  // Only clear a filter after seeing its folder disappear. A newly created
  // folder may still be missing from the live query for one render.
  const previousFolders = useRef(folders)
  useEffect(() => {
    if (
      folders &&
      scope.folder &&
      previousFolders.current?.some((f) => f.id === scope.folder) &&
      !folders.some((f) => f.id === scope.folder)
    )
      filter({ ...scope, folder: '' })
    previousFolders.current = folders
  }, [folders, scope, filter])
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (document.querySelector('dialog[open]')) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'e') {
        e.preventDefault()
        read(!reading)
      }
      if (e.key === 'Escape' && narrow()) toggle(false)
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [reading, read, toggle])
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const busy = useRef(false)

  async function add(title = '', content = '', folder = scope.folder) {
    const created = await createNote(title, content, folder, scope.tag ? [scope.tag] : [])
    filter({ ...scope, folder, closed: [], query: '' })
    read(false)
    return created
  }

  async function change(action: () => Promise<Note | undefined>) {
    if (busy.current) return
    busy.current = true
    setError('')
    try {
      if (!(await draft.flush())) return
      const next = await action()
      if (next) {
        select(next)
        if (narrow()) toggle(false)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not complete the action.')
    } finally {
      busy.current = false
    }
  }

  function remove() {
    if (!confirm(t('Permanently delete this note from this device?'))) return
    void change(() =>
      db.transaction('rw', db.notes, async () => {
        const current = await db.notes.get(note.id)
        if (current && (current.title !== draft.title || current.content !== draft.getContent())) {
          throw new Error('This note changed in another tab. Reload before deleting.')
        }
        await db.notes.delete(note.id)
        return (await db.notes.orderBy('updatedAt').last()) ?? createNote()
      }),
    )
  }

  return (
    <div className={styles.shell}>
      {open && (
        <>
          <button className={side.scrim} aria-label={t('Close notes')} onClick={() => toggle(false)} />
          <aside className={side.sidebar}>
            <div className={side.brand}>
              <img width="32" src="/mark.svg" alt="" />
              {t('Raasta Notes')}
              <button title={t('Settings')} aria-label={t('Settings')} onClick={openSettings}>
                <Settings />
              </button>
            </div>
            <button className={side.primary} onClick={() => change(() => add())}>
              <Plus />
              {t('New note')}
            </button>
            <label className={side.search}>
              <Search />
              <input
                type="search"
                placeholder={t('Search notes')}
                value={query}
                onChange={(e) => filter({ ...scope, query: e.target.value })}
              />
            </label>
            <Explorer
              {...controls}
              notes={notes}
              scope={scope}
              filter={filter}
              active={note.id}
              newNote={(id) => change(() => add('', '', id))}
              openNote={(n) => {
                filter({ ...scope, folder: n.folderId ?? '' })
                if (narrow()) toggle(false)
                if (n.id !== note.id) void change(() => db.notes.get(n.id))
              }}
            />
            {error && (
              <div className={styles.alert} role="alert">
                {t(error)}
              </div>
            )}
            <input
              hidden
              type="file"
              accept=".md,.markdown,.txt"
              ref={input}
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file)
                  void change(async () => {
                    const data = await readMarkdown(file)
                    return add(data.title, data.content)
                  })
              }}
            />
            <button onClick={() => input.current?.click()}>
              <FileUp />
              {t('Import Markdown')}
            </button>
          </aside>
        </>
      )}
      <main className={styles.page}>
        <header className={styles.top}>
          <button aria-label={t('Toggle notes')} onClick={() => toggle(!open)}>
            <PanelLeft />
          </button>
          <div className={styles.path}>
            <bdi>{folderPath(controls.folders, current.folderId)}</bdi>
            {current.folderId ? ' / ' : ''}
            <bdi>{draft.title || t('Untitled')}</bdi>
          </div>
          <span role="status">
            {draft.status === 'saved' && (
              <>
                <Check /> {t('Saved locally')}
              </>
            )}
            {draft.status === 'saving' && t('Saving…')}
          </span>
          {update && (
            <button
              onClick={() =>
                change(async () => {
                  await update()
                  return undefined
                })
              }
            >
              {t('Update app')}
            </button>
          )}
          <button
            aria-label={reading ? t('Edit note') : t('Reading view')}
            title={t('Toggle reading view (Ctrl/⌘ E)')}
            onClick={() => read(!reading)}
          >
            {reading ? <Pencil /> : <BookOpen />}
            <b>{reading ? t('Edit') : t('Read')}</b>
          </button>
          <button
            aria-label={t('Export Markdown')}
            onClick={() => downloadMarkdown(draft.title, draft.getContent())}
          >
            <Download />
            <b>{t('Export')}</b>
          </button>
          <button aria-label={t('Delete note')} onClick={remove}>
            <Trash2 />
          </button>
        </header>
        {((error && !open) || draft.status === 'conflict' || draft.status === 'error') && (
          <div role="alert" className={styles.alert}>
            {t(error) ||
              (draft.status === 'conflict'
                ? t('Changed in another tab. Export your draft before reloading.')
                : t('Save failed. Export your draft to keep a copy.'))}
          </div>
        )}
        <div className={styles.document}>
          {reading ? (
            <h1 className={styles.title} dir="auto">
              {draft.title || t('Untitled')}
            </h1>
          ) : (
            <input
              className={styles.title}
              dir="auto"
              aria-label={t('Note title')}
              placeholder={t('Untitled')}
              value={draft.title}
              onChange={(e) => draft.setTitle(e.target.value)}
            />
          )}
          {!reading && (
            <div className={styles.metadata}>
              <Metadata {...controls} note={current} />
            </div>
          )}
          <RaastaEditor
            style={{ display: reading ? 'none' : undefined }}
            className={styles.editor}
            theme={dark ? 'dark' : 'light'}
            locale={lang}
            uiDir={dir}
            contentLanguage={lang === 'fa' ? 'fa-IR' : 'en'}
            format="md"
            mode="wysiwyg"
            chrome={{ toolbar: 'compact', statusBar: false, modeSwitcher: true }}
            layout={{ height: '100%', minHeight: '0' }}
            defaultValue={note.content}
            onChange={draft.setContent}
            placeholder={t('Start writing…')}
          />
          {reading && <Reading content={draft.getContent()} />}
        </div>
      </main>
    </div>
  )
}

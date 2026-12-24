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
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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

const topBtn =
  'h-[30px] min-w-[30px] gap-1.5 rounded-md border-0 bg-transparent px-[7px] text-[13px] font-medium whitespace-nowrap text-muted-foreground hover:bg-accent hover:text-foreground [&_svg]:size-[15px] [&_svg]:stroke-[1.75]'

const topIconBtn =
  'h-[30px] w-[30px] min-w-[30px] rounded-md border-0 bg-transparent p-0 text-muted-foreground hover:bg-accent hover:text-foreground [&_svg]:size-[15px] [&_svg]:stroke-[1.75]'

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
      <p
        role="status"
        className="m-0 flex min-h-dvh items-center justify-center bg-background px-4 font-sans text-sm text-muted-foreground"
      >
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
  const [switching, setSwitching] = useState(false)

  async function add(title = '', content = '', folder = scope.folder) {
    const created = await createNote(title, content, folder, scope.tag ? [scope.tag] : [])
    filter({ ...scope, folder, closed: [], query: '' })
    read(false)
    return created
  }

  async function change(action: () => Promise<Note | undefined>) {
    if (switching) return
    setSwitching(true)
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
      setSwitching(false)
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
    <div className={`${styles.shell} font-sans`}>
      {open && (
        <>
          <button
            type="button"
            aria-label={t('Close notes')}
            onClick={() => toggle(false)}
            className="hidden max-[721px]:block fixed inset-0 z-11 border-0 bg-black/40 p-0"
          />
          <aside className="flex w-[min(272px,88vw)] shrink-0 flex-col gap-2 overflow-auto border-0 border-e border-solid border-border bg-sidebar px-2.5 pb-3 text-[13px] text-sidebar-foreground max-[721px]:fixed max-[721px]:inset-y-0 max-[721px]:start-0 max-[721px]:end-auto max-[721px]:z-12">
            <div className="flex min-h-[44px] items-center gap-[7px] px-[5px] font-[650] text-sidebar-foreground">
              <img width="23" src="/mark.svg" alt="" className="w-[23px] shrink-0" />
              <span className="truncate">{t('Raasta Notes')}</span>
              <Button
                variant="ghost"
                size="icon"
                title={t('Settings')}
                aria-label={t('Settings')}
                onClick={openSettings}
                className="ms-auto h-7 w-7 shrink-0 rounded-[5px] border-0 bg-transparent p-0 text-muted-foreground hover:bg-accent hover:text-foreground max-[721px]:min-h-[34px] max-[721px]:w-[34px] [&_svg]:size-4 [&_svg]:stroke-[1.7]"
              >
                <Settings />
              </Button>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => change(() => add())}
              className="h-[34px] w-full shrink-0 justify-center gap-[7px] rounded-md border border-solid border-border bg-background px-2.5 py-[7px] text-[13px] font-[550] text-foreground shadow-none hover:bg-accent hover:text-foreground [&_svg]:size-4 [&_svg]:stroke-[1.7]"
            >
              <Plus />
              {t('New note')}
            </Button>
            <label className="flex shrink-0 items-center gap-[7px] rounded-md border border-solid border-border bg-background px-2.5 py-[7px] text-muted-foreground focus-within:border-primary">
              <Search className="size-4 shrink-0 stroke-[1.7]" />
              <Input
                type="search"
                placeholder={t('Search notes')}
                value={query}
                onChange={(e) => filter({ ...scope, query: e.target.value })}
                className={`${side.searchInput} h-auto min-w-0 flex-1 rounded-none border-0 bg-transparent p-0 text-[13px] text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-0`}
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
              <div
                role="alert"
                className="shrink-0 rounded-md border border-solid border-destructive/40 bg-destructive/10 px-3 py-2 text-[13px] leading-[1.4] text-foreground"
              >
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
            <Button
              variant="ghost"
              size="sm"
              onClick={() => input.current?.click()}
              className="h-auto w-full shrink-0 justify-start gap-[7px] rounded-[5px] border-0 bg-transparent px-[7px] py-[5px] text-start text-[13px] font-normal text-muted-foreground hover:bg-accent hover:text-foreground max-[721px]:min-h-[34px] [&_svg]:size-4 [&_svg]:stroke-[1.7]"
            >
              <FileUp />
              {t('Import Markdown')}
            </Button>
          </aside>
        </>
      )}
      <main
        inert={switching}
        aria-busy={switching}
        className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background"
      >
        <header className="flex min-h-[44px] shrink-0 items-center gap-0.5 border-0 border-b border-solid border-border px-3.5 py-1.5 text-muted-foreground max-[721px]:px-2">
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('Toggle notes')}
            onClick={() => toggle(!open)}
            className={topIconBtn}
          >
            <PanelLeft />
          </Button>
          <div className="hidden min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap px-2 text-[13px] min-[851px]:block">
            <bdi>{folderPath(controls.folders, current.folderId)}</bdi>
            {current.folderId ? ' / ' : ''}
            <bdi className="font-medium text-foreground">{draft.title || t('Untitled')}</bdi>
          </div>
          <span
            role="status"
            className="ms-1.5 me-auto inline-flex min-w-0 items-center gap-[5px] overflow-hidden text-ellipsis whitespace-nowrap text-xs text-muted-foreground"
          >
            {draft.status === 'saved' && (
              <>
                <Check className="size-3.5 shrink-0 stroke-[1.75] text-primary" /> {t('Saved locally')}
              </>
            )}
            {draft.status === 'saving' && t('Saving…')}
          </span>
          {update && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                change(async () => {
                  await update()
                  return undefined
                })
              }
              className={topBtn}
            >
              {t('Update app')}
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            aria-label={reading ? t('Edit note') : t('Reading view')}
            title={t('Toggle reading view (Ctrl/⌘ E)')}
            onClick={() => read(!reading)}
            className={topBtn}
          >
            {reading ? <Pencil /> : <BookOpen />}
            <b className="font-medium max-[721px]:hidden">{reading ? t('Edit') : t('Read')}</b>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-label={t('Export Markdown')}
            onClick={() => downloadMarkdown(draft.title, draft.getContent())}
            className={topBtn}
          >
            <Download />
            <b className="font-medium max-[721px]:hidden">{t('Export')}</b>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('Delete note')}
            onClick={remove}
            className={`${topIconBtn} hover:text-destructive`}
          >
            <Trash2 />
          </Button>
        </header>
        {((error && !open) || draft.status === 'conflict' || draft.status === 'error') && (
          <div
            role="alert"
            className="shrink-0 border-0 border-b border-solid border-destructive/40 bg-destructive/10 px-4 py-2 text-[13px] leading-[1.4] text-foreground"
          >
            {t(error) ||
              (draft.status === 'conflict'
                ? t('Changed in another tab. Export your draft before reloading.')
                : t('Save failed. Export your draft to keep a copy.'))}
          </div>
        )}
        <div
          className={`${styles.document} flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-y-contain bg-background`}
        >
          {reading ? (
            <h1 className={styles.title} dir="auto">
              {draft.title || t('Untitled')}
            </h1>
          ) : (
            <Input
              className={`${styles.title} h-auto rounded-none border-0 bg-transparent p-0 shadow-none focus-visible:ring-0`}
              dir="auto"
              disabled={switching}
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

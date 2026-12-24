import { useCallback, useContext, useEffect, useRef, useState, type RefObject } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { RaastaEditor } from '@raasta/react'
import { AlertDialog as AlertDialogPrimitive } from 'radix-ui'
import { toast } from 'sonner'
import {
  BookOpen,
  Check,
  Command as CommandIcon,
  Download,
  FileText,
  FileUp,
  Focus,
  PanelLeft,
  Pencil,
  Plus,
  Search,
  Settings as SettingsIcon,
  Trash2,
} from 'lucide-react'
import { LanguageContext, useT } from './i18n'
import { useWorkspaceT } from './workspace-labels'
import { Preferences } from './Settings'
import { Explorer } from './Explorer'
import { Metadata } from './Organize'
import { emptyScope, folderPath, type Folder, type Scope } from './organization'
import { Reading } from './Reading'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '@/components/ui/command'
import { Toaster } from '@/components/ui/sonner'
import { createNote, db, organization, type Note } from './db'
import { useDraft, type DraftStatus, type UseDraftResult } from './useDraft'
import { downloadMarkdown, readMarkdown } from './markdown'
import side from './Sidebar.module.css'
import styles from './App.module.css'

const shortcutModifier = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl+'
const FOCUS_MODE_KEY = 'raasta-notes:focus-mode'
const MOBILE_QUERY = '(max-width: 720px)'
const isNarrow = () => window.matchMedia(MOBILE_QUERY).matches

function readFocusMode() {
  try {
    return window.localStorage.getItem(FOCUS_MODE_KEY) === '1'
  } catch {
    return false
  }
}

const topBtn =
  'h-[30px] min-w-[30px] gap-1.5 rounded-md border-0 bg-transparent px-[7px] text-[13px] font-medium whitespace-nowrap text-muted-foreground hover:bg-accent hover:text-foreground [&_svg]:size-[15px] [&_svg]:stroke-[1.75]'

const topIconBtn =
  'h-[30px] w-[30px] min-w-[30px] rounded-md border-0 bg-transparent p-0 text-muted-foreground hover:bg-accent hover:text-foreground [&_svg]:size-[15px] [&_svg]:stroke-[1.75]'

type DraftMeta = {
  noteId: string
  title: string
  status: DraftStatus
}

function hasOpenModal() {
  return !!document.querySelector('dialog[open], [role="dialog"], [role="alertdialog"]')
}

export function App() {
  const t = useT()
  const {
    needRefresh: [update],
    updateServiceWorker,
  } = useRegisterSW()
  const [scope, filter] = useState(emptyScope)
  const [reading, read] = useState(false)
  const [focusMode, setFocusMode] = useState(readFocusMode)
  const [isMobile, setIsMobile] = useState(() => isNarrow())
  const [open, toggle] = useState(() => !isNarrow())

  useEffect(() => {
    try {
      if (focusMode) window.localStorage.setItem(FOCUS_MODE_KEY, '1')
      else window.localStorage.removeItem(FOCUS_MODE_KEY)
    } catch {
      // Ignore storage errors in restricted contexts.
    }
  }, [focusMode])

  useEffect(() => {
    const mobile = window.matchMedia(MOBILE_QUERY)
    const onChange = () => {
      setIsMobile(mobile.matches)
      toggle(!mobile.matches)
    }
    mobile.addEventListener('change', onChange)
    return () => mobile.removeEventListener('change', onChange)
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
    <TooltipProvider delayDuration={350} skipDelayDuration={120}>
      <Workspace
        {...{ scope, filter, reading, read, focusMode, setFocusMode, open, toggle, isMobile }}
        note={note}
        select={select}
        update={update ? () => updateServiceWorker(true) : undefined}
      />
      <Toaster />
    </TooltipProvider>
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
  focusMode,
  setFocusMode,
  open,
  toggle,
  isMobile,
}: {
  scope: Scope
  filter: (s: Scope) => void
  reading: boolean
  read: (v: boolean) => void
  focusMode: boolean
  setFocusMode: (v: boolean) => void
  open: boolean
  toggle: (v: boolean) => void
  isMobile: boolean
  note: Note
  select: (note: Note) => void
  update?: () => Promise<void>
}) {
  const t = useT()
  const w = useWorkspaceT()
  const { dir, openSettings } = useContext(Preferences)

  const notes = useLiveQuery(() => db.notes.orderBy('updatedAt').reverse().toArray()) ?? []
  const folders = useLiveQuery(() =>
    db.folders.toArray().then((rows) => rows.sort((a, b) => a.name.localeCompare(b.name))),
  )
  const folderList = folders ?? []
  const tags = [...new Set(notes.flatMap((n) => n.tags ?? []))].sort()
  if (scope.tag && !tags.includes(scope.tag)) tags.push(scope.tag)
  const current = notes.find((n) => n.id === note.id) ?? note

  const [error, setError] = useState('')
  const [switching, setSwitching] = useState(false)
  const [commandOpen, setCommandOpen] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<Note | null>(null)
  const [draftMeta, setDraftMeta] = useState<DraftMeta>({
    noteId: note.id,
    title: note.title,
    status: 'saved',
  })

  const input = useRef<HTMLInputElement>(null)
  const draftRef = useRef<UseDraftResult | null>(null)
  const switchingRef = useRef(false)
  const activeNoteRef = useRef(note)
  activeNoteRef.current = note

  const onDraftMeta = useCallback((meta: DraftMeta) => {
    setDraftMeta((prev) =>
      prev.noteId === meta.noteId && prev.title === meta.title && prev.status === meta.status
        ? prev
        : meta,
    )
  }, [])

  const headerTitle = draftMeta.noteId === note.id ? draftMeta.title : note.title
  const headerStatus = draftMeta.noteId === note.id ? draftMeta.status : 'saved'

  const controls = {
    folders: folderList,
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
      const key = e.key.toLowerCase()
      if ((e.ctrlKey || e.metaKey) && !e.altKey && key === 'k') {
        if (!commandOpen && hasOpenModal()) return
        e.preventDefault()
        setCommandOpen((prev) => !prev)
        return
      }
      if (hasOpenModal()) return
      if ((e.ctrlKey || e.metaKey) && !e.altKey && key === 'e') {
        e.preventDefault()
        read(!reading)
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [commandOpen, reading, read])

  async function add(title = '', content = '', folder = scope.folder) {
    const created = await createNote(title, content, folder, scope.tag ? [scope.tag] : [])
    filter({ ...scope, folder, closed: [], query: '' })
    read(false)
    return created
  }

  async function change(action: () => Promise<Note | undefined>) {
    if (switchingRef.current) return false
    switchingRef.current = true
    setSwitching(true)
    setError('')
    try {
      const activeDraft = draftRef.current
      if (activeDraft && !(await activeDraft.flush())) return false
      const next = await action()
      if (next) {
        select(next)
        if (isNarrow()) toggle(false)
      }
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not complete the action.')
      return false
    } finally {
      switchingRef.current = false
      setSwitching(false)
    }
  }

  function handleOpenNote(target: Note) {
    filter({ ...scope, folder: target.folderId ?? '' })
    if (isNarrow()) toggle(false)
    if (target.id !== activeNoteRef.current.id) {
      void change(() => db.notes.get(target.id))
    }
  }

  function handleOpenSettings() {
    if (isMobile && open) {
      toggle(false)
      window.setTimeout(openSettings, 0)
      return
    }
    openSettings()
  }

  function handleExport() {
    const activeDraft = draftRef.current
    const title = activeDraft ? activeDraft.title : headerTitle
    const content = activeDraft ? activeDraft.getContent() : note.content
    downloadMarkdown(title, content)
    toast.success(w('Markdown exported'))
  }

  function handleImport(file: File) {
    void change(async () => {
      const data = await readMarkdown(file)
      const created = await add(data.title, data.content)
      toast.success(w('Markdown imported'))
      return created
    })
  }

  function requestDeleteNote(target: Note) {
    setPendingDelete(target)
  }

  async function confirmDeleteNote(target: Note) {
    if (target.id === activeNoteRef.current.id) {
      const ok = await change(() =>
        db.transaction('rw', db.notes, async () => {
          const activeDraft = draftRef.current
          const latest = await db.notes.get(target.id)
          if (
            latest &&
            activeDraft &&
            (latest.title !== activeDraft.title || latest.content !== activeDraft.getContent())
          ) {
            throw new Error('This note changed in another tab. Reload before deleting.')
          }
          await db.notes.delete(target.id)
          return (await db.notes.orderBy('updatedAt').last()) ?? createNote()
        }),
      )
      if (ok) toast.success(w('Note deleted'))
      return
    }

    if (switchingRef.current) return
    switchingRef.current = true
    setSwitching(true)
    setError('')
    try {
      await db.transaction('rw', db.notes, async () => {
        const latest = await db.notes.get(target.id)
        if (!latest) throw new Error('Note was deleted.')
        if (latest.revision !== target.revision) {
          throw new Error('This note changed in another tab. Reload before deleting.')
        }
        await db.notes.delete(target.id)
      })
      toast.success(w('Note deleted'))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not complete the action.')
    } finally {
      switchingRef.current = false
      setSwitching(false)
    }
  }

  const sidebarContent = (
    <SidebarInner
      controls={controls}
      notes={notes}
      scope={scope}
      filter={filter}
      activeId={note.id}
      error={error}
      fileInputRef={input}
      onOpenSettings={handleOpenSettings}
      onNewNote={(folderId) => void change(() => add('', '', folderId))}
      onOpenNote={handleOpenNote}
      onDeleteNote={requestDeleteNote}
      onImport={handleImport}
    />
  )

  const sidebarSide = dir === 'rtl' ? 'right' : 'left'
  const showBannerError = (error && !open) || headerStatus === 'conflict' || headerStatus === 'error'
  const deleteTargetTitle = pendingDelete ? pendingDelete.title.trim() || t('Untitled') : ''

  return (
    <SidebarProvider
      open={open}
      onOpenChange={toggle}
      isMobile={isMobile}
      side={sidebarSide}
      className={`${styles.shell} font-sans`}
    >
      {!isMobile && <Sidebar>{sidebarContent}</Sidebar>}

      {isMobile && (
        <Sheet open={open} onOpenChange={toggle}>
          <SheetContent
            side={sidebarSide}
            onOpenAutoFocus={(e) => {
              e.preventDefault()
              document.querySelector<HTMLElement>('[data-slot="sheet-content"]')?.focus()
            }}
            dir={dir}
            asChild
            className="gap-2 overflow-auto px-2.5 pb-3 text-[13px]"
          >
            <aside>
              <SheetTitle className="sr-only">{w('Notes sidebar')}</SheetTitle>
              <SheetDescription className="sr-only">{t('Search notes')}</SheetDescription>
              {sidebarContent}
            </aside>
          </SheetContent>
        </Sheet>
      )}

      <main
        inert={switching}
        aria-busy={switching}
        className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background"
      >
        <header className="flex min-h-[44px] shrink-0 items-center gap-0.5 border-0 border-b border-solid border-border px-3.5 py-1.5 text-muted-foreground max-[721px]:px-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <SidebarTrigger aria-label={t('Toggle notes')} className={topIconBtn} />
            </TooltipTrigger>
            <TooltipContent side="bottom">{t('Toggle notes')}</TooltipContent>
          </Tooltip>

          <div className="hidden min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap px-2 text-[13px] min-[851px]:block">
            <bdi>{folderPath(folderList, current.folderId)}</bdi>
            {current.folderId ? ' / ' : ''}
            <bdi className="font-medium text-foreground">{headerTitle || t('Untitled')}</bdi>
          </div>

          <span
            role="status"
            className="ms-1.5 me-auto inline-flex min-w-0 items-center gap-[5px] overflow-hidden text-ellipsis whitespace-nowrap text-xs text-muted-foreground"
          >
            {headerStatus === 'saved' && (
              <>
                <Check className="size-3.5 shrink-0 stroke-[1.75] text-primary" aria-hidden="true" />{' '}
                <span className="truncate">{t('Saved locally')}</span>
              </>
            )}
            {headerStatus === 'saving' && <span className="truncate">{t('Saving…')}</span>}
          </span>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                aria-label={reading ? t('Edit note') : t('Reading view')}
                onClick={() => read(!reading)}
                className={topBtn}
              >
                {reading ? <Pencil aria-hidden="true" /> : <BookOpen aria-hidden="true" />}
                <b className="font-medium max-[721px]:hidden">{reading ? t('Edit') : t('Read')}</b>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">{t('Toggle reading view (Ctrl/⌘ E)')}</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                aria-label={w('Focus mode')}
                aria-pressed={focusMode}
                onClick={() => {
                  const next = !focusMode
                  setFocusMode(next)
                  if (next && reading) read(false)
                }}
                className={`${topBtn} ${
                  focusMode ? 'bg-accent-soft text-primary hover:bg-accent-soft hover:text-primary' : ''
                }`}
              >
                <Focus aria-hidden="true" />
                <b className="font-medium max-[721px]:hidden">{w('Focus')}</b>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">{w('Toggle focus mode')}</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                aria-label={w('Quick switch')}
                onClick={() => setCommandOpen(true)}
                className={`${topBtn} max-[721px]:w-[30px] max-[721px]:px-0`}
              >
                <CommandIcon aria-hidden="true" />
                <kbd dir="ltr" className="hidden rounded border border-solid border-border bg-muted px-1 py-0 text-[10px] leading-[1.5] font-medium text-muted-foreground tabular-nums min-[900px]:inline-block">
                  {shortcutModifier}K
                </kbd>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">{w('Quick switch (Ctrl/⌘ K)')}</TooltipContent>
          </Tooltip>

          {update && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                void change(async () => {
                  await update()
                  return undefined
                })
              }
              className={topBtn}
            >
              {t('Update app')}
            </Button>
          )}

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                aria-label={t('Export Markdown')}
                onClick={handleExport}
                className={topBtn}
              >
                <Download aria-hidden="true" />
                <b className="font-medium max-[721px]:hidden">{t('Export')}</b>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">{t('Export Markdown')}</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t('Delete note')}
                onClick={() => requestDeleteNote(current)}
                className={`${topIconBtn} hover:text-destructive`}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">{t('Delete note')}</TooltipContent>
          </Tooltip>
        </header>

        {showBannerError && (
          <div
            role="alert"
            className="shrink-0 border-0 border-b border-solid border-destructive/40 bg-destructive/10 px-4 py-2 text-[13px] leading-[1.4] text-foreground"
          >
            {t(error) ||
              (headerStatus === 'conflict'
                ? t('Changed in another tab. Export your draft before reloading.')
                : t('Save failed. Export your draft to keep a copy.'))}
          </div>
        )}

        <DocumentSurface
          key={note.id}
          note={note}
          current={current}
          controls={controls}
          reading={reading}
          focusMode={focusMode}
          switching={switching}
          draftRef={draftRef}
          onDraftMeta={onDraftMeta}
        />
      </main>

      <QuickSwitchCommand
        open={commandOpen}
        onOpenChange={setCommandOpen}
        dir={dir}
        notes={notes}
        folders={folderList}
        activeId={note.id}
        reading={reading}
        focusMode={focusMode}
        onSelectNote={handleOpenNote}
        onNewNote={() => void change(() => add())}
        onToggleReading={() => read(!reading)}
        onToggleFocus={() => {
          const next = !focusMode
          setFocusMode(next)
          if (next && reading) read(false)
        }}
        onToggleSidebar={() => toggle(!open)}
        onExport={handleExport}
        onOpenSettings={handleOpenSettings}
      />

      <AlertDialogPrimitive.Root
        open={pendingDelete !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setPendingDelete(null)
        }}
      >
        <AlertDialogPrimitive.Portal>
          <AlertDialogPrimitive.Overlay
            data-slot="alert-dialog-overlay"
            className="fixed inset-0 z-50 bg-black/40"
          />
          <AlertDialogPrimitive.Content
            data-slot="alert-dialog-content"
            dir={dir}
            className="fixed top-1/2 left-1/2 z-50 grid w-[min(420px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 gap-4 rounded-[12px] border border-solid border-border bg-popover p-5 font-sans text-popover-foreground shadow-[0_20px_54px_-14px_rgb(0_0_0_/_0.3)] outline-none"
          >
            <div className="grid gap-1.5 text-start">
              <AlertDialogPrimitive.Title className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">
                {w('Delete note?')}
              </AlertDialogPrimitive.Title>
              <AlertDialogPrimitive.Description className="text-[13px] leading-[1.55] text-muted-foreground">
                {pendingDelete && pendingDelete.id !== note.id ? (
                  <>
                    {w('This note will be permanently deleted from this device:')}{' '}
                    <bdi className="font-medium text-foreground">{deleteTargetTitle}</bdi>
                  </>
                ) : (
                  w('This note will be permanently deleted from this device.')
                )}
              </AlertDialogPrimitive.Description>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <AlertDialogPrimitive.Cancel asChild>
                <Button variant="outline" size="sm">
                  {w('Cancel')}
                </Button>
              </AlertDialogPrimitive.Cancel>
              <AlertDialogPrimitive.Action asChild>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    const target = pendingDelete
                    setPendingDelete(null)
                    if (target) void confirmDeleteNote(target)
                  }}
                >
                  {w('Delete')}
                </Button>
              </AlertDialogPrimitive.Action>
            </div>
          </AlertDialogPrimitive.Content>
        </AlertDialogPrimitive.Portal>
      </AlertDialogPrimitive.Root>
    </SidebarProvider>
  )
}

function SidebarInner({
  controls,
  notes,
  scope,
  filter,
  activeId,
  error,
  fileInputRef,
  onOpenSettings,
  onNewNote,
  onOpenNote,
  onDeleteNote,
  onImport,
}: {
  controls: {
    folders: Folder[]
    tags: string[]
    store: typeof organization
    run: (action: () => Promise<void>) => Promise<void>
  }
  notes: Note[]
  scope: Scope
  filter: (s: Scope) => void
  activeId: string
  error: string
  fileInputRef: RefObject<HTMLInputElement | null>
  onOpenSettings: () => void
  onNewNote: (folderId?: string) => void
  onOpenNote: (note: Note) => void
  onDeleteNote: (note: Note) => void
  onImport: (file: File) => void
}) {
  const t = useT()
  const explorerProps = {
    ...controls,
    notes,
    scope,
    filter,
    active: activeId,
    newNote: (id: string) => onNewNote(id),
    openNote: onOpenNote,
    onDeleteNote,
  }

  return (
    <>
      <SidebarHeader className="gap-2">
        <div className="flex min-h-[44px] items-center gap-[7px] px-[5px] font-[650] text-sidebar-foreground">
          <img width="23" src="/mark.svg" alt="" className="w-[23px] shrink-0" />
          <span className="truncate">{t('Raasta Notes')}</span>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t('Settings')}
                onClick={onOpenSettings}
                className="ms-auto h-7 w-7 shrink-0 rounded-[5px] border-0 bg-transparent p-0 text-muted-foreground hover:bg-accent hover:text-foreground max-[721px]:min-h-[34px] max-[721px]:w-[34px] [&_svg]:size-4 [&_svg]:stroke-[1.7]"
              >
                <SettingsIcon aria-hidden="true" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">{t('Settings')}</TooltipContent>
          </Tooltip>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => onNewNote()}
          className="h-[34px] w-full shrink-0 justify-center gap-[7px] rounded-md border border-solid border-border bg-background px-2.5 py-[7px] text-[13px] font-[550] text-foreground shadow-none hover:bg-accent hover:text-foreground [&_svg]:size-4 [&_svg]:stroke-[1.7]"
        >
          <Plus aria-hidden="true" />
          {t('New note')}
        </Button>

        <label className="flex shrink-0 items-center gap-[7px] rounded-md border border-solid border-border bg-background px-2.5 py-[7px] text-muted-foreground focus-within:border-primary">
          <Search className="size-4 shrink-0 stroke-[1.7]" aria-hidden="true" />
          <Input
            type="search"
            placeholder={t('Search notes')}
            value={scope.query}
            onChange={(e) => filter({ ...scope, query: e.target.value })}
            className={`${side.searchInput} h-auto min-w-0 flex-1 rounded-none border-0 bg-transparent p-0 text-[13px] text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-0`}
          />
        </label>
      </SidebarHeader>

      <SidebarContent>
        <Explorer {...explorerProps} />
      </SidebarContent>

      <SidebarFooter>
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
          ref={fileInputRef}
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) onImport(file)
          }}
        />
        <Button
          variant="ghost"
          size="sm"
          onClick={() => fileInputRef.current?.click()}
          className="h-auto w-full shrink-0 justify-start gap-[7px] rounded-[5px] border-0 bg-transparent px-[7px] py-[5px] text-start text-[13px] font-normal text-muted-foreground hover:bg-accent hover:text-foreground max-[721px]:min-h-[34px] [&_svg]:size-4 [&_svg]:stroke-[1.7]"
        >
          <FileUp aria-hidden="true" />
          {t('Import Markdown')}
        </Button>
      </SidebarFooter>
    </>
  )
}

function DocumentSurface({
  note,
  current,
  controls,
  reading,
  focusMode,
  switching,
  draftRef,
  onDraftMeta,
}: {
  note: Note
  current: Note
  controls: {
    folders: Folder[]
    tags: string[]
    store: typeof organization
    run: (action: () => Promise<void>) => Promise<void>
  }
  reading: boolean
  focusMode: boolean
  switching: boolean
  draftRef: RefObject<UseDraftResult | null>
  onDraftMeta: (meta: DraftMeta) => void
}) {
  const t = useT()
  const lang = useContext(LanguageContext)
  const { dark, dir } = useContext(Preferences)
  const draft = useDraft(note)

  // Keep synchronous ref updated for header actions, switching, and deletion.
  draftRef.current = draft

  useEffect(() => {
    onDraftMeta({ noteId: note.id, title: draft.title, status: draft.status })
  }, [note.id, draft.title, draft.status, onDraftMeta])

  return (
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
        preset={focusMode ? 'obsidian' : 'cms'}
        mode="wysiwyg"
        chrome={
          focusMode
            ? { toolbar: 'none', statusBar: false, modeSwitcher: false, blockHandles: true }
            : { toolbar: 'compact', statusBar: false, modeSwitcher: true, blockHandles: false }
        }
        layout={{ height: '100%', minHeight: '0' }}
        defaultValue={note.content}
        onChange={draft.setContent}
        placeholder={t('Start writing…')}
      />
      {reading && <Reading content={draft.getContent()} />}
    </div>
  )
}

function QuickSwitchCommand({
  open,
  onOpenChange,
  dir,
  notes,
  folders,
  activeId,
  reading,
  focusMode,
  onSelectNote,
  onNewNote,
  onToggleReading,
  onToggleFocus,
  onToggleSidebar,
  onExport,
  onOpenSettings,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  dir: 'ltr' | 'rtl'
  notes: Note[]
  folders: Folder[]
  activeId: string
  reading: boolean
  focusMode: boolean
  onSelectNote: (note: Note) => void
  onNewNote: () => void
  onToggleReading: () => void
  onToggleFocus: () => void
  onToggleSidebar: () => void
  onExport: () => void
  onOpenSettings: () => void
}) {
  const t = useT()
  const w = useWorkspaceT()

  function runAndClose(fn: () => void) {
    onOpenChange(false)
    fn()
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      dir={dir}
      title={w('Quick switch')}
      description={w('Search notes and commands')}
    >
      <CommandInput placeholder={w('Jump to note or command…')} />
      <CommandList>
        <CommandEmpty>{w('No notes found.')}</CommandEmpty>
        <CommandGroup heading={t('Notes')}>
          {notes.map((n) => {
            const title = n.title.trim() || t('Untitled')
            const folder = folderPath(folders, n.folderId)
            const isCurrent = n.id === activeId
            return (
              <CommandItem
                key={n.id}
                value={`${title} ${folder} ${n.id}`}
                keywords={[title, folder, ...(n.tags ?? []), n.content.slice(0, 200)]}
                onSelect={() => runAndClose(() => onSelectNote(n))}
              >
                <FileText aria-hidden="true" />
                <div className="flex min-w-0 flex-1 items-baseline gap-2">
                  <bdi className="truncate font-medium">{title}</bdi>
                  {folder && <bdi className="truncate text-xs text-muted-foreground">{folder}</bdi>}
                </div>
                {isCurrent && (
                  <span className="ms-auto shrink-0 rounded bg-accent-soft px-1.5 py-0.5 text-[11px] font-medium text-primary">
                    {w('Current')}
                  </span>
                )}
              </CommandItem>
            )
          })}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading={w('Actions')}>
          <CommandItem onSelect={() => runAndClose(onNewNote)}>
            <Plus aria-hidden="true" />
            <span>{w('Create a new note')}</span>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(onToggleReading)}>
            {reading ? <Pencil aria-hidden="true" /> : <BookOpen aria-hidden="true" />}
            <span>{reading ? t('Edit note') : w('Toggle reading view')}</span>
            <CommandShortcut dir="ltr">{shortcutModifier}E</CommandShortcut>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(onToggleFocus)}>
            <Focus aria-hidden="true" />
            <span>{focusMode ? w('Exit focus mode') : w('Toggle focus mode')}</span>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(onToggleSidebar)}>
            <PanelLeft aria-hidden="true" />
            <span>{t('Toggle notes')}</span>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(onExport)}>
            <Download aria-hidden="true" />
            <span>{t('Export Markdown')}</span>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(onOpenSettings)}>
            <SettingsIcon aria-hidden="true" />
            <span>{w('Open settings')}</span>
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  )
}

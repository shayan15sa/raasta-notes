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
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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

const toolBtn =
  'h-7 w-7 shrink-0 rounded-[5px] border-0 bg-transparent p-0 text-muted-foreground hover:bg-accent hover:text-foreground max-[721px]:min-h-[34px] max-[721px]:w-[34px] [&_svg]:size-4 [&_svg]:stroke-[1.7]'

const actionBtn =
  'h-6 w-6 shrink-0 rounded-[5px] border-0 bg-transparent p-1 text-muted-foreground hover:bg-accent hover:text-foreground max-[721px]:h-[34px] max-[721px]:w-[34px] max-[721px]:p-1.5 [&_svg]:size-3.5 [&_svg]:stroke-[1.7]'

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
            const selected = scope.folder === f.id
            return (
              <div key={f.id}>
                <div
                  className={`${s.row} relative flex items-center rounded-[5px] hover:bg-accent hover:text-foreground ${
                    selected ? 'bg-accent text-foreground' : 'text-muted-foreground'
                  }`}
                  data-selected={selected}
                >
                  <Button
                    variant="ghost"
                    size="sm"
                    title={f.name}
                    aria-expanded={expanded}
                    onClick={() => {
                      if (expanded) closed.add(f.id)
                      else closed.delete(f.id)
                      filter({
                        ...scope,
                        query: '',
                        tag: undefined,
                        folder: f.id,
                        closed: [...closed],
                      })
                    }}
                    className="h-auto min-w-0 flex-1 justify-start gap-[7px] rounded-[5px] border-0 bg-transparent px-[7px] py-[5px] text-start text-[13px] font-normal text-inherit hover:bg-transparent hover:text-inherit max-[721px]:min-h-[34px] max-[721px]:min-w-[90px] [&_svg]:stroke-[1.7]"
                  >
                    <ChevronRight className={`${s.chevron} shrink-0 transition-transform`} />
                    {expanded ? (
                      <FolderOpen className="size-4 shrink-0" />
                    ) : (
                      <Folder className="size-4 shrink-0" />
                    )}
                    <span dir="auto" className="overflow-hidden text-ellipsis whitespace-nowrap">
                      {f.name}
                    </span>
                  </Button>
                  <div className={`${s.actions} shrink-0 items-center`}>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t('New note in') + ' ' + f.name}
                      title={t('New note')}
                      onClick={() => newNote(f.id)}
                      className={actionBtn}
                    >
                      <FilePlus2 />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t('New subfolder') + ' ' + f.name}
                      title={t('New subfolder')}
                      onClick={() => edit({ id: '', name: '', parentId: f.id })}
                      className={actionBtn}
                    >
                      <FolderPlus />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t('Rename') + ' ' + f.name}
                      title={t('Rename') + ' / ' + t('Move folder')}
                      onClick={() => edit(f)}
                      className={actionBtn}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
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
                      className={`${actionBtn} hover:text-destructive`}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>
                {expanded && (
                  <div className="ms-3 min-w-[212px] border-0 border-s border-solid border-border ps-[5px]">
                    {branch(f.id)}
                  </div>
                )}
              </div>
            )
          })}
        {visible
          .filter((n) => (n.folderId ?? '') === parent)
          .sort((a, b) => title(a).localeCompare(title(b)))
          .map((n) => {
            const isCurrent = active === n.id
            return (
              <Button
                key={n.id}
                variant="ghost"
                size="sm"
                aria-current={isCurrent}
                onClick={() => openNote(n)}
                className={`h-auto w-full min-w-0 justify-start gap-[7px] rounded-[5px] border-0 ps-[26px] pe-[7px] py-[5px] text-start text-[13px] max-[721px]:min-h-[34px] [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:stroke-[1.7] ${
                  isCurrent
                    ? 'bg-accent-soft font-[550] text-primary hover:bg-accent-soft hover:text-primary'
                    : 'bg-transparent font-normal text-muted-foreground hover:bg-accent hover:text-foreground'
                }`}
              >
                <FileText />
                <span dir="auto" className="overflow-hidden text-ellipsis whitespace-nowrap">
                  {title(n)}
                </span>
              </Button>
            )
          })}
      </>
    )
  }
  return (
    <>
      <div className="flex shrink-0 items-center">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => filter({ query: '' })}
          className="me-auto h-auto rounded-[5px] border-0 bg-transparent px-[7px] py-[5px] text-start text-[11px] font-[650] text-muted-foreground hover:bg-accent hover:text-foreground ltr:uppercase ltr:tracking-[0.06em] max-[721px]:min-h-[34px]"
        >
          {t('Files')}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          title={t('New folder')}
          aria-label={t('New folder')}
          onClick={() => edit({ id: '', name: '', parentId: '' })}
          className={toolBtn}
        >
          <FolderPlus />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t(closed.size ? 'Expand all' : 'Collapse all')}
          title={t(closed.size ? 'Expand all' : 'Collapse all')}
          onClick={() => filter({ query: '', closed: closed.size ? [] : folders.map((f) => f.id) })}
          className={toolBtn}
        >
          {closed.size ? <ChevronsUpDown /> : <ChevronsDownUp />}
        </Button>
      </div>
      {editing && (
        <form
          className="grid shrink-0 grid-cols-[1fr_auto] gap-1.5"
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
          <Input
            autoFocus
            required
            placeholder={t('Folder name')}
            aria-label={t('Folder name')}
            value={editing.name}
            onChange={(e) => edit({ ...editing, name: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Escape') edit(undefined)
            }}
            className="col-span-full h-auto max-w-full min-w-0 rounded-md border border-solid border-border bg-background px-2.5 py-[7px] text-[13px] text-foreground shadow-none placeholder:text-muted-foreground"
          />
          <select
            aria-label={t('Parent folder')}
            value={editing.parentId ?? ''}
            onChange={(e) => edit({ ...editing, parentId: e.target.value })}
            className="col-span-full max-w-full min-w-0 rounded-md border border-solid border-border bg-background px-2.5 py-[7px] text-[13px] text-foreground"
          >
            <option value="" className="bg-background text-foreground">
              {t('Root')}
            </option>
            {folders
              .filter((f) => !ancestors(folders, f.id).some((a) => a.id === editing.id))
              .map((f) => (
                <option key={f.id} value={f.id} className="bg-background text-foreground">
                  {folderPath(folders, f.id)}
                </option>
              ))}
          </select>
          <Button
            type="submit"
            variant="secondary"
            size="sm"
            className="h-auto justify-center rounded-[5px] border-0 bg-accent px-[7px] py-[5px] text-[13px] font-medium text-foreground shadow-none hover:bg-accent/80 max-[721px]:min-h-[34px]"
          >
            {t('Save')}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t('Cancel folder')}
            onClick={() => edit(undefined)}
            className="h-auto w-auto min-w-[30px] justify-center rounded-[5px] border-0 bg-accent px-[7px] py-[5px] text-muted-foreground hover:bg-accent/80 hover:text-foreground max-[721px]:min-h-[34px] [&_svg]:size-4"
          >
            <X />
          </Button>
        </form>
      )}
      <nav className={`${s.tree} min-h-[100px] flex-1 overflow-auto`} aria-label={t('Files')}>
        {branch()}
        {!visible.length && searching && (
          <p className="m-0 px-[7px] py-2 text-[13px] text-muted-foreground">{t('No matching notes')}</p>
        )}
      </nav>
      {tags.length > 0 && (
        <div className="flex max-h-[24%] shrink-0 flex-wrap items-center gap-1 overflow-auto border-0 border-t border-solid border-border pt-2.5">
          <strong className="me-auto w-full px-1.5 text-[11px] font-[650] text-muted-foreground ltr:uppercase ltr:tracking-[0.06em]">
            {t('Tags')}
          </strong>
          {tags.map((tag) => {
            const pressed = scope.tag === tag
            return (
              <Button
                key={tag}
                variant={pressed ? 'secondary' : 'ghost'}
                size="sm"
                aria-pressed={pressed}
                onClick={() => filter({ ...scope, tag: pressed ? undefined : tag })}
                className={`h-auto max-w-full justify-start whitespace-normal wrap-anywhere rounded-[5px] border-0 px-[7px] py-[5px] text-start text-xs shadow-none max-[721px]:min-h-[34px] ${
                  pressed
                    ? 'bg-accent-soft font-[550] text-primary hover:bg-accent-soft hover:text-primary'
                    : 'bg-accent font-normal text-muted-foreground hover:bg-accent hover:text-foreground'
                }`}
              >
                #{tag}
              </Button>
            )
          })}
        </div>
      )}
    </>
  )
}

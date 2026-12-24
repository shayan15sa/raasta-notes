import { useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronUp, FolderOpen, FileText, Database, RefreshCw, X, Plus } from 'lucide-react'
import { home, bookmarks, remember, type Bookmark } from './storage/registry'
import { useT } from './i18n'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'

export function WorkspaceMenu({
  current,
  activate,
  refresh,
  action,
}: {
  current: Bookmark
  activate: (item: Bookmark) => Promise<void>
  refresh: () => Promise<void>
  action?: ReactNode
}) {
  const t = useT()
  const entries = useLiveQuery(() => bookmarks.toArray()) ?? []
  const [expanded, toggle] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function run(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await action()
      toggle(false)
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError'))
        setError(e instanceof Error ? t(e.message) : t('Could not complete the action.'))
    } finally {
      setBusy(false)
    }
  }
  const alternatives = [home, ...entries].filter((item) => item.id !== current.id)
  const row =
    'h-auto w-full min-w-0 justify-start gap-[7px] rounded-[5px] border-0 bg-transparent px-[7px] py-[5px] text-start text-[13px] font-normal text-muted-foreground hover:bg-accent hover:text-foreground max-[721px]:min-h-[34px] [&_svg]:stroke-[1.7]'
  return (
    <Collapsible
      open={expanded}
      onOpenChange={toggle}
      className="flex min-w-0 shrink-0 flex-col-reverse border-t border-border pt-1 text-[13px]"
    >
      <div className="flex items-center gap-1">
        <CollapsibleTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="group h-9 min-w-0 flex-1 justify-start gap-2 rounded-md px-2 text-[13px] text-sidebar-foreground hover:bg-accent data-[state=open]:bg-accent has-[>svg]:px-2"
            aria-label={t('Workspaces')}
            title={t('Workspaces')}
          >
            <span className="grid size-6 shrink-0 place-items-center rounded-md bg-accent-soft text-primary [&_svg]:size-3.5">
              {current.handle?.kind === 'file' ? (
                <FileText />
              ) : current.handle ? (
                <FolderOpen />
              ) : (
                <Database />
              )}
            </span>
            <span className="flex-1 truncate text-start">
              {current.id === home.id ? t('Browser') : current.name}
            </span>
            <ChevronUp className="size-3.5 text-muted-foreground transition-transform duration-150 group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
          </Button>
        </CollapsibleTrigger>
        {(current.handle || action) && (
          <Separator
            orientation="vertical"
            className="mx-0.5 shrink-0 self-center data-[orientation=vertical]:h-5"
          />
        )}
        {current.handle && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('Refresh from disk')}
            title={t('Refresh from disk')}
            onClick={() => run(refresh)}
            className="h-9 w-9 shrink-0 rounded-md text-muted-foreground hover:bg-accent hover:text-foreground [&_svg]:size-4 [&_svg]:stroke-[1.7]"
          >
            <RefreshCw />
          </Button>
        )}
        {action}
      </div>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      <CollapsibleContent className="min-w-0">
        <fieldset
          disabled={busy}
          className="mb-1.5 max-h-[42dvh] min-w-0 overflow-x-hidden overflow-y-auto rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-sm"
        >
          {alternatives.map((item) => (
            <div key={item.id} className="flex items-center">
              <Button
                variant="ghost"
                size="sm"
                className={`${row} flex-1`}
                onClick={() => run(() => activate(item))}
              >
                {item.handle?.kind === 'file' ? (
                  <FileText />
                ) : item.handle ? (
                  <FolderOpen />
                ) : (
                  <Database />
                )}
                <span className="truncate">{item.id === home.id ? t('Browser') : item.name}</span>
              </Button>
              {item.handle && (
                <Button
                  size="icon"
                  variant="ghost"
                  title={t('Forget access')}
                  aria-label={t('Forget access') + ' ' + item.name}
                  onClick={() => bookmarks.delete(item.id)}
                >
                  <X />
                </Button>
              )}
            </div>
          ))}
          {alternatives.length > 0 && <div className="my-1 border-t border-border" />}
          <Button
            variant="ghost"
            size="sm"
            className={row}
            onClick={() =>
              run(async () => {
                const name = prompt(t('Workspace name'))?.trim()
                if (!name) return
                const item = { id: crypto.randomUUID(), name }
                await bookmarks.add(item)
                await activate(item)
              })
            }
          >
            <Plus />
            {t('New browser workspace')}
          </Button>
          {typeof window.showDirectoryPicker === 'function' ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                className={row}
                onClick={() =>
                  run(async () => {
                    const dir = await window.showDirectoryPicker({ mode: 'readwrite' })
                    await activate(await remember(dir))
                  })
                }
              >
                <FolderOpen />
                {t('Open local folder')}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className={row}
                onClick={() =>
                  run(async () => {
                    const [file] = await window.showOpenFilePicker({
                      types: [
                        { description: 'Markdown', accept: { 'text/markdown': ['.md', '.markdown'] } },
                      ],
                      excludeAcceptAllOption: true,
                    })
                    if (!/\.(md|markdown)$/i.test(file.name)) throw new Error('Invalid file')
                    await activate(await remember(file))
                  })
                }
              >
                <FileText />
                {t('Open Markdown file')}
              </Button>
            </>
          ) : (
            <p className="px-2 text-muted-foreground">
              {t('Direct folder access requires a supported desktop browser and HTTPS or localhost.')}
            </p>
          )}
        </fieldset>
      </CollapsibleContent>
    </Collapsible>
  )
}

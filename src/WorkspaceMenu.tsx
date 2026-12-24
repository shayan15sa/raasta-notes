import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronDown, FolderOpen, FileText, Database, RefreshCw, X, Plus } from 'lucide-react'
import { home, bookmarks, remember, type Bookmark } from './storage/registry'
import { useT } from './i18n'
import { Button } from '@/components/ui/button'

export function WorkspaceMenu({
  current,
  activate,
  refresh,
}: {
  current: Bookmark
  activate: (item: Bookmark) => Promise<void>
  refresh: () => Promise<void>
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
  const row =
    'flex w-full min-w-0 items-center gap-2 rounded-md p-2 text-start hover:bg-accent disabled:opacity-50 cursor-pointer'
  return (
    <div className="shrink-0 border-t border-border pt-1 text-[13px] [&_svg]:size-4 [&_svg]:shrink-0">
      <div className="flex items-center">
        <button
          className={row}
          aria-label={t('Workspaces')}
          aria-expanded={expanded}
          onClick={() => toggle(!expanded)}
        >
          {current.handle ? <FolderOpen /> : <Database />}
          <span className="flex-1 truncate">{current.id === home.id ? t('Browser') : current.name}</span>
          <ChevronDown />
        </button>
        {current.handle && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('Refresh from disk')}
            title={t('Refresh from disk')}
            onClick={() => run(refresh)}
          >
            <RefreshCw />
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {expanded && (
        <fieldset disabled={busy} className="max-h-[42dvh] overflow-auto">
          {[home, ...entries].map((item) => (
            <div key={item.id} className="flex items-center">
              <button
                className={row}
                disabled={item.id === current.id}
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
              </button>
              {item.handle && item.id !== current.id && (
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
          <button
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
          </button>
          {typeof window.showDirectoryPicker === 'function' ? (
            <>
              <button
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
              </button>
              <button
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
              </button>
            </>
          ) : (
            <p className="px-2 text-muted-foreground">
              {t('Direct folder access requires a supported desktop browser and HTTPS or localhost.')}
            </p>
          )}
        </fieldset>
      )}
    </div>
  )
}

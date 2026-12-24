import { useContext, useEffect, useState } from 'react'
import { LiveAccess } from './Collaboration'
import { Copy, Link2, RefreshCw, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { LanguageContext, useT } from './i18n'
import { Preferences } from './Settings'
import { shareDate, shareLink, type ShareSummary } from './sharing'
import { api } from './storage/api'
import type { CloudConnection } from './storage/cloud'

const copy = {
  en: {
    trigger: 'Share notes',
    title: 'Share note',
    description:
      'Anyone with the link can read the published snapshot. Publish again to include edits at the same link. Deleting a note leaves its link active until you revoke it here.',
    publish: 'Publish snapshot',
    republish: 'Republish snapshot',
    noNote: 'Open a note to publish a snapshot.',
    links: 'Published links',
    refresh: 'Refresh links',
    loading: 'Loading published links…',
    empty: 'No snapshots have been published.',
    link: 'Share link',
    copy: 'Copy link',
    revoke: 'Revoke link',
    copied: 'Link copied.',
    manualCopy: 'Copy the selected link using your device’s copy command.',
    published: 'Snapshot published.',
    revoked: 'Link revoked.',
    close: 'Close',
  },
  fa: {
    trigger: 'اشتراک‌گذاری یادداشت‌ها',
    title: 'اشتراک‌گذاری یادداشت',
    description:
      'هرکس پیوند را داشته باشد می‌تواند نسخهٔ منتشرشده را بخواند. برای نمایش ویرایش‌ها در همان پیوند، دوباره منتشر کنید. پس از حذف یادداشت، پیوند تا زمانی که آن را در اینجا لغو کنید فعال می‌ماند.',
    publish: 'انتشار نسخه',
    republish: 'انتشار دوبارهٔ نسخه',
    noNote: 'برای انتشار یک نسخه، یادداشتی را باز کنید.',
    links: 'پیوندهای منتشرشده',
    refresh: 'تازه‌سازی پیوندها',
    loading: 'در حال بارگیری پیوندهای منتشرشده…',
    empty: 'هنوز نسخه‌ای منتشر نشده است.',
    link: 'پیوند اشتراک‌گذاری',
    copy: 'کپی پیوند',
    revoke: 'لغو پیوند',
    copied: 'پیوند کپی شد.',
    manualCopy: 'پیوند انتخاب‌شده را با فرمان کپی دستگاهتان کپی کنید.',
    published: 'نسخه منتشر شد.',
    revoked: 'پیوند لغو شد.',
    close: 'بستن',
  },
}

type Props = {
  cloud: CloudConnection
  note: { id: string; title: string; content: string } | null
}

export function ShareDialog({ cloud, note }: Props) {
  if (!cloud.workspaceId) return null
  return (
    <ShareManager
      key={JSON.stringify([cloud.url, cloud.workspaceId, cloud.userId])}
      cloud={cloud}
      workspaceId={cloud.workspaceId}
      note={note}
    />
  )
}

function ShareManager({ cloud, workspaceId, note }: Props & { workspaceId: string }) {
  const language = useContext(LanguageContext)
  const { dir } = useContext(Preferences)
  const labels = copy[language]
  const t = useT()
  const [open, setOpen] = useState(false)
  const [shares, setShares] = useState<ShareSummary[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [mutating, setMutating] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState<'published' | 'revoked' | 'copied' | 'manualCopy' | null>(
    null,
  )
  const path = `/api/workspaces/${encodeURIComponent(workspaceId)}/shares`
  const { url, key: token } = cloud

  useEffect(() => {
    if (!open) return
    let active = true
    setLoading(true)
    setError('')
    api<{ shares: ShareSummary[] }>(url, path, { token })
      .then(
        ({ shares }) => {
          if (active) setShares(shares)
        },
        (error: Error) => {
          if (active) setError(error.message)
        },
      )
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [open, refresh, url, token, path])

  function onOpenChange(next: boolean) {
    if (mutating) return
    if (next) {
      setShares(null)
      setLoading(true)
      setError('')
      setNotice(null)
    }
    setOpen(next)
  }

  async function mutate(action: () => Promise<void>, success: 'published' | 'revoked') {
    setMutating(true)
    setNotice(null)
    setError('')
    try {
      await action()
      setNotice(success)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not complete the action.')
    } finally {
      setMutating(false)
    }
  }

  async function publish(activeNote: NonNullable<Props['note']>) {
    await mutate(async () => {
      const { share } = await api<{ share: ShareSummary }>(
        url,
        `${path}/${encodeURIComponent(activeNote.id)}`,
        { token, method: 'PUT', body: { title: activeNote.title, content: activeNote.content } },
      )
      setShares((current) => [
        share,
        ...(current ?? []).filter((item) => item.noteId !== share.noteId),
      ])
    }, 'published')
  }

  async function revoke(noteId: string) {
    await mutate(async () => {
      await api<{ ok: true }>(url, `${path}/${encodeURIComponent(noteId)}`, {
        token,
        method: 'DELETE',
      })
      setShares((current) => current?.filter((item) => item.noteId !== noteId) ?? null)
    }, 'revoked')
  }

  const published = note && shares?.some((share) => share.noteId === note.id)
  const busy = loading || mutating

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={labels.trigger}
          title={labels.trigger}
          className="size-[30px] border-0 [&_svg]:size-[15px] [&_svg]:stroke-[1.75]"
          data-testid="share-trigger"
        >
          <Link2 aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent
        data-testid="share-dialog"
        showCloseButton={false}
        dir={dir}
        lang={language}
        className="max-h-[85dvh] gap-4 overflow-y-auto"
      >
        <DialogClose asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={labels.close}
            disabled={mutating}
            className="absolute end-3 top-3 border-0"
          >
            <X aria-hidden="true" />
          </Button>
        </DialogClose>
        <DialogHeader className="pe-9">
          <DialogTitle>{labels.title}</DialogTitle>
          <DialogDescription className="sr-only">{labels.trigger}</DialogDescription>
        </DialogHeader>

        {note && <LiveAccess key={note.id} cloud={cloud} note={note} />}
        <p className="text-xs leading-relaxed text-muted-foreground">{labels.description}</p>
        {note ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted px-3 py-2.5">
            <bdi className="min-w-0 flex-1 truncate font-medium" title={note.title}>
              {note.title.trim() || t('Untitled')}
            </bdi>
            <Button
              type="button"
              size="sm"
              disabled={busy || !shares}
              data-testid="share-publish"
              onClick={() => void publish(note)}
            >
              {published ? labels.republish : labels.publish}
            </Button>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">{labels.noNote}</p>
        )}

        <section aria-label={labels.links} aria-busy={busy} className="grid gap-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">{labels.links}</h3>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              data-testid="share-refresh"
              onClick={() => {
                setNotice(null)
                setLoading(true)
                setRefresh((value) => value + 1)
              }}
            >
              <RefreshCw aria-hidden="true" />
              {labels.refresh}
            </Button>
          </div>
          {loading && !shares && (
            <p role="status" className="text-xs text-muted-foreground">
              {labels.loading}
            </p>
          )}
          {!loading && shares?.length === 0 && (
            <p className="text-xs text-muted-foreground">{labels.empty}</p>
          )}
          {!!shares?.length && (
            <ul className="grid gap-2">
              {shares.map((share) => (
                <li
                  key={share.noteId}
                  data-testid="share-row"
                  data-note-id={share.noteId}
                  className="grid min-w-0 gap-2 rounded-lg border border-border p-3"
                >
                  <div className="grid min-w-0 gap-0.5">
                    <bdi className="truncate text-start font-medium" title={share.title}>
                      {share.title.trim() || t('Untitled')}
                    </bdi>
                    <time dateTime={share.updatedAt} className="text-xs text-muted-foreground">
                      {shareDate(share.updatedAt, language)}
                    </time>
                  </div>
                  <Input
                    type="text"
                    dir="ltr"
                    readOnly
                    aria-label={labels.link}
                    data-testid="share-link"
                    value={shareLink(window.location, url, share.token)}
                    onFocus={(event) => event.currentTarget.select()}
                    className="h-8 font-mono text-xs"
                  />
                  <div className="flex flex-wrap gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      data-testid="share-copy"
                      onClick={async (event) => {
                        const input = event.currentTarget.closest('li')?.querySelector('input')
                        if (!input) return
                        try {
                          await navigator.clipboard.writeText(input.value)
                          setNotice('copied')
                        } catch {
                          input.focus()
                          input.select()
                          setNotice('manualCopy')
                        }
                      }}
                    >
                      <Copy aria-hidden="true" />
                      {labels.copy}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      data-testid="share-revoke"
                      className="text-destructive hover:text-destructive"
                      onClick={() => void revoke(share.noteId)}
                    >
                      {labels.revoke}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {t(error)}
          </p>
        )}
        {notice && (
          <p role="status" className="text-xs text-muted-foreground">
            {labels[notice]}
          </p>
        )}
      </DialogContent>
    </Dialog>
  )
}

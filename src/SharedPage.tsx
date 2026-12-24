import { useContext, useEffect, useState } from 'react'
import { BookOpen, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { LanguageContext, useT } from './i18n'
import { SharedMarkdown } from './SharedMarkdown'
import { parseShareLink, shareDate, type SharedSnapshot } from './sharing'
import { api, ApiError } from './storage/api'

const copy = {
  en: {
    snapshot: 'Shared snapshot',
    refresh: 'Refresh snapshot',
    loading: 'Loading shared snapshot…',
    invalid: 'This share link is invalid.',
    missing: 'This shared snapshot is no longer available.',
    failure: 'Could not load the shared snapshot.',
  },
  fa: {
    snapshot: 'نسخهٔ اشتراک‌گذاری‌شده',
    refresh: 'تازه‌سازی نسخه',
    loading: 'در حال بارگیری نسخهٔ اشتراک‌گذاری‌شده…',
    invalid: 'این پیوند اشتراک‌گذاری نامعتبر است.',
    missing: 'این نسخهٔ اشتراک‌گذاری‌شده دیگر در دسترس نیست.',
    failure: 'بارگیری نسخهٔ اشتراک‌گذاری‌شده ممکن نشد.',
  },
}

export function SharedPage() {
  const [hash, setHash] = useState(() => window.location.hash)
  useEffect(() => {
    const update = () => setHash(window.location.hash)
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  return <SnapshotPage key={hash} hash={hash} />
}

type LoadState =
  | { kind: 'loading' }
  | { kind: 'ready'; snapshot: SharedSnapshot }
  | { kind: 'invalid' | 'missing' | 'failure' }

function isSnapshot(value: unknown): value is SharedSnapshot {
  return (
    value !== null &&
    typeof value === 'object' &&
    'title' in value &&
    typeof value.title === 'string' &&
    'content' in value &&
    typeof value.content === 'string' &&
    'updatedAt' in value &&
    typeof value.updatedAt === 'string' &&
    Number.isFinite(Date.parse(value.updatedAt))
  )
}

function SnapshotPage({ hash }: { hash: string }) {
  const language = useContext(LanguageContext)
  const labels = copy[language]
  const t = useT()
  const link = parseShareLink(hash)
  const server = link?.server
  const token = link?.token
  const [version, setVersion] = useState(0)
  const [load, setLoad] = useState<LoadState>({ kind: link ? 'loading' : 'invalid' })

  useEffect(() => {
    if (!server || !token) return
    let active = true
    api<unknown>(server, `/api/shared/${token}`).then(
      (snapshot) => {
        if (active)
          setLoad(isSnapshot(snapshot) ? { kind: 'ready', snapshot } : { kind: 'failure' })
      },
      (error: unknown) => {
        if (!active) return
        setLoad({
          kind:
            error instanceof ApiError && [404, 410].includes(error.status) ? 'missing' : 'failure',
        })
      },
    )
    return () => {
      active = false
    }
  }, [server, token, version])

  return (
    <main data-testid="shared-page" className="min-h-dvh bg-background font-sans text-foreground">
      <header className="border-b border-border bg-muted/40">
        <div className="mx-auto flex min-h-14 max-w-[780px] items-center justify-between gap-3 px-5 sm:px-8">
          <div className="flex min-w-0 items-center gap-2 text-sm font-medium">
            <BookOpen className="size-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate">{t('Raasta Notes')}</span>
          </div>
          {link && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={load.kind === 'loading'}
              data-testid="shared-refresh"
              onClick={() => {
                setLoad({ kind: 'loading' })
                setVersion((value) => value + 1)
              }}
            >
              <RefreshCw aria-hidden="true" />
              {labels.refresh}
            </Button>
          )}
        </div>
      </header>

      <div className="mx-auto max-w-[780px] px-5 pt-9 pb-16 sm:px-8 sm:pt-14">
        {load.kind === 'ready' ? (
          <article
            data-testid="shared-snapshot"
            aria-labelledby="shared-title"
            className="min-w-0 [overflow-wrap:anywhere] [--rst-accent:var(--green)] [--rst-bg:var(--canvas)] [--rst-border:var(--line)] [--rst-code-bg:var(--code-bg)] [--rst-fg:var(--ink)] [--rst-fg-muted:var(--ink-muted)] [--rst-font-sans:var(--family,system-ui)] [--rst-line-height:1.85] [--rst-pad-inline:0px] [--rst-surface:var(--surface)] [--rst-surface-2:var(--hover)]"
          >
            <div className="mb-6 border-b border-border pb-6">
              <p className="mb-2 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs text-muted-foreground">
                <span className="font-medium text-primary">{labels.snapshot}</span>
                <span aria-hidden="true">·</span>
                <time dateTime={load.snapshot.updatedAt}>
                  {shareDate(load.snapshot.updatedAt, language)}
                </time>
              </p>
              <h1
                id="shared-title"
                dir="auto"
                data-testid="shared-title"
                className="text-[clamp(1.75rem,4vw,2.5rem)] leading-tight font-semibold text-pretty"
              >
                {load.snapshot.title.trim() || t('Untitled')}
              </h1>
            </div>
            <SharedMarkdown content={load.snapshot.content} language={language} />
          </article>
        ) : load.kind === 'loading' ? (
          <p role="status" className="text-sm text-muted-foreground">
            {labels.loading}
          </p>
        ) : (
          <h1 role="alert" data-testid="shared-error" className="text-lg font-medium">
            {labels[load.kind]}
          </h1>
        )}
      </div>
    </main>
  )
}

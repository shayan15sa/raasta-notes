import { lazy, Suspense, useEffect, useState } from 'react'
import { RefreshCw, Users, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useT } from './i18n'
import { api } from './storage/api'
import type { CloudConnection } from './storage/cloud'

const LiveEditor = lazy(() => import('./LiveEditor'))

type Role = 'viewer' | 'editor'
type Collaborator = { email: string; role: Role }
type Invitation = { title: string; workspaceId: string; noteId: string; role: Role; owner: string }
export type Room = {
  url: string
  token: string
  workspaceId: string
  noteId: string
  title: string
}

function RoleSelect({
  label,
  value,
  disabled,
  change,
}: {
  label: string
  value: Role
  disabled: boolean
  change: (role: Role) => void
}) {
  const t = useT()
  return (
    <select
      aria-label={label}
      value={value}
      disabled={disabled}
      className="h-8 rounded-md border border-border bg-background px-2 text-xs"
      onChange={(event) => change(event.target.value as Role)}
    >
      <option value="viewer">{t('Viewer')}</option>
      <option value="editor">{t('Editor')}</option>
    </select>
  )
}

export function LiveAccess({
  cloud,
  note,
}: {
  cloud: CloudConnection
  note: { id: string; title: string }
}) {
  const t = useT()
  const [members, setMembers] = useState<Collaborator[]>([])
  const [role, setRole] = useState<Role>('viewer')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)
  const [open, setOpen] = useState(false)
  const { url, key: token, workspaceId } = cloud
  const path = '/api/workspaces/' + workspaceId + '/notes/' + note.id + '/collaborators'
  type Result = { collaborators: Collaborator[] }

  useEffect(() => {
    let active = true
    api<Result>(url, path, { token })
      .then((data) => {
        if (active) setMembers(data.collaborators)
      })
      .catch((e) => {
        if (active) setError(e.message)
      })
      .finally(() => {
        if (active) setBusy(false)
      })
    return () => {
      active = false
    }
  }, [url, token, path])

  async function update(email: string, role: Role | 'remove') {
    setError('')
    setBusy(true)
    try {
      const result = await api<Result>(url, path, { token, method: 'PUT', body: { email, role } })
      setMembers(result.collaborators)
      return true
    } catch (e) {
      setError((e as Error).message)
      return false
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="grid gap-2.5 border-b border-border pb-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-semibold">
          <Users className="size-4" />
          {t('Live collaboration')}
        </h3>
        <Button size="sm" onClick={() => setOpen(true)}>
          {t('Open live editor')}
        </Button>
      </div>
      <bdi className="truncate text-sm font-medium">{note.title || t('Untitled')}</bdi>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {t(
          'Invite an existing account to this note only. Check the address with the person first. Emails are unverified.',
        )}
      </p>
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={async (event) => {
          event.preventDefault()
          const form = event.currentTarget
          const email = String(new FormData(form).get('email')).trim()
          if (await update(email, role)) form.reset()
        }}
      >
        <Input
          type="email"
          name="email"
          aria-label={t('Collaborator email')}
          placeholder={t('Email')}
          className="h-8 min-w-32 flex-1"
          dir="ltr"
          autoComplete="off"
          maxLength={254}
          required
          disabled={busy}
        />
        <RoleSelect label={t('Access level')} disabled={busy} value={role} change={setRole} />
        <Button type="submit" size="sm" variant="outline" disabled={busy}>
          {t('Invite')}
        </Button>
      </form>
      {members.map(({ email, role }) => (
        <div key={email} className="flex items-center gap-2">
          <bdi className="min-w-0 flex-1 truncate text-sm" title={email}>
            {email}
          </bdi>
          <RoleSelect
            label={t('Access level') + ' ' + email}
            value={role}
            disabled={busy}
            change={(next) => void update(email, next)}
          />
          <Button
            size="icon-sm"
            variant="ghost"
            title={t('Remove access')}
            aria-label={t('Remove access') + ' ' + email}
            disabled={busy}
            onClick={() => void update(email, 'remove')}
          >
            <X />
          </Button>
        </div>
      ))}
      {members.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {t('Invitations appear under Cloud account → Shared with me.')}
        </p>
      )}
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {t(error)}
        </p>
      )}
      {open && workspaceId && (
        <Suspense fallback={<p>{t('Connecting…')}</p>}>
          <LiveEditor
            room={{ url, token, workspaceId, noteId: note.id, title: note.title }}
            close={() => setOpen(false)}
          />
        </Suspense>
      )}
    </section>
  )
}

export function SharedWithMe({ url, token }: { url: string; token: string }) {
  const t = useT()
  const [items, setItems] = useState<Invitation[]>([])
  const [active, setActive] = useState<Invitation>()
  const [refresh, reload] = useState(0)
  const [error, setError] = useState('')
  useEffect(() => {
    let current = true
    setError('')
    api<{ notes: Invitation[] }>(url, '/api/shared-with-me', { token })
      .then((result) => {
        if (current) setItems(result.notes)
      })
      .catch((e) => {
        if (current && navigator.onLine) setError(e.message)
      })
    return () => {
      current = false
    }
  }, [url, token, refresh])
  return (
    <section className="grid gap-1 border-t border-border pt-2">
      <div className="flex items-center justify-between">
        <h3 className="font-medium">{t('Shared with me')}</h3>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t('Refresh invitations')}
          onClick={() => reload((n) => n + 1)}
        >
          <RefreshCw />
        </Button>
      </div>
      {items.map((item) => (
        <Button
          key={item.workspaceId + item.noteId}
          data-testid="shared-with-me-note"
          variant="outline"
          className="h-auto min-w-0 justify-between py-2 text-start"
          onClick={() => setActive(item)}
        >
          <span className="grid min-w-0">
            <bdi className="truncate">{item.title || t('Untitled')}</bdi>
            <bdi className="truncate text-xs font-normal text-muted-foreground">{item.owner}</bdi>
          </span>
          <span className="text-xs text-muted-foreground">
            {t(item.role === 'viewer' ? 'Viewer' : 'Editor')}
          </span>
        </Button>
      ))}
      {!items.length && (
        <p className="text-xs text-muted-foreground">{t(error || 'No shared notes yet.')}</p>
      )}
      {active && (
        <Suspense fallback={<p>{t('Connecting…')}</p>}>
          <LiveEditor
            room={{ ...active, url, token }}
            close={() => {
              setActive(undefined)
              reload((n) => n + 1)
            }}
          />
        </Suspense>
      )}
    </section>
  )
}

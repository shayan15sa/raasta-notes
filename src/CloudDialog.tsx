import { useEffect, useState } from 'react'
import { SharedWithMe } from './Collaboration'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useT } from './i18n'
import {
  readCloudAccount,
  rejectCloudSession,
  saveCloudAccount,
  type AccountAuth,
  type AccountWorkspace,
} from './storage/account-session'
import { api, ApiError } from './storage/api'
import { home, type Bookmark } from './storage/registry'

const defaultServer = 'ws://localhost:1234'

function syncServer(value: FormDataEntryValue | null, accountMode: boolean) {
  let server: URL
  try {
    server = new URL(String(value))
  } catch {
    throw new Error('Use wss:// or a local ws:// address.')
  }
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(server.hostname)
  if (
    (server.protocol !== 'wss:' && !(local && server.protocol === 'ws:')) ||
    server.username ||
    server.password ||
    server.search ||
    server.hash ||
    (accountMode && server.pathname !== '/')
  )
    throw new Error('Use wss:// or a local ws:// address.')
  return server
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Cannot reach sync server.'
}

function sessionRejected(error: unknown) {
  return error instanceof ApiError && error.status === 401
}

export function CloudDialog({
  mode,
  current,
  close,
  activate,
}: {
  mode: 'key' | 'account'
  current: Bookmark
  close: () => void
  activate: (item: Bookmark) => Promise<boolean>
}) {
  const t = useT()
  const accountMode = mode === 'account'
  const [account, setAccount] = useState(() => (accountMode ? readCloudAccount() : null))
  const [registering, setRegistering] = useState(false)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(!!account)
  const [error, setError] = useState('')
  const [listError, setListError] = useState('')
  const session = account?.session
  const needsLogin = account?.rejected || (!!session && Date.parse(session.expiresAt) <= Date.now())

  useEffect(() => {
    if (!session) return
    if (needsLogin) {
      setLoading(false)
      return
    }
    let cancelled = false
    void api<{ workspaces: AccountWorkspace[] }>(session.url, '/api/workspaces', {
      token: session.token,
    })
      .then(({ workspaces }) => {
        if (cancelled || readCloudAccount()?.session.token !== session.token) return
        const next = { session, workspaces }
        saveCloudAccount(next)
        setAccount(next)
      })
      .catch((failure) => {
        if (cancelled || readCloudAccount()?.session.token !== session.token) return
        if (sessionRejected(failure)) setAccount(rejectCloudSession(session))
        else setListError(errorMessage(failure))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [session, needsLogin])

  async function run(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  async function logOut() {
    if (!session) return
    if (current.cloud && !(await activate(home))) return
    saveCloudAccount(null)
    setAccount(null)
    close()
    try {
      await api(session.url, '/api/logout', { method: 'POST', token: session.token })
    } catch (failure) {
      if (!sessionRejected(failure))
        toast.error(t('Signed out of this tab. The server could not end the session.'))
    }
  }

  async function openWorkspace(workspace: AccountWorkspace) {
    if (!session) return
    if (Date.parse(session.expiresAt) <= Date.now()) {
      setAccount(rejectCloudSession(session))
      return
    }
    const cloud = {
      url: session.url,
      key: session.token,
      userId: session.user.id,
      workspaceId: workspace.id,
    }
    const { cloudId } = await import('./storage/cloud')
    if (await activate({ id: await cloudId(cloud), name: workspace.name, cloud })) close()
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) close()
      }}
    >
      <DialogContent
        className="max-h-[calc(100dvh-1.5rem)] max-w-sm gap-4 overflow-y-auto"
        data-testid={accountMode ? 'cloud-account-dialog' : 'cloud-key-dialog'}
      >
        <DialogHeader className="pe-7">
          <DialogTitle>
            {t(account ? 'Cloud workspaces' : accountMode ? 'Cloud account' : 'Open cloud workspace')}
          </DialogTitle>
          <DialogDescription>
            {account ? (
              <bdi>{account.session.user.email}</bdi>
            ) : accountMode ? (
              t('Sign in to sync your private workspaces.')
            ) : (
              t('Everyone with the key can edit all notes in this workspace. A copy stays on this device.')
            )}
          </DialogDescription>
        </DialogHeader>
        {account ? (
          <>
            {needsLogin ? (
              <p role="alert" className="text-sm text-destructive">
                {t('Your session expired. Log out and sign in again.')}
              </p>
            ) : (
              <>
                {loading ? (
                  <p role="status" className="text-muted-foreground">
                    {t('Loading workspaces…')}
                  </p>
                ) : listError ? (
                  <p role="status" className="text-muted-foreground">
                    {t(listError)}
                  </p>
                ) : !account.workspaces.length ? (
                  <p className="text-muted-foreground">{t('No cloud workspaces yet.')}</p>
                ) : null}
                {account.workspaces.length > 0 && (
                  <ul
                    className="grid max-h-[34dvh] gap-1 overflow-y-auto"
                    aria-label={t('Cloud workspaces')}
                  >
                    {account.workspaces.map((workspace) => (
                      <li key={workspace.id}>
                        <Button
                          type="button"
                          variant="outline"
                          className="w-full justify-start"
                          data-testid="cloud-workspace-open"
                          disabled={busy || loading || current.cloud?.workspaceId === workspace.id}
                          onClick={() => void run(() => openWorkspace(workspace))}
                        >
                          <bdi className="truncate">{workspace.name}</bdi>
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
                <form
                  className="grid gap-2"
                  onSubmit={(event) => {
                    event.preventDefault()
                    const form = event.currentTarget
                    const name = String(new FormData(form).get('name')).trim()
                    void run(async () => {
                      try {
                        const { workspace } = await api<{ workspace: AccountWorkspace }>(
                          account.session.url,
                          '/api/workspaces',
                          { method: 'POST', token: account.session.token, body: { name } },
                        )
                        const next = { ...account, workspaces: [...account.workspaces, workspace] }
                        saveCloudAccount(next)
                        setAccount(next)
                        setListError('')
                        form.reset()
                      } catch (failure) {
                        if (sessionRejected(failure)) setAccount(rejectCloudSession(account.session))
                        else throw failure
                      }
                    })
                  }}
                >
                  <label className="grid gap-1.5">
                    {t('Workspace name')}
                    <Input
                      required
                      maxLength={240}
                      name="name"
                      dir="auto"
                      disabled={busy || loading}
                    />
                  </label>
                  <Button type="submit" disabled={busy || loading} className="justify-self-start">
                    {t('Create workspace')}
                  </Button>
                </form>
                <SharedWithMe url={account.session.url} token={account.session.token} />
              </>
            )}
            {error && <p role="alert" className="text-sm text-destructive">{t(error)}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={busy} onClick={close}>
                {t('Close')}
              </Button>
              <Button type="button" variant="outline" disabled={busy} onClick={() => void run(logOut)}>
                {t('Log out')}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault()
              const fields = new FormData(event.currentTarget)
              void run(async () => {
                const server = syncServer(fields.get('url'), accountMode)
                if (accountMode) {
                  const auth = await api<AccountAuth>(
                    server.href,
                    registering ? '/api/register' : '/api/login',
                    {
                      method: 'POST',
                      body: {
                        email: String(fields.get('email')).trim(),
                        password: String(fields.get('password')),
                      },
                    },
                  )
                  const next = { session: { ...auth, url: server.href }, workspaces: [] }
                  saveCloudAccount(next)
                  setLoading(true)
                  setAccount(next)
                } else {
                  const cloud = { url: server.href, key: String(fields.get('key')).trim() }
                  const { cloudId } = await import('./storage/cloud')
                  if (await activate({ id: await cloudId(cloud), name: server.host, cloud })) close()
                }
              })
            }}
          >
            <label className="grid gap-1.5">
              {t('Sync server')}
              <Input
                required
                type="url"
                name="url"
                dir="ltr"
                defaultValue={defaultServer}
                disabled={busy}
              />
            </label>
            {accountMode ? (
              <>
                <label className="grid gap-1.5">
                  {t('Email')}
                  <Input
                    required
                    type="email"
                    name="email"
                    dir="ltr"
                    autoComplete="username"
                    maxLength={254}
                    disabled={busy}
                  />
                </label>
                <label className="grid gap-1.5">
                  {t('Password')}
                  <Input
                    required
                    type="password"
                    name="password"
                    dir="ltr"
                    autoComplete={registering ? 'new-password' : 'current-password'}
                    disabled={busy}
                  />
                </label>
              </>
            ) : (
              <label className="grid gap-1.5">
                {t('Workspace key')}
                <Input required type="password" dir="ltr" name="key" autoComplete="off" disabled={busy} />
              </label>
            )}
            {error && <p role="alert" className="text-sm text-destructive">{t(error)}</p>}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  if (accountMode) {
                    setRegistering(!registering)
                    setError('')
                  } else close()
                }}
              >
                {t(accountMode ? (registering ? 'Back to log in' : 'Create account') : 'Cancel')}
              </Button>
              <Button type="submit" disabled={busy}>
                {t(accountMode ? (registering ? 'Register' : 'Log in') : busy ? 'Connecting…' : 'Connect')}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

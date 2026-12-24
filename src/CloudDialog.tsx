import { useState } from 'react'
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
import type { Bookmark } from './storage/registry'

export function CloudDialog({
  close,
  activate,
}: {
  close: () => void
  activate: (item: Bookmark) => Promise<void>
}) {
  const t = useT()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) close()
      }}
    >
      <DialogContent className="max-w-sm gap-4">
        <DialogHeader>
          <DialogTitle>{t('Open cloud workspace')}</DialogTitle>
          <DialogDescription>
            {t(
              'Everyone with the key can edit all notes in this workspace. A copy stays on this device.',
            )}
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={async (event) => {
            event.preventDefault()
            const fields = new FormData(event.currentTarget)
            setBusy(true)
            setError('')
            try {
              const server = new URL(String(fields.get('url')))
              const local = ['127.0.0.1', 'localhost', '[::1]'].includes(server.hostname)
              if (
                (server.protocol !== 'wss:' && !(local && server.protocol === 'ws:')) ||
                server.username ||
                server.password ||
                server.search ||
                server.hash
              )
                throw new Error('Use wss:// or a local ws:// address.')
              const cloud = { url: server.href, key: String(fields.get('key')).trim() }
              const { cloudId } = await import('./storage/cloud')
              await activate({ id: await cloudId(cloud), name: server.host, cloud })
              close()
            } catch (e) {
              setError(t(e instanceof Error ? e.message : 'Cannot reach sync server.'))
            } finally {
              setBusy(false)
            }
          }}
        >
          <label className="grid gap-1.5">
            {t('Sync server')}
            <Input required type="url" name="url" dir="ltr" defaultValue="ws://localhost:1234" />
          </label>
          <label className="grid gap-1.5">
            {t('Workspace key')}
            <Input required type="password" dir="ltr" name="key" autoComplete="off" />
          </label>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={close} disabled={busy}>
              {t('Cancel')}
            </Button>
            <Button disabled={busy}>{t(busy ? 'Connecting…' : 'Connect')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

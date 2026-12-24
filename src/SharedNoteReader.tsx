import { useContext, useEffect, useState } from 'react'
import { HocuspocusProvider } from '@hocuspocus/provider'
import * as Y from 'yjs'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { LanguageContext, useT } from './i18n'
import { SharedMarkdown } from './SharedMarkdown'

type Status = 'Connecting…' | 'Connected' | 'Offline' | 'Access changed'

export default function SharedNoteReader({
  url,
  token,
  workspaceId,
  noteId,
  title,
  close,
}: {
  url: string
  token: string
  workspaceId: string
  noteId: string
  title: string
  close: () => void
}) {
  const language = useContext(LanguageContext)
  const t = useT()
  const [status, setStatus] = useState<Status>('Connecting…')
  const [body, setBody] = useState<string>()

  useEffect(() => {
    // Recheck access on each open. Keep the guest document out of IndexedDB.
    const doc = new Y.Doc()
    const content = doc.getText('content')
    let denied = false
    const render = () => {
      if (!denied) setBody(content.toString())
    }
    function revoke() {
      denied = true
      setStatus('Access changed')
      setBody(undefined)
      client.disconnect()
    }
    const client = new HocuspocusProvider({
      url,
      name: 'live:' + workspaceId + ':' + noteId,
      token,
      document: doc,
      awareness: null,
      onSynced({ state }) {
        if (!state || denied) return
        render()
        setStatus('Connected')
      },
      onAuthenticationFailed: revoke,
      onClose({ event }) {
        if (event.reason === 'Access changed' || event.reason === 'Session expired') revoke()
        else if (!denied) setStatus('Offline')
      },
    })
    content.observe(render)
    const offline = () => {
      if (!denied) setStatus('Offline')
      client.disconnect()
    }
    const online = () => {
      if (!denied) void client.connect()
    }
    window.addEventListener('offline', offline)
    window.addEventListener('online', online)
    if (!navigator.onLine) offline()
    return () => {
      window.removeEventListener('offline', offline)
      window.removeEventListener('online', online)
      content.unobserve(render)
      client.destroy()
      doc.destroy()
    }
  }, [url, token, workspaceId, noteId])

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <DialogContent
        data-testid="shared-reader"
        dir={language === 'fa' ? 'rtl' : 'ltr'}
        className="flex max-h-[90dvh] w-[min(760px,94vw)] flex-col gap-2"
      >
        <DialogTitle className="truncate pe-9">
          <bdi>{title || t('Untitled')}</bdi>
        </DialogTitle>
        <DialogDescription role="status">
          {t('Read only')} · {t(status)}
        </DialogDescription>
        {status === 'Access changed' && (
          <p role="alert">{t('Access changed. Close this note and check Shared with me.')}</p>
        )}
        {body !== undefined && (
          <div className="min-h-0 overflow-auto pt-3">
            <SharedMarkdown content={body} language={language} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

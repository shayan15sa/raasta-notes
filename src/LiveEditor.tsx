import { useContext, useEffect, useRef, useState } from 'react'
import { HocuspocusProvider } from '@hocuspocus/provider'
import { EditorState } from '@codemirror/state'
import { EditorView, keymap, drawSelection } from '@codemirror/view'
import { defaultKeymap } from '@codemirror/commands'
import { markdown } from '@codemirror/lang-markdown'
import { yCollab, yUndoManagerKeymap } from 'y-codemirror.next'
import * as Y from 'yjs'
import { X } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { LanguageContext, useT } from './i18n'
import type { Room } from './Collaboration'
import { SharedMarkdown } from './SharedMarkdown'

type Participant = { clientId: number; user: { name: string; color: string } }
type Status = 'Connecting…' | 'Connected' | 'Offline' | 'Access changed'

function Source({ provider, writable }: { provider: HocuspocusProvider; writable: boolean }) {
  const host = useRef<HTMLDivElement>(null)
  const t = useT()
  useEffect(() => {
    const text = provider.document.getText('content')
    const undo = writable ? new Y.UndoManager(text) : false
    const view = new EditorView({
      parent: host.current!,
      doc: text.toString(),
      extensions: [
        EditorState.readOnly.of(!writable),
        EditorView.editable.of(writable),
        EditorView.contentAttributes.of({
          'aria-label': t('Live Markdown'),
          'aria-readonly': String(!writable),
        }),
        markdown(),
        drawSelection(),
        EditorView.lineWrapping,
        keymap.of(writable ? [...yUndoManagerKeymap, ...defaultKeymap] : defaultKeymap),
        yCollab(text, provider.awareness, { undoManager: undo }),
        EditorView.theme({
          '&': { height: '100%', color: 'var(--ink)', backgroundColor: 'var(--canvas)' },
          '&.cm-focused': { outline: 'none' },
          '.cm-scroller': { fontFamily: 'var(--font-mono)', lineHeight: '1.85', overflow: 'auto' },
          '.cm-content': { padding: '20px 16px', caretColor: 'var(--green)' },
          '.cm-line': { unicodeBidi: 'plaintext', textAlign: 'start' },
          '.cm-cursor': { borderLeftColor: 'var(--ink)' },
          '.cm-ySelectionInfo': { fontSize: '11px', borderRadius: '3px' },
        }),
      ],
    })
    return () => {
      view.destroy()
      if (undo) undo.destroy()
    }
  }, [provider, writable, t])
  return (
    <div
      dir="ltr"
      ref={host}
      className="min-h-0 flex-1 overflow-hidden text-[15px]"
      data-testid="live-source"
    />
  )
}

export default function LiveEditor({ room, close }: { room: Room; close: () => void }) {
  const t = useT()
  const language = useContext(LanguageContext)
  const [provider, setProvider] = useState<HocuspocusProvider>()
  const [status, setStatus] = useState<Status>('Connecting…')
  const [pending, setPending] = useState(false)
  const [viewer, setViewer] = useState(true)
  const [peers, setPeers] = useState<Participant[]>([])
  const [body, setBody] = useState('')
  const [preview, setPreview] = useState(false)
  const { url, token, workspaceId, noteId } = room

  useEffect(() => {
    // Guest documents are kept in memory only. Reopening always checks
    // current access and starts with a fresh server-authorized document.
    const doc = new Y.Doc()
    const content = doc.getText('content')
    const render = () => setBody(content.toString())
    content.observe(render)
    let denied = false
    function revoke() {
      denied = true
      setStatus('Access changed')
      setPeers([])
      client.disconnect()
    }
    const client = new HocuspocusProvider({
      url,
      name: 'live:' + workspaceId + ':' + noteId,
      token,
      document: doc,
      onAuthenticated({ scope }) {
        setViewer(scope !== 'read-write')
      },
      onSynced({ state }) {
        if (!state || denied) return
        // A peer may have removed our previous presence on disconnect.
        // Advance the awareness clock so it accepts us again immediately.
        client.setAwarenessField('user', {})
        render()
        setStatus('Connected')
        setProvider(client)
      },
      onUnsyncedChanges({ number }) {
        setPending(number > 0)
      },
      onAwarenessChange({ states }) {
        setPeers(states.filter((p) => p.clientId !== doc.clientID && p.user?.name) as Participant[])
      },
      onAuthenticationFailed: revoke,
      onClose({ event }) {
        if (event.reason === 'Access changed' || event.reason === 'Session expired') revoke()
        else if (!denied) setStatus('Offline')
      },
    })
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

  function leave() {
    if (
      provider &&
      !viewer &&
      provider.hasUnsyncedChanges &&
      !confirm(t('Some live edits have not synced. Leave and discard them?'))
    )
      return
    close()
  }
  const connected = status === 'Connected'
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) leave()
      }}
    >
      <DialogContent
        data-testid="live-room"
        showCloseButton={false}
        dir={language === 'fa' ? 'rtl' : 'ltr'}
        className="flex h-[min(90dvh,960px)] w-[min(1160px,96vw)] flex-col gap-0 overflow-hidden p-0"
      >
        <header className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3">
          <div className="min-w-0 flex-1">
            <DialogTitle className="truncate text-base">
              <bdi>{room.title || t('Untitled')}</bdi>
            </DialogTitle>
            <DialogDescription role="status" className="mt-1 text-xs">
              {t(connected && pending ? 'Syncing…' : status)}
              {provider && <> · {t(viewer ? 'Viewer' : 'Editor')}</>}
            </DialogDescription>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="md:hidden"
            onClick={() => setPreview(!preview)}
          >
            {t(preview ? 'Markdown' : 'Preview')}
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={t('Leave live session')}
            onClick={leave}
          >
            <X />
          </Button>
        </header>
        <div
          className="flex min-h-10 shrink-0 items-center gap-3 overflow-x-auto border-b border-border px-4 text-xs whitespace-nowrap text-muted-foreground"
          data-testid="live-presence"
        >
          <span>{t('You')}</span>
          {connected &&
            peers.map(({ clientId, user }) => (
              <span className="inline-flex items-center gap-1.5" key={clientId}>
                <span className="size-2 rounded-full" style={{ backgroundColor: user.color }} />
                <bdi>{user.name}</bdi>
              </span>
            ))}
        </div>
        {!connected && (
          <p role="alert" className="bg-muted px-4 py-2 text-sm">
            {t(
              status === 'Access changed'
                ? 'Access changed. Close this session and reopen the note if you still have access.'
                : status === 'Offline'
                  ? 'Connection lost. Editing will resume when you reconnect.'
                  : 'Connecting…',
            )}
          </p>
        )}
        {provider && (
          <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-2">
            <section
              className={preview ? 'hidden min-h-0 md:flex md:flex-col' : 'flex min-h-0 flex-col'}
            >
              <h3 className="px-4 pt-3 text-xs font-medium text-muted-foreground">
                {t('Markdown')}
              </h3>
              <Source provider={provider} writable={connected && !viewer} />
            </section>
            <section
              className={
                (preview ? 'block' : 'hidden md:block') +
                ' min-h-0 overflow-auto border-s border-border bg-muted/25 px-5 pt-3 pb-10'
              }
            >
              <h3 className="mb-4 text-xs font-medium text-muted-foreground">{t('Preview')}</h3>
              <SharedMarkdown content={body} language={language} />
            </section>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

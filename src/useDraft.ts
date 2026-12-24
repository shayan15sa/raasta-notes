import { useCallback, useEffect, useRef, useState } from 'react'
import type { Save, LiveEditor } from './storage/store'
import { type Note } from './db'

export type DraftStatus = 'saved' | 'saving' | 'error' | 'conflict'

export interface UseDraftResult {
  title: string
  setTitle: (v: string) => void
  setContent: (v: string) => void
  status: DraftStatus
  flush: () => Promise<boolean>
  getContent: () => string
}

const DEBOUNCE_MS = 500
const MAX_WAIT_MS = 2000

export function useDraft(note: Note, save: Save | LiveEditor): UseDraftResult {
  const [title, setTitleState] = useState(note.title)
  const [status, setStatusState] = useState<DraftStatus>('saved')

  const noteIdRef = useRef(note.id)
  const titleRef = useRef(note.title)
  const contentRef = useRef(note.content)
  const revisionRef = useRef(note.revision)
  const savedRef = useRef({ title: note.title, content: note.content })

  const editSeqRef = useRef(0)
  const savedSeqRef = useRef(0)
  const conflictRef = useRef(false)
  const statusRef = useRef<DraftStatus>('saved')
  const inFlightRef = useRef<Promise<boolean> | null>(null)
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const maxWaitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mountedRef = useRef(true)

  const updateStatus = useCallback((next: DraftStatus) => {
    if (statusRef.current === next) return
    statusRef.current = next
    if (mountedRef.current) setStatusState(next)
  }, [])

  const clearTimers = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current)
      debounceTimerRef.current = null
    }
    if (maxWaitTimerRef.current !== null) {
      clearTimeout(maxWaitTimerRef.current)
      maxWaitTimerRef.current = null
    }
  }, [])

  const drain = useCallback(
    async (onDone: () => void): Promise<boolean> => {
      try {
        if (typeof save !== 'function') return !conflictRef.current
        while (savedSeqRef.current < editSeqRef.current) {
          clearTimers()
          if (conflictRef.current) {
            updateStatus('conflict')
            return false
          }

          const snapshot = {
            title: titleRef.current,
            content: contentRef.current,
            seq: editSeqRef.current,
          }

          if (
            snapshot.title === savedRef.current.title &&
            snapshot.content === savedRef.current.content
          ) {
            savedSeqRef.current = snapshot.seq
            continue
          }

          const noteId = noteIdRef.current
          const expectedRevision = revisionRef.current
          updateStatus('saving')

          try {
            const outcome = await save(noteId, expectedRevision, snapshot.title, snapshot.content)
            if (outcome === 'conflict') {
              conflictRef.current = true
              updateStatus('conflict')
              return false
            }

            revisionRef.current = outcome
            savedRef.current = { title: snapshot.title, content: snapshot.content }
            savedSeqRef.current = snapshot.seq
          } catch {
            updateStatus('error')
            return false
          }
        }

        updateStatus('saved')
        return true
      } finally {
        onDone()
      }
    },
    [clearTimers, updateStatus, save],
  )

  const flush = useCallback((): Promise<boolean> => {
    clearTimers()
    if (inFlightRef.current) return inFlightRef.current
    if (conflictRef.current) {
      updateStatus('conflict')
      return Promise.resolve(false)
    }
    if (savedSeqRef.current >= editSeqRef.current) {
      return Promise.resolve(true)
    }
    let settled = false
    const p = drain(() => {
      settled = true
      inFlightRef.current = null
    })
    if (!settled) inFlightRef.current = p
    return p
  }, [clearTimers, drain, updateStatus])

  const scheduleSave = useCallback(() => {
    if (conflictRef.current) return
    if (debounceTimerRef.current !== null) clearTimeout(debounceTimerRef.current)
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null
      void flush()
    }, DEBOUNCE_MS)
    if (maxWaitTimerRef.current === null) {
      maxWaitTimerRef.current = setTimeout(() => {
        maxWaitTimerRef.current = null
        void flush()
      }, MAX_WAIT_MS)
    }
  }, [flush])

  const setTitle = useCallback(
    (v: string) => {
      if (v === titleRef.current) return
      titleRef.current = v
      setTitleState(v)
      editSeqRef.current += 1
      if (!conflictRef.current) {
        updateStatus('saving')
        scheduleSave()
      }
    },
    [scheduleSave, updateStatus],
  )

  const setContent = useCallback(
    (v: string) => {
      if (v === contentRef.current) return
      contentRef.current = v
      editSeqRef.current += 1
      if (!conflictRef.current) {
        updateStatus('saving')
        scheduleSave()
      }
    },
    [scheduleSave, updateStatus],
  )

  const getContent = useCallback(() => contentRef.current, [])

  useEffect(() => {
    mountedRef.current = true

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') void flush()
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault()
        void flush()
      }
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('keydown', onKeyDown)

    return () => {
      mountedRef.current = false
      clearTimers()
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('keydown', onKeyDown)
      if (
        editSeqRef.current > savedSeqRef.current &&
        !conflictRef.current &&
        statusRef.current !== 'error'
      ) {
        void flush()
      }
    }
  }, [clearTimers, flush])

  // The cloud editor writes each change to Y.Text immediately. Debouncing
  // a whole Markdown string would overwrite edits received in the meantime.
  if (typeof save !== 'function') {
    if (!conflictRef.current) {
      titleRef.current = note.title
      contentRef.current = note.content
    }
    const edit = (field: 'title' | 'content', value: string) => {
      // ProseMirror may emit several edits before React renders the next
      // snapshot. Advance the local baseline after every successful edit.
      const base = { ...note, title: titleRef.current, content: contentRef.current }
      if (field === 'title') titleRef.current = value
      else contentRef.current = value
      if (!conflictRef.current && save.edit(base, field, value)) return
      conflictRef.current = true
      setTitleState(titleRef.current)
      updateStatus('conflict')
    }
    return {
      title: conflictRef.current ? title : note.title,
      setTitle: v => edit('title', v),
      setContent: v => edit('content', v),
      getContent: () => conflictRef.current ? contentRef.current : note.content,
      status, flush,
    }
  }
  return { title, setTitle, setContent, status, flush, getContent }
}

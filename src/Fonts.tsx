import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from 'react'
import Dexie, { type EntityTable } from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, RotateCcw, Upload } from 'lucide-react'
import styles from './Fonts.module.css'

type Lang = 'en' | 'fa'
type Script = 'en' | 'fa'

interface FontRecord {
  script: Script
  mode: 'installed' | 'upload'
  name: string
  data?: ArrayBuffer
  updatedAt: number
}

interface StatusMessage {
  kind: 'ok' | 'error'
  text: string
}

const MAX_FONT_BYTES = 20 * 1024 * 1024
const ALLOWED_EXT = /\.(woff2|woff|ttf)$/i
const EMPTY_RECORDS: FontRecord[] = []

// Persian/Arabic block + Presentation Forms + ZWNJ/ZWJ (essential for Persian).
const PERSIAN_RANGE = 'U+0600-06FF, U+0750-077F, U+0870-08FF, U+FB50-FDFF, U+FE70-FEFF, U+200C-200D'

// Latin, digits, punctuation (excluding ZWNJ/ZWJ so Persian claims them), arrows/math.
const LATIN_RANGE =
  'U+0000-00FF, U+0100-024F, U+0259, U+1E00-1EFF, U+2000-200B, U+200E-206F, U+20AC, U+2122, U+2190-21FF, U+2200-22FF'

const DEFAULT_FALLBACK: Record<Lang, string> = {
  en: 'system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif',
  fa: 'Vazirmatn, "IRANSansX", Tahoma, system-ui, -apple-system, "Segoe UI", sans-serif',
}

const COPY = {
  en: {
    intro: 'Choose separate fonts for English and Persian text, or upload local font files.',
    scripts: {
      en: { label: 'English', placeholder: 'Installed font (e.g. Inter, Georgia)' },
      fa: { label: 'Persian', placeholder: 'Installed font (e.g. Vazirmatn, IRANSansX)' },
    },
    defaultBadge: 'Default',
    installedBadge: (name: string) => name,
    uploadBadge: (name: string) => name,
    apply: 'Apply',
    upload: 'Upload',
    reset: 'Reset',
    hint: 'woff2, woff, ttf',
    previewLabel: 'Preview',
    previewText: 'Mixed text: Raasta Notes 123 — متن ترکیبی: یادداشت‌های راستا ۱۲۳',
    saved: 'Saved.',
    resetDone: 'Reset to default.',
    errExt: 'Choose a .woff2, .woff, or .ttf font file.',
    errSize: 'Font file must be 20 MB or smaller.',
    errLoadFile: 'Could not load that font file.',
    errNotFound: (name: string) => `Font “${name}” was not found on this device.`,
    errStorage: 'Could not save font settings locally.',
  },
  fa: {
    intro: 'برای متن‌های انگلیسی و فارسی فونت جداگانه انتخاب کنید یا فایل فونت آپلود کنید.',
    scripts: {
      en: { label: 'انگلیسی', placeholder: 'نام فونت نصب‌شده (مثلاً Inter، Georgia)' },
      fa: { label: 'فارسی', placeholder: 'نام فونت نصب‌شده (مثلاً Vazirmatn، IRANSansX)' },
    },
    defaultBadge: 'پیش‌فرض',
    installedBadge: (name: string) => name,
    uploadBadge: (name: string) => name,
    apply: 'اعمال',
    upload: 'آپلود',
    reset: 'بازنشانی',
    hint: 'woff2، woff یا ttf',
    previewLabel: 'پیش‌نمایش',
    previewText: 'متن ترکیبی: یادداشت‌های راستا ۱۲۳ — Mixed text: Raasta Notes 123',
    saved: 'ذخیره شد.',
    resetDone: 'به حالت پیش‌فرض بازگشت.',
    errExt: 'فقط فایل‌های با پسوند woff2، woff یا ttf پشتیبانی می‌شوند.',
    errSize: 'حجم فایل فونت باید حداکثر ۲۰ مگابایت باشد.',
    errLoadFile: 'بارگذاری این فایل فونت انجام نشد.',
    errNotFound: (name: string) => `فونت «${name}» روی این دستگاه پیدا نشد.`,
    errStorage: 'ذخیره تنظیمات فونت در حافظه محلی انجام نشد.',
  },
} as const

// Independent IndexedDB database dedicated solely to font preferences & uploaded files.
const fontsDb = new Dexie('raasta-fonts') as Dexie & {
  fonts: EntityTable<FontRecord, 'script'>
}
fontsDb.version(1).stores({ fonts: 'script' })

const canUseFontFace = () =>
  typeof FontFace !== 'undefined' && typeof document !== 'undefined' && 'fonts' in document

const rangeFor = (script: Script) => (script === 'fa' ? PERSIAN_RANGE : LATIN_RANGE)

async function createAndLoadFace(record: FontRecord, familyName: string): Promise<FontFace> {
  const source: string | ArrayBuffer =
    record.mode === 'upload' && record.data
      ? record.data.slice(0)
      : `local(${JSON.stringify(record.name)})`
  const face = new FontFace(familyName, source, {
    unicodeRange: rangeFor(record.script),
    weight: '100 900',
    display: 'swap',
  })
  return face.load()
}

function buildFamily(lang: Lang, loaded: Partial<Record<Script, string>>): string {
  // Put Persian first so ZWNJ/ZWJ and Arabic/Persian glyphs always resolve to the Persian face;
  // Latin characters fall through immediately to the English face, then to system fallbacks.
  const names: string[] = []
  if (loaded.fa) names.push(`"${loaded.fa}"`)
  if (loaded.en) names.push(`"${loaded.en}"`)
  names.push(DEFAULT_FALLBACK[lang])
  return names.join(', ')
}

export function useFonts(lang: Lang): { family: string; panel: ReactNode } {
  const copy = COPY[lang]
  const records = useLiveQuery(() => fontsDb.fonts.toArray(), [], EMPTY_RECORDS)
  const [loadedNames, setLoadedNames] = useState<Partial<Record<Script, string>>>({})
  const [drafts, setDrafts] = useState<Record<Script, string>>({ en: '', fa: '' })
  const [busy, setBusy] = useState<Partial<Record<Script, boolean>>>({})
  const [status, setStatus] = useState<Partial<Record<Script, StatusMessage>>>({})
  const facesRef = useRef<FontFace[]>([])
  const versionRef = useRef(0)
  const touchedRef = useRef<Partial<Record<Script, boolean>>>({})
  const baseId = useId()

  // Sync text inputs from persisted installed font names unless the user has started editing.
  useEffect(() => {
    setDrafts((prev) => {
      const next = { ...prev }
      for (const script of ['en', 'fa'] as const) {
        if (touchedRef.current[script]) continue
        const rec = records.find((r) => r.script === script)
        next[script] = rec?.mode === 'installed' ? rec.name : ''
      }
      return next
    })
  }, [records])

  // Load persisted fonts into document.fonts with per-script unicodeRange.
  useEffect(() => {
    if (!canUseFontFace()) return
    let cancelled = false
    const version = ++versionRef.current
    const nextFaces: FontFace[] = []
    const nextNames: Partial<Record<Script, string>> = {}

    async function sync() {
      await Promise.all(
        records.map(async (rec) => {
          const familyName = `raasta-${rec.script}-${version}`
          try {
            const loaded = await createAndLoadFace(rec, familyName)
            if (cancelled) return
            nextFaces.push(loaded)
            nextNames[rec.script] = familyName
          } catch {
            // Skip uninstalled/corrupted face gracefully and keep fallback.
          }
        }),
      )
      if (cancelled) return

      for (const face of nextFaces) document.fonts.add(face)
      const prevFaces = facesRef.current
      facesRef.current = nextFaces
      setLoadedNames(nextNames)
      // Remove superseded FontFace entries after the new ones are registered.
      for (const old of prevFaces) document.fonts.delete(old)
    }

    void sync()
    return () => {
      cancelled = true
    }
  }, [records])

  // Clean up registered FontFace objects on unmount.
  useEffect(() => {
    return () => {
      if (!canUseFontFace()) return
      for (const face of facesRef.current) document.fonts.delete(face)
      facesRef.current = []
    }
  }, [])

  const family = useMemo(() => buildFamily(lang, loadedNames), [lang, loadedNames])

  async function applyInstalled(script: Script, rawName: string) {
    const name = rawName.trim()
    if (!name) {
      await resetScript(script)
      return
    }
    setBusy((b) => ({ ...b, [script]: true }))
    setStatus((s) => ({ ...s, [script]: undefined }))
    try {
      if (canUseFontFace()) {
        const probe = new FontFace(`raasta-probe-${Date.now()}`, `local(${JSON.stringify(name)})`, {
          unicodeRange: rangeFor(script),
          weight: '100 900',
        })
        try {
          await probe.load()
        } catch {
          setStatus((s) => ({
            ...s,
            [script]: { kind: 'error', text: copy.errNotFound(name) },
          }))
          return
        }
      }
      await fontsDb.fonts.put({
        script,
        mode: 'installed',
        name,
        updatedAt: Date.now(),
      })
      touchedRef.current[script] = false
      setDrafts((d) => ({ ...d, [script]: name }))
      setStatus((s) => ({ ...s, [script]: { kind: 'ok', text: copy.saved } }))
    } catch {
      setStatus((s) => ({ ...s, [script]: { kind: 'error', text: copy.errStorage } }))
    } finally {
      setBusy((b) => ({ ...b, [script]: false }))
    }
  }

  async function uploadFile(script: Script, file: File) {
    if (!ALLOWED_EXT.test(file.name)) {
      setStatus((s) => ({ ...s, [script]: { kind: 'error', text: copy.errExt } }))
      return
    }
    if (file.size > MAX_FONT_BYTES) {
      setStatus((s) => ({ ...s, [script]: { kind: 'error', text: copy.errSize } }))
      return
    }
    setBusy((b) => ({ ...b, [script]: true }))
    setStatus((s) => ({ ...s, [script]: undefined }))
    try {
      const data = await file.arrayBuffer()
      if (canUseFontFace()) {
        const probe = new FontFace(`raasta-probe-${Date.now()}`, data.slice(0), {
          unicodeRange: rangeFor(script),
          weight: '100 900',
        })
        try {
          await probe.load()
        } catch {
          setStatus((s) => ({ ...s, [script]: { kind: 'error', text: copy.errLoadFile } }))
          return
        }
      }
      const displayName = file.name.replace(ALLOWED_EXT, '') || file.name
      await fontsDb.fonts.put({
        script,
        mode: 'upload',
        name: displayName,
        data,
        updatedAt: Date.now(),
      })
      touchedRef.current[script] = false
      setDrafts((d) => ({ ...d, [script]: '' }))
      setStatus((s) => ({ ...s, [script]: { kind: 'ok', text: copy.saved } }))
    } catch {
      setStatus((s) => ({ ...s, [script]: { kind: 'error', text: copy.errStorage } }))
    } finally {
      setBusy((b) => ({ ...b, [script]: false }))
    }
  }

  async function resetScript(script: Script) {
    setBusy((b) => ({ ...b, [script]: true }))
    setStatus((s) => ({ ...s, [script]: undefined }))
    try {
      await fontsDb.fonts.delete(script)
      touchedRef.current[script] = false
      setDrafts((d) => ({ ...d, [script]: '' }))
      setStatus((s) => ({ ...s, [script]: { kind: 'ok', text: copy.resetDone } }))
    } catch {
      setStatus((s) => ({ ...s, [script]: { kind: 'error', text: copy.errStorage } }))
    } finally {
      setBusy((b) => ({ ...b, [script]: false }))
    }
  }

  const panel = (
    <div className={styles.panel}>
      <p className={styles.intro}>{copy.intro}</p>

      <div className={styles.grid}>
        {(['en', 'fa'] as const).map((script) => {
          const rec = records.find((r) => r.script === script)
          const scriptCopy = copy.scripts[script]
          const isBusy = Boolean(busy[script])
          const msg = status[script]
          const inputId = `${baseId}-${script}-input`
          const fileId = `${baseId}-${script}-file`
          const badgeText = !rec
            ? copy.defaultBadge
            : rec.mode === 'upload'
              ? copy.uploadBadge(rec.name)
              : copy.installedBadge(rec.name)

          const onSubmit = (e: FormEvent) => {
            e.preventDefault()
            void applyInstalled(script, drafts[script])
          }

          const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void uploadFile(script, file)
          }

          return (
            <section key={script} className={styles.card} aria-label={scriptCopy.label}>
              <div className={styles.head}>
                <div className={styles.labelWrap}>
                  <label htmlFor={inputId} className={styles.label}>
                    {scriptCopy.label}
                  </label>
                </div>
                <span
                  className={rec ? `${styles.badge} ${styles.badgeActive}` : styles.badge}
                  title={badgeText}
                >
                  {badgeText}
                </span>
              </div>

              <form className={styles.form} onSubmit={onSubmit}>
                <input
                  id={inputId}
                  type="text"
                  dir="auto"
                  className={styles.input}
                  value={drafts[script]}
                  placeholder={scriptCopy.placeholder}
                  disabled={isBusy}
                  onChange={(e) => {
                    touchedRef.current[script] = true
                    setDrafts((d) => ({ ...d, [script]: e.target.value }))
                    if (status[script]) setStatus((s) => ({ ...s, [script]: undefined }))
                  }}
                />
                <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`} disabled={isBusy}>
                  {copy.apply}
                </button>
              </form>

              <div className={styles.actions}>
                <div className={styles.uploadGroup}>
                  <input
                    id={fileId}
                    type="file"
                    accept=".woff2,.woff,.ttf"
                    className={styles.fileInput}
                    disabled={isBusy}
                    onChange={onFileChange}
                  />
                  <label htmlFor={fileId} className={styles.btn}>
                    <Upload aria-hidden="true" />
                    {copy.upload}
                  </label>
                  <span className={styles.hint}>{copy.hint}</span>
                </div>

                {rec && (
                  <button
                    type="button"
                    className={`${styles.btn} ${styles.btnGhost}`}
                    disabled={isBusy}
                    onClick={() => void resetScript(script)}
                  >
                    <RotateCcw aria-hidden="true" />
                    {copy.reset}
                  </button>
                )}
              </div>

              {msg && (
                <p
                  role={msg.kind === 'error' ? 'alert' : 'status'}
                  className={`${styles.feedback} ${msg.kind === 'error' ? styles.error : styles.ok}`}
                >
                  {msg.kind === 'ok' && <Check aria-hidden="true" />}
                  <span>{msg.text}</span>
                </p>
              )}
            </section>
          )
        })}
      </div>

      <div className={styles.preview}>
        <span className={styles.previewLabel}>{copy.previewLabel}</span>
        <p className={styles.previewSample} style={{ fontFamily: family }}>
          {copy.previewText}
        </p>
      </div>
    </div>
  )

  return { family, panel }
}

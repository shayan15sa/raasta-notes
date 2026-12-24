import { type CSSProperties, type ReactNode, useEffect, useMemo, useState } from 'react'
import { Check, Monitor, Moon, Pencil, Plus, Sun, Trash2, X } from 'lucide-react'
import styles from './Themes.module.css'

export type ThemeLang = 'en' | 'fa'
export type ThemeMode = 'system' | 'light' | 'dark'
export type ThemeBase = 'light' | 'dark'

interface ThemeColors {
  canvas: string
  sidebarBg: string
  ink: string
  inkMuted: string
  inkSubtle: string
  line: string
  hover: string
  surface: string
  codeBg: string
  green: string
  greenSoft: string
  onAccent: string
}

interface ThemePreset {
  id: string
  name: string
  nameFa: string
  base: ThemeBase
  colors: ThemeColors
}

interface CustomTheme {
  id: string
  name: string
  base: ThemeBase
  colors: ThemeColors
}

interface ThemeState {
  mode: ThemeMode
  lightId: string
  darkId: string
  custom: CustomTheme[]
}

const STORAGE_KEY = 'raasta-notes:theme:v1'
const HEX_RE = /^#[0-9a-f]{6}$/i

const COLOR_KEYS: (keyof ThemeColors)[] = [
  'canvas',
  'sidebarBg',
  'surface',
  'codeBg',
  'line',
  'hover',
  'ink',
  'inkMuted',
  'inkSubtle',
  'green',
  'greenSoft',
  'onAccent',
]

const PRESETS: ThemePreset[] = [
  {
    id: 'default-light',
    name: 'Raasta Light',
    nameFa: 'راستا روشن',
    base: 'light',
    colors: {
      canvas: '#ffffff',
      sidebarBg: '#f7f8f5',
      ink: '#1e2824',
      inkMuted: '#5d6a64',
      inkSubtle: '#86918b',
      line: '#e9ebe7',
      hover: '#f1f3ef',
      surface: '#f7f8f5',
      codeBg: '#f4f5f2',
      green: '#215c4e',
      greenSoft: '#edf4f1',
      onAccent: '#ffffff',
    },
  },
  {
    id: 'solarized-light',
    name: 'Solarized Light',
    nameFa: 'سولارایزد روشن',
    base: 'light',
    colors: {
      canvas: '#fdf6e3',
      sidebarBg: '#f3ecda',
      ink: '#586e75',
      inkMuted: '#657b83',
      inkSubtle: '#93a1a1',
      line: '#dfd7c2',
      hover: '#e6dfcb',
      surface: '#eee8d5',
      codeBg: '#eee8d5',
      green: '#268bd2',
      greenSoft: '#e6eff0',
      onAccent: '#fdf6e3',
    },
  },
  {
    id: 'catppuccin-latte',
    name: 'Catppuccin Latte',
    nameFa: 'کتپوچین لاته',
    base: 'light',
    colors: {
      canvas: '#eff1f5',
      sidebarBg: '#e6e9ef',
      ink: '#4c4f69',
      inkMuted: '#6c6f85',
      inkSubtle: '#8c8fa1',
      line: '#ccd0da',
      hover: '#dce0e8',
      surface: '#e6e9ef',
      codeBg: '#e6e9ef',
      green: '#8839ef',
      greenSoft: '#e6ddf6',
      onAccent: '#ffffff',
    },
  },
  {
    id: 'rose-pine-dawn',
    name: 'Rosé Pine Dawn',
    nameFa: 'رز پاین داون',
    base: 'light',
    colors: {
      canvas: '#faf4ed',
      sidebarBg: '#f2e9e1',
      ink: '#575279',
      inkMuted: '#797593',
      inkSubtle: '#9893a5',
      line: '#dfdad9',
      hover: '#ebe2da',
      surface: '#fffaf3',
      codeBg: '#f2e9e1',
      green: '#b4637a',
      greenSoft: '#f2e3e6',
      onAccent: '#faf4ed',
    },
  },
  {
    id: 'default-dark',
    name: 'Raasta Dark',
    nameFa: 'راستا تیره',
    base: 'dark',
    colors: {
      canvas: '#181c1a',
      sidebarBg: '#121614',
      ink: '#e3ebe6',
      inkMuted: '#9aa8a0',
      inkSubtle: '#6c7a72',
      line: '#2a322e',
      hover: '#232a26',
      surface: '#1f2522',
      codeBg: '#141917',
      green: '#4eb092',
      greenSoft: '#1e352e',
      onAccent: '#0e1a16',
    },
  },
  {
    id: 'dracula',
    name: 'Dracula',
    nameFa: 'دراکولا',
    base: 'dark',
    colors: {
      canvas: '#282a36',
      sidebarBg: '#21222c',
      ink: '#f8f8f2',
      inkMuted: '#b7b9cb',
      inkSubtle: '#7981a3',
      line: '#3d4051',
      hover: '#353848',
      surface: '#303341',
      codeBg: '#21222c',
      green: '#bd93f9',
      greenSoft: '#3b3354',
      onAccent: '#1b1c24',
    },
  },
  {
    id: 'nord',
    name: 'Nord',
    nameFa: 'نورد',
    base: 'dark',
    colors: {
      canvas: '#2e3440',
      sidebarBg: '#272c36',
      ink: '#eceff4',
      inkMuted: '#b6c0d1',
      inkSubtle: '#7f8a9e',
      line: '#3e4556',
      hover: '#3b4252',
      surface: '#353b49',
      codeBg: '#272c36',
      green: '#88c0d0',
      greenSoft: '#2f4552',
      onAccent: '#1e242c',
    },
  },
  {
    id: 'solarized-dark',
    name: 'Solarized Dark',
    nameFa: 'سولارایزد تیره',
    base: 'dark',
    colors: {
      canvas: '#002b36',
      sidebarBg: '#00232c',
      ink: '#93a1a1',
      inkMuted: '#839496',
      inkSubtle: '#586e75',
      line: '#124350',
      hover: '#0c3e4b',
      surface: '#073642',
      codeBg: '#00232c',
      green: '#2aa198',
      greenSoft: '#0b3f44',
      onAccent: '#002028',
    },
  },
  {
    id: 'catppuccin-mocha',
    name: 'Catppuccin Mocha',
    nameFa: 'کتپوچین موکا',
    base: 'dark',
    colors: {
      canvas: '#1e1e2e',
      sidebarBg: '#181825',
      ink: '#cdd6f4',
      inkMuted: '#a6adc8',
      inkSubtle: '#6c7086',
      line: '#313244',
      hover: '#2c2c40',
      surface: '#252538',
      codeBg: '#181825',
      green: '#cba6f7',
      greenSoft: '#342b47',
      onAccent: '#181825',
    },
  },
  {
    id: 'gruvbox-dark',
    name: 'Gruvbox Dark',
    nameFa: 'گروباکس تیره',
    base: 'dark',
    colors: {
      canvas: '#282828',
      sidebarBg: '#1d2021',
      ink: '#ebdbb2',
      inkMuted: '#bdae93',
      inkSubtle: '#928374',
      line: '#3c3836',
      hover: '#3c3836',
      surface: '#32302f',
      codeBg: '#1d2021',
      green: '#b8bb26',
      greenSoft: '#3b3d24',
      onAccent: '#1d2021',
    },
  },
]

const DEFAULT_LIGHT = PRESETS.find((p) => p.id === 'default-light')!
const DEFAULT_DARK = PRESETS.find((p) => p.id === 'default-dark')!

const DEFAULT_STATE: ThemeState = {
  mode: 'system',
  lightId: DEFAULT_LIGHT.id,
  darkId: DEFAULT_DARK.id,
  custom: [],
}

const COPY: Record<
  ThemeLang,
  {
    appearance: string
    system: string
    light: string
    dark: string
    presets: string
    custom: string
    newTheme: string
    noCustom: string
    themeName: string
    defaultCustomName: string
    save: string
    cancel: string
    edit: string
    del: string
    active: string
    colors: Record<keyof ThemeColors, string>
  }
> = {
  en: {
    appearance: 'Appearance',
    system: 'System',
    light: 'Light',
    dark: 'Dark',
    presets: 'Themes',
    custom: 'Custom',
    newTheme: 'New',
    noCustom: 'No custom themes yet.',
    themeName: 'Theme name',
    defaultCustomName: 'My Theme',
    save: 'Save',
    cancel: 'Cancel',
    edit: 'Edit theme',
    del: 'Delete theme',
    active: 'Active',
    colors: {
      canvas: 'Background',
      sidebarBg: 'Sidebar',
      surface: 'Surface',
      codeBg: 'Code',
      line: 'Border',
      hover: 'Hover',
      ink: 'Text',
      inkMuted: 'Muted',
      inkSubtle: 'Subtle',
      green: 'Accent',
      greenSoft: 'Accent tint',
      onAccent: 'On accent',
    },
  },
  fa: {
    appearance: 'ظاهر',
    system: 'سیستم',
    light: 'روشن',
    dark: 'تیره',
    presets: 'پوسته‌ها',
    custom: 'سفارشی',
    newTheme: 'جدید',
    noCustom: 'هنوز پوسته سفارشی نساخته‌اید.',
    themeName: 'نام پوسته',
    defaultCustomName: 'پوسته من',
    save: 'ذخیره',
    cancel: 'لغو',
    edit: 'ویرایش پوسته',
    del: 'حذف پوسته',
    active: 'فعال',
    colors: {
      canvas: 'پس‌زمینه',
      sidebarBg: 'نوار کناری',
      surface: 'سطح',
      codeBg: 'کد',
      line: 'خط جداکننده',
      hover: 'هاور',
      ink: 'متن',
      inkMuted: 'متن کم‌رنگ',
      inkSubtle: 'متن ظریف',
      green: 'رنگ تأکید',
      greenSoft: 'سایه تأکید',
      onAccent: 'روی تأکید',
    },
  },
}

function isHex(value: unknown): value is string {
  return typeof value === 'string' && HEX_RE.test(value)
}

function sanitizeColors(raw: unknown, fallback: ThemeColors): ThemeColors {
  const source = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const next = { ...fallback }
  for (const key of COLOR_KEYS) {
    const val = source[key]
    if (isHex(val)) next[key] = val.toLowerCase()
  }
  return next
}

function sanitizeCustom(raw: unknown): CustomTheme[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const result: CustomTheme[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const rec = item as Record<string, unknown>
    const id = typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim() : ''
    const name = typeof rec.name === 'string' && rec.name.trim() ? rec.name.trim() : ''
    const base: ThemeBase = rec.base === 'dark' ? 'dark' : rec.base === 'light' ? 'light' : 'light'
    if (!id || !name || seen.has(id)) continue
    seen.add(id)
    const fallback = base === 'dark' ? DEFAULT_DARK.colors : DEFAULT_LIGHT.colors
    result.push({ id, name: name.slice(0, 48), base, colors: sanitizeColors(rec.colors, fallback) })
  }
  return result
}

function readState(): ThemeState {
  if (typeof window === 'undefined') return DEFAULT_STATE
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_STATE
    const parsed = JSON.parse(raw) as Record<string, unknown>
    if (!parsed || typeof parsed !== 'object') return DEFAULT_STATE
    const mode: ThemeMode =
      parsed.mode === 'light' || parsed.mode === 'dark' || parsed.mode === 'system'
        ? parsed.mode
        : 'system'
    const custom = sanitizeCustom(parsed.custom)
    const lightValid = (id: unknown): id is string =>
      typeof id === 'string' &&
      (PRESETS.some((p) => p.id === id && p.base === 'light') ||
        custom.some((c) => c.id === id && c.base === 'light'))
    const darkValid = (id: unknown): id is string =>
      typeof id === 'string' &&
      (PRESETS.some((p) => p.id === id && p.base === 'dark') ||
        custom.some((c) => c.id === id && c.base === 'dark'))
    return {
      mode,
      lightId: lightValid(parsed.lightId) ? parsed.lightId : DEFAULT_LIGHT.id,
      darkId: darkValid(parsed.darkId) ? parsed.darkId : DEFAULT_DARK.id,
      custom,
    }
  } catch {
    return DEFAULT_STATE
  }
}

function writeState(state: ThemeState): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Storage unavailable or quota exceeded; keep in-memory state working.
  }
}

function readSystemDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  } catch {
    return false
  }
}

function resolveTheme(state: ThemeState, dark: boolean): { id: string; colors: ThemeColors } {
  const targetId = dark ? state.darkId : state.lightId
  const custom = state.custom.find((c) => c.id === targetId && c.base === (dark ? 'dark' : 'light'))
  if (custom) return { id: custom.id, colors: custom.colors }
  const preset = PRESETS.find((p) => p.id === targetId && p.base === (dark ? 'dark' : 'light'))
  if (preset) return { id: preset.id, colors: preset.colors }
  const fallback = dark ? DEFAULT_DARK : DEFAULT_LIGHT
  return { id: fallback.id, colors: fallback.colors }
}

function toStyle(colors: ThemeColors, dark: boolean): CSSProperties {
  return {
    colorScheme: dark ? 'dark' : 'light',
    '--canvas': colors.canvas,
    '--sidebar-bg': colors.sidebarBg,
    '--ink': colors.ink,
    '--ink-muted': colors.inkMuted,
    '--ink-subtle': colors.inkSubtle,
    '--line': colors.line,
    '--hover': colors.hover,
    '--surface': colors.surface,
    '--code-bg': colors.codeBg,
    '--green': colors.green,
    '--green-soft': colors.greenSoft,
    '--on-accent': colors.onAccent,
  } as CSSProperties
}

function makeId(): string {
  return `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

interface EditorDraft {
  id: string | null
  name: string
  base: ThemeBase
  colors: ThemeColors
}

function SwatchPreview({ colors }: { colors: ThemeColors }) {
  return (
    <span className={styles.preview} style={{ borderColor: colors.line }} aria-hidden="true">
      <span className={styles.previewSide} style={{ background: colors.sidebarBg }} />
      <span className={styles.previewMain} style={{ background: colors.canvas }}>
        <span className={styles.previewLine} style={{ background: colors.inkMuted }} />
        <span className={styles.previewDot} style={{ background: colors.green }} />
      </span>
    </span>
  )
}

export function useTheme(lang: ThemeLang = 'en'): {
  dark: boolean
  style: CSSProperties
  panel: ReactNode
} {
  const [state, setState] = useState<ThemeState>(readState)
  const [systemDark, setSystemDark] = useState<boolean>(readSystemDark)
  const [editor, setEditor] = useState<EditorDraft | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches)
    setSystemDark(mq.matches)
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    }
    return undefined
  }, [])

  useEffect(() => {
    writeState(state)
  }, [state])

  const dark = state.mode === 'system' ? systemDark : state.mode === 'dark'
  const active = useMemo(() => resolveTheme(state, dark), [state, dark])
  const style = useMemo(() => toStyle(active.colors, dark), [active.colors, dark])
  const t = COPY[lang]

  function selectTheme(id: string, base: ThemeBase) {
    setState((prev) => {
      const nextMode: ThemeMode =
        prev.mode === 'system' && (base === 'dark') === systemDark ? 'system' : base
      return base === 'dark'
        ? { ...prev, mode: nextMode, darkId: id }
        : { ...prev, mode: nextMode, lightId: id }
    })
  }

  function startNew() {
    setEditor({
      id: null,
      name: `${t.defaultCustomName} ${state.custom.length + 1}`,
      base: dark ? 'dark' : 'light',
      colors: { ...active.colors },
    })
  }

  function startEdit(theme: CustomTheme) {
    setEditor({
      id: theme.id,
      name: theme.name,
      base: theme.base,
      colors: { ...theme.colors },
    })
  }

  function saveEditor() {
    if (!editor) return
    const name = editor.name.trim()
    if (!name) return
    const id = editor.id ?? makeId()
    const saved: CustomTheme = {
      id,
      name: name.slice(0, 48),
      base: editor.base,
      colors: { ...editor.colors },
    }
    setState((prev) => {
      const exists = prev.custom.some((c) => c.id === id)
      const custom = exists ? prev.custom.map((c) => (c.id === id ? saved : c)) : [...prev.custom, saved]
      const nextMode: ThemeMode =
        prev.mode === 'system' && (saved.base === 'dark') === systemDark ? 'system' : saved.base
      return saved.base === 'dark'
        ? { ...prev, mode: nextMode, darkId: id, custom }
        : { ...prev, mode: nextMode, lightId: id, custom }
    })
    setEditor(null)
  }

  function deleteCustom(id: string) {
    setState((prev) => {
      const custom = prev.custom.filter((c) => c.id !== id)
      return {
        ...prev,
        lightId: prev.lightId === id ? DEFAULT_LIGHT.id : prev.lightId,
        darkId: prev.darkId === id ? DEFAULT_DARK.id : prev.darkId,
        custom,
      }
    })
    setEditor((prev) => (prev?.id === id ? null : prev))
  }

  const panel: ReactNode = (
    <div className={styles.panel}>
      <div className={styles.section}>
        <span className={styles.label}>{t.appearance}</span>
        <div className={styles.segmented} role="group" aria-label={t.appearance}>
          {(
            [
              { value: 'system', label: t.system, Icon: Monitor },
              { value: 'light', label: t.light, Icon: Sun },
              { value: 'dark', label: t.dark, Icon: Moon },
            ] as const
          ).map(({ value, label, Icon }) => (
            <button
              key={value}
              type="button"
              className={styles.segBtn}
              aria-pressed={state.mode === value}
              onClick={() => setState((prev) => ({ ...prev, mode: value }))}
            >
              <Icon aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className={styles.section}>
        <span className={styles.label}>{t.presets}</span>
        <div className={styles.grid}>
          {PRESETS.map((preset) => {
            const isActive = active.id === preset.id
            const label = lang === 'fa' ? preset.nameFa : preset.name
            return (
              <div key={preset.id} className={styles.swatchCard} data-active={isActive}>
                <button
                  type="button"
                  className={styles.swatchSelect}
                  aria-pressed={isActive}
                  onClick={() => selectTheme(preset.id, preset.base)}
                >
                  <SwatchPreview colors={preset.colors} />
                  <span className={styles.cardFooter}>
                    <span className={styles.cardName}>{label}</span>
                    {isActive && (
                      <span className={styles.cardBadge} aria-label={t.active}>
                        <Check aria-hidden="true" />
                      </span>
                    )}
                  </span>
                </button>
              </div>
            )
          })}
        </div>
      </div>

      <div className={styles.section}>
        <div className={styles.sectionHead}>
          <span className={styles.label}>{t.custom}</span>
          {!editor && (
            <button type="button" className={styles.ghostBtn} onClick={startNew}>
              <Plus aria-hidden="true" />
              <span>{t.newTheme}</span>
            </button>
          )}
        </div>

        {state.custom.length > 0 ? (
          <div className={styles.grid}>
            {state.custom.map((item) => {
              const isActive = active.id === item.id
              return (
                <div key={item.id} className={styles.swatchCard} data-active={isActive}>
                  <button
                    type="button"
                    className={styles.swatchSelect}
                    aria-pressed={isActive}
                    onClick={() => selectTheme(item.id, item.base)}
                  >
                    <SwatchPreview colors={item.colors} />
                  </button>
                  <div className={styles.cardFooter}>
                    <button
                      type="button"
                      className={styles.cardNameBtn}
                      aria-pressed={isActive}
                      onClick={() => selectTheme(item.id, item.base)}
                    >
                      {item.name}
                    </button>
                    <span className={styles.cardActions}>
                      <button
                        type="button"
                        className={styles.iconBtn}
                        aria-label={t.edit}
                        title={t.edit}
                        onClick={() => startEdit(item)}
                      >
                        <Pencil aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={`${styles.iconBtn} ${styles.iconBtnDanger}`}
                        aria-label={t.del}
                        title={t.del}
                        onClick={() => deleteCustom(item.id)}
                      >
                        <Trash2 aria-hidden="true" />
                      </button>
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          !editor && <p className={styles.empty}>{t.noCustom}</p>
        )}

        {editor && (
          <form
            className={styles.editor}
            onSubmit={(e) => {
              e.preventDefault()
              saveEditor()
            }}
          >
            <div className={styles.editorTop}>
              <input
                type="text"
                className={styles.nameInput}
                value={editor.name}
                maxLength={48}
                placeholder={t.themeName}
                aria-label={t.themeName}
                onChange={(e) => setEditor((prev) => (prev ? { ...prev, name: e.target.value } : prev))}
              />
              <div className={styles.polarity} role="group" aria-label={t.appearance}>
                <button
                  type="button"
                  aria-pressed={editor.base === 'light'}
                  aria-label={t.light}
                  title={t.light}
                  onClick={() => setEditor((prev) => (prev ? { ...prev, base: 'light' } : prev))}
                >
                  <Sun aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-pressed={editor.base === 'dark'}
                  aria-label={t.dark}
                  title={t.dark}
                  onClick={() => setEditor((prev) => (prev ? { ...prev, base: 'dark' } : prev))}
                >
                  <Moon aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className={styles.colorGrid}>
              {COLOR_KEYS.map((key) => (
                <label key={key} className={styles.colorRow}>
                  <input
                    type="color"
                    className={styles.colorInput}
                    value={editor.colors[key]}
                    onChange={(e) => {
                      const value = e.target.value
                      if (!isHex(value)) return
                      setEditor((prev) =>
                        prev
                          ? { ...prev, colors: { ...prev.colors, [key]: value.toLowerCase() } }
                          : prev,
                      )
                    }}
                  />
                  <span className={styles.colorMeta}>
                    <span className={styles.colorLabel}>{t.colors[key]}</span>
                    <span className={styles.colorHex}>{editor.colors[key]}</span>
                  </span>
                </label>
              ))}
            </div>

            <div className={styles.editorActions}>
              <button type="button" className={styles.ghostBtn} onClick={() => setEditor(null)}>
                <X aria-hidden="true" />
                <span>{t.cancel}</span>
              </button>
              <button type="submit" className={styles.primaryBtn} disabled={!editor.name.trim()}>
                <Check aria-hidden="true" />
                <span>{t.save}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )

  return { dark, style, panel }
}

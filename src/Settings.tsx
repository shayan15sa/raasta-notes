import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { X } from 'lucide-react'
import { LanguageContext, type Language, useT } from './i18n'
import { useTheme } from './Themes'
import { useFonts } from './Fonts'
import s from './Settings.module.css'

type Direction = 'ltr' | 'rtl'
export const Preferences = createContext({
  dark: false,
  dir: 'ltr' as Direction,
  openSettings: () => {},
})

function preference(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
export function Settings({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Language>(() => (preference('language') === 'fa' ? 'fa' : 'en'))
  return (
    <LanguageContext.Provider value={lang}>
      <Appearance setLang={setLang}>{children}</Appearance>
    </LanguageContext.Provider>
  )
}

function Appearance({ children, setLang }: { children: ReactNode; setLang: (v: Language) => void }) {
  const lang = useContext(LanguageContext)
  const t = useT()
  const theme = useTheme(lang)
  const fonts = useFonts(lang)
  const [direction, setDirection] = useState(() => preference('direction') || 'auto')
  const dir = direction === 'ltr' || direction === 'rtl' ? direction : lang === 'fa' ? 'rtl' : 'ltr'
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = dir
    document.title = t('Raasta Notes')
    try {
      localStorage.setItem('language', lang)
      localStorage.setItem('direction', direction)
    } catch {
      /* Keep preferences in memory. */
    }
  }, [lang, dir, direction, t])
  return (
    <Preferences.Provider
      value={{ dark: theme.dark, dir, openSettings: () => dialog.current?.showModal() }}
    >
      <div
        dir={dir}
        lang={lang}
        style={
          {
            ...theme.style,
            '--family': fonts.family,
            fontFamily: fonts.family,
            colorScheme: theme.dark ? 'dark' : 'light',
          } as CSSProperties
        }
      >
        {children}
        <dialog
          ref={dialog}
          className={s.dialog}
          aria-label={t('Settings')}
          onClick={(e) => {
            if (e.currentTarget === e.target) dialog.current?.close()
          }}
        >
          <div>
            <header>
              <strong>{t('Settings')}</strong>
              <button aria-label={t('Close settings')} onClick={() => dialog.current?.close()}>
                <X size={18} />
              </button>
            </header>
            <div className={s.language}>
              <label>
                {t('Language')}
                <select value={lang} onChange={(e) => setLang(e.target.value as Language)}>
                  <option value="en">English</option>
                  <option value="fa">فارسی</option>
                </select>
              </label>
              <label>
                {t('Layout direction')}
                <select value={direction} onChange={(e) => setDirection(e.target.value)}>
                  <option value="auto">{t('Automatic')}</option>
                  <option value="ltr">{t('Left to right')}</option>
                  <option value="rtl">{t('Right to left')}</option>
                </select>
              </label>
            </div>
            {theme.panel}
            <h3>{t('Fonts')}</h3>
            {fonts.panel}
          </div>
        </dialog>
      </div>
    </Preferences.Provider>
  )
}

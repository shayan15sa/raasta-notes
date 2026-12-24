import { Separator } from '@/components/ui/separator'
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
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
  const langId = useId()
  const dirId = useId()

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
            '--font-sans': fonts.family,
            fontFamily: fonts.family,
            colorScheme: theme.dark ? 'dark' : 'light',
          } as CSSProperties
        }
      >
        {children}
        <dialog
          ref={dialog}
          className={`${s.dialog} m-auto max-h-[85dvh] w-[min(540px,92vw)] overflow-x-hidden overflow-y-auto rounded-[14px] border border-solid border-border bg-background p-0 font-sans text-sm text-foreground shadow-[0_18px_50px_-12px_rgb(0_0_0_/_0.26)]`}
          aria-label={t('Settings')}
          onClick={(e) => {
            if (e.currentTarget === e.target) dialog.current?.close()
          }}
        >
          <div className="px-5 pb-6 max-[500px]:px-3.5">
            <header className="sticky top-0 z-[2] flex items-center justify-between gap-3 border-b border-solid border-border bg-background py-3.5">
              <strong className="text-base font-semibold tracking-[-0.015em] text-foreground">
                {t('Settings')}
              </strong>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t('Close settings')}
                className="size-8 shrink-0 rounded-md border-0 bg-transparent text-muted-foreground hover:bg-accent hover:text-foreground"
                onClick={() => dialog.current?.close()}
              >
                <X className="size-4" aria-hidden="true" />
              </Button>
            </header>

            <div className="grid grid-cols-[repeat(auto-fit,minmax(136px,1fr))] gap-3 border-b border-solid border-border py-4">
              <div className="grid min-w-0 gap-1.5">
                <Label htmlFor={langId} className="text-xs font-medium text-muted-foreground">
                  {t('Language')}
                </Label>
                <select
                  id={langId}
                  value={lang}
                  onChange={(e) => setLang(e.target.value as Language)}
                  className="h-9 w-full min-w-0 cursor-pointer rounded-md border border-solid border-border bg-muted px-2.5 text-[13px] text-foreground transition-colors hover:border-subtle"
                >
                  <option value="en">English</option>
                  <option value="fa">فارسی</option>
                </select>
              </div>
              <div className="grid min-w-0 gap-1.5">
                <Label htmlFor={dirId} className="text-xs font-medium text-muted-foreground">
                  {t('Layout direction')}
                </Label>
                <select
                  id={dirId}
                  value={direction}
                  onChange={(e) => setDirection(e.target.value)}
                  className="h-9 w-full min-w-0 cursor-pointer rounded-md border border-solid border-border bg-muted px-2.5 text-[13px] text-foreground transition-colors hover:border-subtle"
                >
                  <option value="auto">{t('Automatic')}</option>
                  <option value="ltr">{t('Left to right')}</option>
                  <option value="rtl">{t('Right to left')}</option>
                </select>
              </div>
            </div>

            <div className="pt-4">{theme.panel}</div>

            <Separator className="mt-5" />
            <h3 className="mb-2.5 pt-4 text-[13px] font-semibold text-foreground">{t('Fonts')}</h3>
            {fonts.panel}
          </div>
        </dialog>
      </div>
    </Preferences.Provider>
  )
}

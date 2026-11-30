import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export interface A11ySettings {
  fontScale: 0 | 1 | 2 | 3
  lineSpacing: 0 | 1 | 2
  contrast: boolean
  highContrast: boolean
  reduceMotion: boolean
  focusBoost: boolean
  bigTouch: boolean
}
export const A11Y_DEFAULT: A11ySettings = { fontScale: 0, lineSpacing: 0, contrast: false, highContrast: false, reduceMotion: false, focusBoost: false, bigTouch: false }
export const FONT_SCALES = [1, 1.125, 1.25, 1.4]
export const FONT_LABELS = ['Padrão', 'Grande', 'Muito grande', 'Máximo']
export const LINE_SCALES = [1, 1.15, 1.3]
export const LINE_LABELS = ['Padrão', 'Ampliado', 'Máximo']

interface Ctx {
  settings: A11ySettings
  set: (patch: Partial<A11ySettings>) => void
  reset: () => void
  changed: boolean
  /** painéis globais */
  panel: 'a11y' | 'libras' | 'notifications' | null
  openPanel: (p: 'a11y' | 'libras' | 'notifications' | null) => void
}
const C = createContext<Ctx | null>(null)
const KEY = 'sislar.a11y'

export function A11yProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<A11ySettings>(() => {
    try {
      const raw = sessionStorage.getItem(KEY)
      return raw ? { ...A11Y_DEFAULT, ...JSON.parse(raw) } : A11Y_DEFAULT
    } catch {
      return A11Y_DEFAULT
    }
  })
  const [panel, openPanel] = useState<Ctx['panel']>(null)

  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--fs', String(FONT_SCALES[settings.fontScale]))
    root.style.setProperty('--lhs', String(LINE_SCALES[settings.lineSpacing]))
    root.classList.toggle('a11y-contrast', settings.contrast)
    root.classList.toggle('a11y-hc', settings.highContrast)
    root.classList.toggle('a11y-reduce', settings.reduceMotion)
    root.classList.toggle('a11y-focus', settings.focusBoost)
    root.classList.toggle('a11y-touch', settings.bigTouch)
    try {
      sessionStorage.setItem(KEY, JSON.stringify(settings))
    } catch {
      /* ignore */
    }
  }, [settings])

  const set = useCallback((patch: Partial<A11ySettings>) => setSettings((s) => ({ ...s, ...patch })), [])
  const reset = useCallback(() => setSettings(A11Y_DEFAULT), [])
  const changed = JSON.stringify(settings) !== JSON.stringify(A11Y_DEFAULT)
  const value = useMemo(() => ({ settings, set, reset, changed, panel, openPanel }), [settings, set, reset, changed, panel])
  return <C.Provider value={value}>{children}</C.Provider>
}
export function useA11y() {
  const c = useContext(C)
  if (!c) throw new Error('A11yProvider ausente')
  return c
}

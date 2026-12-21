// The theme (KIMP-038): System, Light or Dark, chosen in View > Theme. The choice is the one value
// Kimeru-MarkDown keeps between sessions (ADR-0005). The script in `index.html` applies it before the
// first paint with the same key and rules; keep the two in step.
import { useEffect, useState } from 'react'

export type ThemePreference = 'system' | 'light' | 'dark'
export type Theme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'kimerumd.theme'
export const themePreferences: ThemePreference[] = ['system', 'light', 'dark']

const SYSTEM_DARK = '(prefers-color-scheme: dark)'

const isPreference = (value: unknown): value is ThemePreference =>
  themePreferences.includes(value as ThemePreference)

/** The stored choice, or System when there's none or storage can't be read (DR-TH-02.2). */
export function readPreference(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    return isPreference(stored) ? stored : 'system'
  } catch {
    return 'system'
  }
}

/** Stores the choice; if storage is blocked, the choice lasts this session only (DR-TH-02.2). */
export function writePreference(preference: ThemePreference) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference)
  } catch {
    // Nothing to do: the theme still changes.
  }
}

export function resolveTheme(preference: ThemePreference, systemDark: boolean): Theme {
  if (preference === 'system') return systemDark ? 'dark' : 'light'
  return preference
}

const systemQuery = () =>
  typeof window.matchMedia === 'function' ? window.matchMedia(SYSTEM_DARK) : null

/** The theme choice, applied to `<html>` as `data-theme`. System follows the OS as it changes. */
export function useTheme() {
  const [preference, setPreferenceState] = useState<ThemePreference>(readPreference)
  const [systemDark, setSystemDark] = useState(() => systemQuery()?.matches ?? false)

  useEffect(() => {
    const query = systemQuery()
    if (!query) return
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  const theme = resolveTheme(preference, systemDark)
  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  const setPreference = (next: ThemePreference) => {
    writePreference(next)
    setPreferenceState(next)
  }

  return { preference, theme, setPreference }
}

// The theme choice (KIMP-038): resolving it, storing it, and following the OS while it's System.

import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readPreference, resolveTheme, THEME_STORAGE_KEY, useTheme } from './theme'

/** A stand-in for `matchMedia('(prefers-color-scheme: dark)')` whose answer can be changed. */
function mockSystem(dark: boolean) {
  const listeners = new Set<(event: MediaQueryListEvent) => void>()
  const query = {
    matches: dark,
    addEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) =>
      listeners.add(listener),
    removeEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) =>
      listeners.delete(listener),
  }
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => query),
  )
  return (nowDark: boolean) => {
    query.matches = nowDark
    act(() =>
      listeners.forEach((listener) => listener({ matches: nowDark } as MediaQueryListEvent)),
    )
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  localStorage.clear()
  delete document.documentElement.dataset.theme
})

describe('resolveTheme', () => {
  it.each([
    ['system', false, 'light'],
    ['system', true, 'dark'],
    ['light', true, 'light'],
    ['light', false, 'light'],
    ['dark', false, 'dark'],
    ['dark', true, 'dark'],
  ] as const)('%s with the OS dark = %s is %s', (preference, systemDark, theme) => {
    expect(resolveTheme(preference, systemDark)).toBe(theme)
  })
})

describe('readPreference (DR-TH-02.2)', () => {
  it('is System with nothing stored', () => {
    expect(readPreference()).toBe('system')
  })

  it('is System for a value it doesn’t know', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'sepia')
    expect(readPreference()).toBe('system')
  })

  it('is System when storage can’t be read', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(readPreference()).toBe('system')
  })

  it('is the stored choice', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark')
    expect(readPreference()).toBe('dark')
  })
})

describe('useTheme', () => {
  it('applies the stored choice to <html> (FR-TH-003)', () => {
    mockSystem(false)
    localStorage.setItem(THEME_STORAGE_KEY, 'dark')
    const { result } = renderHook(() => useTheme())
    expect(result.current.preference).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('stores a new choice and applies it', () => {
    mockSystem(false)
    const { result } = renderHook(() => useTheme())
    act(() => result.current.setPreference('dark'))
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('still changes the theme when storage is blocked (DR-TH-02.2)', () => {
    mockSystem(false)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const { result } = renderHook(() => useTheme())
    act(() => result.current.setPreference('dark'))
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('follows the OS as it changes while the choice is System (FR-TH-002)', () => {
    const setSystemDark = mockSystem(false)
    renderHook(() => useTheme())
    expect(document.documentElement.dataset.theme).toBe('light')
    setSystemDark(true)
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('keeps an explicit choice when the OS changes', () => {
    const setSystemDark = mockSystem(false)
    localStorage.setItem(THEME_STORAGE_KEY, 'light')
    renderHook(() => useTheme())
    setSystemDark(true)
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('works without matchMedia, as light', () => {
    vi.stubGlobal('matchMedia', undefined)
    renderHook(() => useTheme())
    expect(document.documentElement.dataset.theme).toBe('light')
  })
})

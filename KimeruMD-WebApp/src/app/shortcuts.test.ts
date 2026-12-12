import { describe, expect, it } from 'vitest'
import { keyLabel, matchesShortcut, shortcutLabel } from '@/lib/shortcut'
import { shortcutGroups, shortcuts } from './shortcuts'

// The shortcut map (KIMP-017).

const keydown = (init: KeyboardEventInit) => new KeyboardEvent('keydown', init)

describe('shortcut labels and matching', () => {
  it('shows keys as Ctrl, Alt, Shift and the key, in that order', () => {
    expect(keyLabel('Mod-s')).toBe('Ctrl+S')
    expect(keyLabel('Mod-Alt-x')).toBe('Ctrl+Alt+X')
    expect(keyLabel('Mod-Shift-8')).toBe('Ctrl+Shift+8')
    expect(keyLabel('Alt-Shift-n')).toBe('Alt+Shift+N')
    expect(keyLabel('Mod-/')).toBe('Ctrl+/')
    expect(keyLabel('F2')).toBe('F2')
    expect(keyLabel('Alt-ArrowLeft')).toBe('Alt+Left')
    expect(shortcutLabel(shortcuts.redo)).toBe('Ctrl+Y')
  })

  it('matches exactly the shortcut’s modifiers', () => {
    expect(matchesShortcut(keydown({ key: 's', ctrlKey: true }), shortcuts.save)).toBe(true)
    expect(
      matchesShortcut(keydown({ key: 'S', ctrlKey: true, shiftKey: true }), shortcuts.save),
    ).toBe(false)
    expect(
      matchesShortcut(keydown({ key: 'S', ctrlKey: true, shiftKey: true }), shortcuts.saveACopy),
    ).toBe(true)
    expect(matchesShortcut(keydown({ key: 's' }), shortcuts.save)).toBe(false)
    // Cmd on a Mac is accepted where Ctrl is (OQ-01).
    expect(matchesShortcut(keydown({ key: 's', metaKey: true }), shortcuts.save)).toBe(true)
  })

  it('matches any of a shortcut’s keys, and a shifted digit by its key code', () => {
    expect(matchesShortcut(keydown({ key: 'y', ctrlKey: true }), shortcuts.redo)).toBe(true)
    expect(
      matchesShortcut(keydown({ key: 'Z', ctrlKey: true, shiftKey: true }), shortcuts.redo),
    ).toBe(true)
    expect(
      matchesShortcut(
        keydown({ key: '*', code: 'Digit8', ctrlKey: true, shiftKey: true }),
        shortcuts.bulletList,
      ),
    ).toBe(true)
  })
})

describe('the shortcut map (DR-KS-01.1, DR-KS-01.2, DR-KS-02.2)', () => {
  const all = Object.entries(shortcuts).flatMap(([name, shortcut]) =>
    shortcut.keys.map((key) => ({ name, label: keyLabel(key) })),
  )

  it('gives each key to one command only', () => {
    const seen = new Map<string, string>()
    for (const { name, label } of all) {
      expect(seen.get(label), `${label}: ${name} and ${seen.get(label)}`).toBeUndefined()
      seen.set(label, name)
    }
  })

  it('uses none of the keys the browser keeps for itself', () => {
    const reserved = ['Ctrl+N', 'Ctrl+T', 'Ctrl+W', 'Ctrl+Tab', 'Ctrl+Shift+N', 'Ctrl+Shift+T']
    for (const { name, label } of all) expect(reserved, name).not.toContain(label)
  })

  it('has the shortcuts in KIMP-017’s table', () => {
    const label = (name: keyof typeof shortcuts) => shortcutLabel(shortcuts[name])
    expect(label('save')).toBe('Ctrl+S')
    expect(label('saveACopy')).toBe('Ctrl+Shift+S')
    expect(label('openFolder')).toBe('Ctrl+O')
    expect(label('quickOpen')).toBe('Ctrl+P')
    expect(label('newFile')).toBe('Alt+N')
    expect(label('newFolder')).toBe('Alt+Shift+N')
    expect(label('rename')).toBe('F2')
    expect(label('delete')).toBe('Delete')
    expect(label('undo')).toBe('Ctrl+Z')
    expect(shortcuts.redo.keys.map(keyLabel)).toEqual(['Ctrl+Y', 'Ctrl+Shift+Z'])
    expect(label('pastePlainText')).toBe('Ctrl+Shift+V')
    expect(label('selectAll')).toBe('Ctrl+A')
    expect(label('bold')).toBe('Ctrl+B')
    expect(label('italic')).toBe('Ctrl+I')
    expect(label('strikethrough')).toBe('Ctrl+Alt+X')
    expect(label('inlineCode')).toBe('Ctrl+E')
    expect(label('link')).toBe('Ctrl+K')
    expect(label('paragraph')).toBe('Ctrl+Alt+0')
    for (const level of [1, 2, 3, 4, 5, 6] as const) {
      expect(label(`heading${level}`)).toBe(`Ctrl+Alt+${level}`)
    }
    expect(label('bulletList')).toBe('Ctrl+Shift+8')
    expect(label('orderedList')).toBe('Ctrl+Shift+7')
    expect(label('taskList')).toBe('Ctrl+Shift+9')
    expect(label('blockquote')).toBe('Ctrl+Shift+B')
    expect(label('codeBlock')).toBe('Ctrl+Alt+C')
    expect(label('toggleExplorer')).toBe('Ctrl+Shift+E')
    expect(label('toggleOutline')).toBe('Alt+Shift+O')
    expect(label('keyboardShortcuts')).toBe('Ctrl+/')
    expect(label('focusMenuBar')).toBe('F10')
  })

  it('lists every shortcut in the help dialog’s groups (DR-KS-03.1)', () => {
    expect(shortcutGroups.map((group) => group.title)).toEqual([
      'File',
      'Edit',
      'Inline',
      'Blocks',
      'View',
      'Help',
    ])
    const listed = new Set(shortcutGroups.flatMap((group) => group.entries.flatMap((e) => e.keys)))
    for (const { name, label } of all) expect(listed.has(label), name).toBe(true)
  })
})

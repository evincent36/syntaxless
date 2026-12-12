// A keyboard shortcut, written the way Milkdown and ProseMirror keymaps write keys ('Mod-Shift-s',
// 'Mod-Alt-1', 'F2'), so an editor shortcut can be given to Milkdown as it is (KIMP-017
// DR-KS-01.2). `Mod` is Ctrl (or Cmd on a Mac, untested: KIMP-017 OQ-01).

export interface Shortcut {
  /** The keys that run the command. The first is the one shown in labels. */
  keys: readonly string[]
}

interface ParsedKey {
  key: string
  ctrl: boolean
  alt: boolean
  shift: boolean
}

function parse(spec: string): ParsedKey {
  const parts = spec.split('-')
  // A trailing '-' means the key itself is '-'.
  const key = parts.at(-1) === '' ? '-' : parts.at(-1)!
  const modifiers = new Set(parts.slice(0, parts.at(-1) === '' ? -2 : -1))
  return {
    key,
    ctrl: modifiers.has('Mod') || modifiers.has('Ctrl'),
    alt: modifiers.has('Alt'),
    shift: modifiers.has('Shift'),
  }
}

const keyNames: Record<string, string> = {
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  PageUp: 'PgUp',
  PageDown: 'PgDn',
}

/** One key as shown to the user: 'Mod-Alt-x' is 'Ctrl+Alt+X'. */
export function keyLabel(spec: string): string {
  const { key, ctrl, alt, shift } = parse(spec)
  const name = keyNames[key] ?? (key.length === 1 ? key.toUpperCase() : key)
  return [ctrl && 'Ctrl', alt && 'Alt', shift && 'Shift', name].filter(Boolean).join('+')
}

/** The shortcut as shown in menus, tooltips and the help dialog: its first key. */
export function shortcutLabel(shortcut: Shortcut): string {
  return keyLabel(shortcut.keys[0])
}

/** Whether a keydown is one of the shortcut's keys. */
export function matchesShortcut(event: KeyboardEvent, shortcut: Shortcut): boolean {
  return shortcut.keys.some((spec) => {
    const { key, ctrl, alt, shift } = parse(spec)
    const sameKey =
      event.key.toLowerCase() === key.toLowerCase() ||
      // With Shift, a digit key gives its symbol ('*' for Shift+8 on a US keyboard).
      (/^\d$/.test(key) && event.code === `Digit${key}`)
    return (
      sameKey &&
      (event.ctrlKey || event.metaKey) === ctrl &&
      event.altKey === alt &&
      event.shiftKey === shift
    )
  })
}

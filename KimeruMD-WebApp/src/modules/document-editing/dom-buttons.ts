import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

// Helpers for the buttons Kimeru-MarkDown adds to Crepe's toolbars (tables, images, code blocks and the
// block handle). Crepe has no way to add buttons to them, so they are added to its DOM.

type IconComponent = ComponentType<{ size?: number; style?: object }>

/**
 * A Lucide icon as markup. Crepe fills its own icons; Lucide's are drawn with strokes, so the
 * fill is turned off and the stroke set (inline, so it wins over Crepe's `fill` rules).
 */
export function iconMarkup(component: IconComponent, size: number, stroke = 'currentColor') {
  return renderToStaticMarkup(createElement(component, { size, style: { fill: 'none', stroke } }))
}

/**
 * Calls `ensure(element)` now and whenever `element`'s children change. Crepe draws its toolbars
 * with Vue, which can add or replace children without an editor transaction (the code block's
 * preview toggle, the block handle's first showing), so a button added on `update` alone could be
 * missing or out of place.
 */
const watched = new WeakSet<Element>()
export function keepEnsured(element: Element, ensure: (element: Element) => void) {
  ensure(element)
  if (watched.has(element)) return
  watched.add(element)
  new MutationObserver(() => ensure(element)).observe(element, { childList: true })
}

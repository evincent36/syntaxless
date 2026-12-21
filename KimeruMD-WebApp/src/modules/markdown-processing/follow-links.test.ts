import { linkTooltipAPI } from '@milkdown/kit/component/link-tooltip'
import { editorViewCtx } from '@milkdown/kit/core'
import { describe, expect, it, vi } from 'vitest'
import { findHeading, headingAnchor, scrollToHeading } from '@/modules/document-editing'
import { type OpenDocument, withDocument } from './test-helpers'

// Following links in the editor (KIMP-029): what a Ctrl+click follows, the URL field's file
// suggestions, and scrolling to a heading. Following never changes the document.

const DOC = [
  '# Kimeru-MarkDown',
  '',
  'See [the ADR](../decisions/ADR-0001.md#context "ADR") and **[bold](https://x.com) link**.',
  '',
  '@docs/04-development/workflow.md and `@not/an-import.md` in code.',
  '',
  '## Open questions',
  '',
  'Text.',
  '',
  '## Open questions',
  '',
  '### What’s next? (v2)',
  '',
].join('\n')

/** The position of the first occurrence of `text`, plus `offset`. */
function posOf(opened: OpenDocument, text: string, offset = 1): number {
  let found: number | null = null
  opened.doc().descendants((node, pos) => {
    if (found === null && node.isText && node.text!.includes(text))
      found = pos + node.text!.indexOf(text) + offset
  })
  if (found === null) throw new Error(`"${text}" isn't in the document`)
  return found
}

/** A click at `pos` through the editor's click handlers; true if one took it. */
function clickAt(opened: OpenDocument, pos: number, keys: { ctrl?: boolean; meta?: boolean }) {
  return opened.crepe.editor.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    const event = new MouseEvent('click', { ctrlKey: !!keys.ctrl, metaKey: !!keys.meta, button: 0 })
    return view.someProp('handleClick', (handle) => handle(view, pos, event)) ?? false
  })
}

const options = (follow: (href: string) => void, suggestions = () => [] as string[]) => ({
  links: { follow, suggestions },
})

describe('Ctrl+click follows (DR-FL-01.1)', () => {
  it('a link’s URL, with Ctrl or Cmd; a plain click only places the cursor', async () => {
    const follow = vi.fn()
    await withDocument(
      DOC,
      (opened) => {
        expect(clickAt(opened, posOf(opened, 'the ADR'), {})).toBe(false)
        expect(follow).not.toHaveBeenCalled()
        expect(clickAt(opened, posOf(opened, 'the ADR'), { ctrl: true })).toBe(true)
        expect(follow).toHaveBeenLastCalledWith('../decisions/ADR-0001.md#context')
        clickAt(opened, posOf(opened, 'bold'), { meta: true })
        expect(follow).toHaveBeenLastCalledWith('https://x.com')
        // Plain text isn't followed.
        expect(clickAt(opened, posOf(opened, 'Text.'), { ctrl: true })).toBe(false)
        expect(follow).toHaveBeenCalledTimes(2)
        expect(opened.save()).toBe(DOC)
      },
      options(follow),
    )
  })

  it('an @path import, without its @; not in code (DR-FL-01.3)', async () => {
    const follow = vi.fn()
    await withDocument(
      DOC,
      (opened) => {
        expect(clickAt(opened, posOf(opened, '@docs', 3), { ctrl: true })).toBe(true)
        expect(follow).toHaveBeenLastCalledWith('docs/04-development/workflow.md')
        expect(clickAt(opened, posOf(opened, '@not', 3), { ctrl: true })).toBe(false)
        expect(follow).toHaveBeenCalledTimes(1)
      },
      options(follow),
    )
  })

  it('nothing, in an editor without a workspace', async () => {
    await withDocument(DOC, (opened) => {
      expect(clickAt(opened, posOf(opened, 'the ADR'), { ctrl: true })).toBe(false)
    })
  })
})

describe('the URL field suggests workspace files (DR-FL-01.6)', () => {
  it('fills a datalist for the URL field when it gets the focus', async () => {
    const suggestions = vi.fn(() => ['../CLAUDE.md', 'guide.md'])
    await withDocument(
      'Plain words.\n',
      (opened) => {
        const input = opened.crepe.editor.action((ctx) => {
          ctx.get(linkTooltipAPI.key).addLink(1, 6)
          return ctx
            .get(editorViewCtx)
            .dom.parentElement!.querySelector('.milkdown-link-edit input')
        }) as HTMLInputElement
        input.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
        const list = document.getElementById(input.getAttribute('list')!)!
        expect(list.tagName).toBe('DATALIST')
        expect([...list.querySelectorAll('option')].map((option) => option.value)).toEqual([
          '../CLAUDE.md',
          'guide.md',
        ])
      },
      options(vi.fn(), suggestions),
    )
  })
})

describe('headings (HLR-FL-02)', () => {
  it('anchors follow GitHub’s rules (DR-FL-02.2)', () => {
    expect(headingAnchor('Open questions')).toBe('open-questions')
    expect(headingAnchor('What’s next? (v2)')).toBe('whats-next-v2')
    expect(headingAnchor('KIMP-029 Follow links')).toBe('kimp-029-follow-links')
    expect(headingAnchor('snake_case and `code`')).toBe('snake_case-and-code')
    expect(headingAnchor('Café menu')).toBe('café-menu')
    expect(headingAnchor('A  B')).toBe('a--b')
  })

  it('repeated headings get -1, -2; case is ignored', async () => {
    await withDocument(DOC, (opened) => {
      const doc = opened.doc()
      const first = findHeading(doc, 'open-questions')
      const second = findHeading(doc, 'open-questions-1')
      expect(first).not.toBeNull()
      expect(second).toBeGreaterThan(first!)
      expect(findHeading(doc, 'Open-Questions')).toBe(first)
      expect(findHeading(doc, 'whats-next-v2')).not.toBeNull()
      expect(findHeading(doc, 'missing')).toBeNull()
    })
  })

  it('scrolling to a heading puts the cursor there and leaves the document as it was (DR-FL-02.1)', async () => {
    await withDocument(DOC, (opened) => {
      opened.crepe.editor.action((ctx) => {
        const view = ctx.get(editorViewCtx)
        expect(scrollToHeading(view, 'open-questions-1')).toBe(true)
        expect(view.state.selection.$from.parent.textContent).toBe('Open questions')
        expect(view.state.selection.$from.index(0)).toBe(5)
        const before = view.state.selection.from
        expect(scrollToHeading(view, 'missing')).toBe(false)
        expect(view.state.selection.from).toBe(before)
      })
      expect(opened.save()).toBe(DOC)
    })
  })
})

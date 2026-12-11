import { linkTooltipAPI, linkTooltipState } from '@milkdown/kit/component/link-tooltip'
import { editorViewCtx } from '@milkdown/kit/core'
import { describe, expect, it } from 'vitest'
import { linkAt } from '@/modules/document-editing'
import {
  blockEnds,
  cursorAt,
  type OpenDocument,
  press,
  replaceLines,
  select,
  selectText,
  type,
  withDocument,
} from './test-helpers'

// Links (KIMP-012): Ctrl+K and Crepe's URL field, paste over a selection, Remove link, and saving
// links in every form with only the edited block's lines changed.

const DOC = [
  'Plain words here.',
  '',
  'See [the docs](docs/a.md "Docs") and **[bold](https://x.com) link**.',
  '',
  'Last paragraph.',
  '',
].join('\n')

const ctrl = { ctrl: true }
const nextTick = () => new Promise((resolve) => setTimeout(resolve))

const mode = (opened: OpenDocument) =>
  opened.crepe.editor.action((ctx) => ctx.get(linkTooltipState.key).mode)

/** Crepe's URL field, which the link tooltip draws next to the editor. */
function urlField(opened: OpenDocument): HTMLInputElement {
  return opened.crepe.editor.action((ctx) => {
    const root = ctx.get(editorViewCtx).dom.parentElement!
    return root.querySelector<HTMLInputElement>('.milkdown-link-edit input')!
  })
}

/** Types `url` into the URL field and presses Enter, as the user would. */
function confirmUrl(opened: OpenDocument, url: string) {
  const input = urlField(opened)
  input.value = url
  input.dispatchEvent(new Event('input'))
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
}

/** Pastes `text` as plain text through the editor's DOM paste handlers. Returns whether one took it. */
function paste(opened: OpenDocument, text: string): boolean {
  return opened.crepe.editor.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    const event = new Event('paste', { cancelable: true }) as ClipboardEvent
    Object.defineProperty(event, 'clipboardData', {
      value: { getData: (kind: string) => (kind === 'text/plain' ? text : '') },
    })
    return view.someProp('handleDOMEvents', (handlers) => handlers.paste?.(view, event)) ?? false
  })
}

describe('Ctrl+K opens the URL field (DR-LK-01.1, FR-LK-001)', () => {
  it('links the selected text to the URL typed', async () => {
    await withDocument(DOC, (opened) => {
      selectText(opened, 'words')
      expect(press(opened, 'k', ctrl)).toBe(true)
      expect(mode(opened)).toBe('edit')
      expect(urlField(opened).value).toBe('')
      confirmUrl(opened, 'https://example.com')
      expect(mode(opened)).toBe('preview')
      expect(opened.save()).toBe(
        replaceLines(DOC, 'Plain words', 'Plain [words](https://example.com)'),
      )
    })
  })

  it('with nothing selected, inserts the URL as the link text (written as an autolink)', async () => {
    await withDocument(DOC, (opened) => {
      cursorAt(opened, 2)
      press(opened, 'k', ctrl)
      confirmUrl(opened, 'https://example.com')
      expect(opened.save()).toBe(
        replaceLines(DOC, 'Last paragraph.', 'Last paragraph.<https://example.com>'),
      )
    })
  })

  it('in a link, edits that link: the field shows its URL, and the text and title are kept', async () => {
    await withDocument(DOC, async (opened) => {
      selectText(opened, 'the docs')
      const { from } = opened.crepe.editor.action((ctx) => ctx.get(editorViewCtx).state.selection)
      select(opened, from + 1)
      press(opened, 'k', ctrl)
      await nextTick() // Crepe's field is a Vue component, which updates on the next tick.
      expect(urlField(opened).value).toBe('docs/a.md')
      confirmUrl(opened, 'docs/b.md')
      expect(opened.save()).toBe(
        replaceLines(DOC, '[the docs](docs/a.md "Docs")', '[the docs](docs/b.md "Docs")'),
      )
    })
  })

  it('an empty or unsafe URL changes nothing', async () => {
    await withDocument(DOC, (opened) => {
      selectText(opened, 'words')
      press(opened, 'k', ctrl)
      confirmUrl(opened, '')
      selectText(opened, 'words')
      press(opened, 'k', ctrl)
      confirmUrl(opened, 'javascript:alert(1)')
      expect(opened.save()).toBe(DOC)
    })
  })

  it('Escape leaves the field without a change', async () => {
    await withDocument(DOC, (opened) => {
      selectText(opened, 'words')
      press(opened, 'k', ctrl)
      const input = urlField(opened)
      input.value = 'https://example.com'
      input.dispatchEvent(new Event('input'))
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      expect(mode(opened)).toBe('preview')
      expect(opened.save()).toBe(DOC)
    })
  })
})

describe('the link at the cursor', () => {
  it('spans the whole link, across formatting inside it', async () => {
    await withDocument('A [plain **bold** end](u) here.\n', (opened) => {
      opened.crepe.editor.action((ctx) => {
        const { state } = ctx.get(editorViewCtx)
        // "A " is 2 characters; the paragraph's content starts at 1.
        const link = linkAt(ctx, state, 10)!
        expect(state.doc.textBetween(link.from, link.to)).toBe('plain bold end')
        expect(link.mark.attrs.href).toBe('u')
        // Next to the link counts too, so Ctrl+K at its end edits it.
        expect(linkAt(ctx, state, link.to)).toEqual(link)
        expect(linkAt(ctx, state, link.to + 1)).toBeNull()
        expect(linkAt(ctx, state, 3)).toEqual(link)
        expect(linkAt(ctx, state, 2)).toBeNull()
      })
    })
  })
})

describe('pasting a URL over selected text makes it a link (FR-LK-002)', () => {
  it('links the selection and keeps its text', async () => {
    await withDocument(DOC, (opened) => {
      selectText(opened, 'words')
      expect(paste(opened, ' https://example.com/a?b=1 ')).toBe(true)
      expect(opened.save()).toBe(
        replaceLines(DOC, 'Plain words', 'Plain [words](https://example.com/a?b=1)'),
      )
    })
  })

  it('a mailto: URL too, and it replaces a link already there', async () => {
    await withDocument(DOC, (opened) => {
      selectText(opened, 'bold')
      expect(paste(opened, 'mailto:a@b.c')).toBe(true)
      expect(opened.save()).toBe(replaceLines(DOC, '(https://x.com)', '(mailto:a@b.c)'))
    })
  })

  it('other text, a cursor with no selection, and a selection across blocks are left to the normal paste', async () => {
    await withDocument(DOC, (opened) => {
      selectText(opened, 'words')
      expect(paste(opened, 'not a url')).toBe(false)
      expect(paste(opened, 'docs/a.md')).toBe(false)
      expect(paste(opened, 'https://a.com and more')).toBe(false)
      cursorAt(opened, 0)
      expect(paste(opened, 'https://example.com')).toBe(false)
      select(opened, 3, blockEnds(opened.doc())[1]!)
      expect(paste(opened, 'https://example.com')).toBe(false)
      expect(opened.save()).toBe(DOC)
    })
  })
})

describe('Remove link keeps the text (FR-LK-003)', () => {
  it('removes only the link, as the popover calls it', async () => {
    await withDocument(DOC, (opened) => {
      opened.crepe.editor.action((ctx) => {
        const { state } = ctx.get(editorViewCtx)
        let pos = 0
        state.doc.descendants((node, at) => {
          if (node.isText && node.text === 'the docs') pos = at
        })
        const link = linkAt(ctx, state, pos + 1)!
        ctx.get(linkTooltipAPI.key).removeLink(link.from, link.to)
      })
      expect(opened.save()).toBe(replaceLines(DOC, '[the docs](docs/a.md "Docs")', 'the docs'))
    })
  })
})

describe('link syntax on save (HLR-LK-02)', () => {
  const FORMS = [
    'A [reference link][ref] here.',
    '',
    'An autolink <https://example.com> here.',
    '',
    'A [titled](https://example.com "Title") link.',
    '',
    'An [angle](<https://example.com/a b>) link.',
    '',
    'A bare https://bare.example.com link.',
    '',
    'A [collapsed][] and [shortcut] link.',
    '',
    'A [relative](docs/a.md#x) link.',
    '',
    '[ref]: https://example.com/ref "Ref title"',
    '[collapsed]: https://example.com/c',
    '[shortcut]: https://example.com/s',
    '',
  ].join('\n')

  it('untouched, every form is saved as it was (DR-LK-02.1)', async () => {
    await withDocument(FORMS, (opened) => {
      expect(opened.save()).toBe(FORMS)
    })
  })

  it('editing other blocks keeps each link form and its definitions (DR-LK-02.1)', async () => {
    await withDocument(FORMS, (opened) => {
      // Edit only the relative-link paragraph.
      type(opened, blockEnds(opened.doc())[6]!, ' X')
      expect(opened.save()).toBe(
        replaceLines(FORMS, 'A [relative](docs/a.md#x) link.', 'A [relative](docs/a.md#x) link. X'),
      )
    })
  })

  it('in an edited block, titles, angle URLs and autolinks are kept; references become inline and bare URLs get brackets (DR-LK-02.1, DR-LK-02.2)', async () => {
    await withDocument(FORMS, (opened) => {
      const ends = blockEnds(opened.doc())
      for (let i = ends.length - 1; i >= 0; i--) if (ends[i] != null) type(opened, ends[i]!, ' X')
      expect(opened.save()).toBe(
        [
          'A [reference link](https://example.com/ref "Ref title") here. X',
          '',
          'An autolink <https://example.com> here. X',
          '',
          'A [titled](https://example.com "Title") link. X',
          '',
          'An [angle](<https://example.com/a b>) link. X',
          '',
          'A bare <https://bare.example.com> link. X',
          '',
          'A [collapsed](https://example.com/c) and [shortcut](https://example.com/s) link. X',
          '',
          'A [relative](docs/a.md#x) link. X',
          '',
        ].join('\n'),
      )
    })
  })

  it('a definition another block still uses is kept', async () => {
    const text = ['First [a][ref].', '', 'Second [b][ref].', '', '[ref]: https://r.com', ''].join(
      '\n',
    )
    await withDocument(text, (opened) => {
      type(opened, blockEnds(opened.doc())[0]!, ' X')
      expect(opened.save()).toBe(
        replaceLines(text, 'First [a][ref].', 'First [a](https://r.com). X'),
      )
    })
  })

  it('a new link is written inline (DR-LK-02.3)', async () => {
    await withDocument(FORMS, (opened) => {
      selectText(opened, 'autolink')
      paste(opened, 'https://new.com')
      expect(opened.save()).toBe(
        replaceLines(FORMS, 'An autolink <', 'An [autolink](https://new.com) <'),
      )
    })
  })
})

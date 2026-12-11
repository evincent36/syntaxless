import { commandsCtx, editorViewCtx, schemaCtx } from '@milkdown/kit/core'
import { uploadConfig } from '@milkdown/kit/plugin/upload'
import { describe, expect, it } from 'vitest'
import {
  type EditorImages,
  insertImageCommand,
  removeImageCommand,
  updateImageCommand,
} from '@/modules/document-editing'
import {
  blockEnds,
  cursorAt,
  type OpenDocument,
  replaceLines,
  select,
  selectText,
  type,
  withDocument,
} from './test-helpers'

// Images (KIMP-013): saving image syntax with only the edited block's lines changed, inserting,
// editing and removing image blocks, the image dialog's triggers, and pasting and dropping image
// files into the workspace.

const DOC = [
  'Intro.',
  '',
  '![Tree view](tree_view.png "The explorer")',
  '',
  '![](images/no-alt.png)',
  '',
  'Text with ![inline](icon.png) image.',
  '',
  '![ref image][img]',
  '',
  '![angle](<images/a b.png>)',
  '',
  '<img src="a.png" width="200">',
  '',
  '[![badge](https://img.shields.io/x.svg)](https://ci.example.com)',
  '',
  'Last paragraph.',
  '',
  '[img]: ./image.png "Ref"',
  '',
].join('\n')

/** The position of the `index`th image block. */
function imageBlock(opened: OpenDocument, index: number): number {
  const found: number[] = []
  opened.doc().forEach((node, offset) => {
    if (node.type.name === 'image-block') found.push(offset)
  })
  return found[index]
}

describe('image syntax on save (DR-IM-01.2, DR-IM-01.3)', () => {
  it('untouched, every form is saved as it was', async () => {
    await withDocument(DOC, (opened) => {
      expect(opened.save()).toBe(DOC)
    })
  })

  it('editing the text around images changes only that paragraph; an inline image in it is kept', async () => {
    await withDocument(DOC, (opened) => {
      const ends = blockEnds(opened.doc())
      for (let i = ends.length - 1; i >= 0; i--) if (ends[i] != null) type(opened, ends[i]!, ' X')
      expect(opened.save()).toBe(
        DOC.replace('Intro.', 'Intro. X')
          .replace('![inline](icon.png) image.', '![inline](icon.png) image. X')
          .replace('Last paragraph.', 'Last paragraph. X'),
      )
    })
  })

  it('editing an image keeps its title; a reference image becomes inline (ADR-0002)', async () => {
    await withDocument(DOC, (opened) => {
      opened.crepe.editor.action((ctx) => {
        const commands = ctx.get(commandsCtx)
        commands.call(updateImageCommand.key, {
          pos: imageBlock(opened, 0),
          src: 'tree_view.png',
          alt: 'The explorer panel',
        })
        commands.call(updateImageCommand.key, {
          pos: imageBlock(opened, 2),
          src: './image.png',
          alt: 'renamed',
        })
      })
      expect(opened.save()).toBe(
        DOC.replace('![Tree view]', '![The explorer panel]')
          .replace('![ref image][img]', '![renamed](./image.png "Ref")')
          .replace('\n[img]: ./image.png "Ref"\n', ''),
      )
    })
  })
})

describe('inserting an image (DR-IM-02.1, FR-IM-005)', () => {
  it('in an empty paragraph, the image takes its place', async () => {
    await withDocument('First.\n', (opened) => {
      // An empty paragraph after the first, with the cursor in it.
      opened.crepe.editor.action((ctx) => {
        const view = ctx.get(editorViewCtx)
        const { tr, schema, doc } = view.state
        view.dispatch(tr.insert(doc.content.size, schema.nodes.paragraph.create()))
      })
      select(opened, opened.doc().content.size - 1)
      opened.crepe.editor.action((ctx) =>
        ctx.get(commandsCtx).call(insertImageCommand.key, { src: 'images/new.png', alt: 'New' }),
      )
      // The image replaced the empty paragraph; Crepe keeps a new one after a final image.
      expect(opened.doc().child(1).type.name).toBe('image-block')
      expect(opened.save()).toBe('First.\n\n![New](images/new.png)\n')
    })
  })

  it('in a paragraph with text, the image goes after it; other lines are unchanged', async () => {
    await withDocument(DOC, (opened) => {
      cursorAt(opened, 0)
      opened.crepe.editor.action((ctx) =>
        ctx.get(commandsCtx).call(insertImageCommand.key, { src: 'images/new.png', alt: '' }),
      )
      expect(opened.save()).toBe(replaceLines(DOC, 'Intro.\n', 'Intro.\n\n![](images/new.png)\n'))
    })
  })

  it('a path is required', async () => {
    await withDocument(DOC, (opened) => {
      cursorAt(opened, 0)
      const done = opened.crepe.editor.action((ctx) =>
        ctx.get(commandsCtx).call(insertImageCommand.key, { src: '', alt: 'x' }),
      )
      expect(done).toBe(false)
      expect(opened.save()).toBe(DOC)
    })
  })
})

describe('editing and removing an image (DR-IM-02.2)', () => {
  it('Edit changes the path and alt text, and keeps the caption (title)', async () => {
    await withDocument(DOC, (opened) => {
      opened.crepe.editor.action((ctx) =>
        ctx.get(commandsCtx).call(updateImageCommand.key, {
          pos: imageBlock(opened, 0),
          src: 'docs/tree view.png',
          alt: 'Tree',
        }),
      )
      expect(opened.save()).toBe(
        replaceLines(
          DOC,
          '![Tree view](tree_view.png "The explorer")',
          '![Tree](<docs/tree view.png> "The explorer")',
        ),
      )
    })
  })

  it('Edit with the same path and alt changes nothing', async () => {
    await withDocument(DOC, (opened) => {
      opened.crepe.editor.action((ctx) =>
        ctx.get(commandsCtx).call(updateImageCommand.key, {
          pos: imageBlock(opened, 1),
          src: 'images/no-alt.png',
          alt: '',
        }),
      )
      expect(opened.save()).toBe(DOC)
    })
  })

  it('Remove deletes only the image', async () => {
    await withDocument(DOC, (opened) => {
      opened.crepe.editor.action((ctx) =>
        ctx.get(commandsCtx).call(removeImageCommand.key, imageBlock(opened, 1)),
      )
      expect(opened.save()).toBe(replaceLines(DOC, '![](images/no-alt.png)\n\n', ''))
    })
  })

  it('Edit and Remove do nothing on a position that is not an image', async () => {
    await withDocument(DOC, (opened) => {
      opened.crepe.editor.action((ctx) => {
        const commands = ctx.get(commandsCtx)
        expect(commands.call(removeImageCommand.key, 0)).toBe(false)
        expect(commands.call(updateImageCommand.key, { pos: 0, src: 'a.png', alt: '' })).toBe(false)
      })
      expect(opened.save()).toBe(DOC)
    })
  })
})

/** An images service that records saves and answers with `images/<name>`. */
function fakeImages(): EditorImages & { saved: [string, boolean][] } {
  const saved: [string, boolean][] = []
  return {
    saved,
    resolve: async (src) => src,
    list: async () => ['images/a.png'],
    save: async (file, fromClipboard) => {
      saved.push([file.name, fromClipboard])
      return file.name === 'refused.png' ? null : `images/${file.name}`
    },
  }
}

/**
 * Pastes or drops `files` the way Crepe's upload plugin does: it asks where to insert, calls the
 * uploader, and puts what that returns there. (jsdom has no ClipboardEvent or DragEvent, which the
 * plugin's own handlers check for; the real paste and drop are in images.spec.ts.)
 */
async function transfer(opened: OpenDocument, kind: 'paste' | 'drop', files: File[]) {
  const { ctx, config, pos } = opened.crepe.editor.action((ctx) => {
    const config = ctx.get(uploadConfig.key)
    const at = ctx.get(editorViewCtx).state.selection.from
    return { ctx, config, pos: config.getInsertPos!(new Event(kind) as DragEvent, ctx, at) }
  })
  const list = Object.assign([...files], { item: (i: number) => files[i] }) as unknown as FileList
  const nodes = await config.uploader(list, ctx.get(schemaCtx), ctx, pos)
  const view = ctx.get(editorViewCtx)
  view.dispatch(view.state.tr.replaceWith(pos, pos, nodes))
}

const png = (name: string) => new File([new Uint8Array([1])], name, { type: 'image/png' })

describe('pasting and dropping image files (HLR-IM-03)', () => {
  it('a pasted image is saved as clipboard data and inserted after the cursor’s paragraph (DR-IM-03.1)', async () => {
    const images = fakeImages()
    await withDocument(
      DOC,
      async (opened) => {
        selectText(opened, 'Intro')
        await transfer(opened, 'paste', [png('image.png')])
        expect(images.saved).toEqual([['image.png', true]])
        expect(opened.save()).toBe(
          replaceLines(DOC, 'Intro.\n', 'Intro.\n\n![](images/image.png)\n'),
        )
      },
      { images },
    )
  })

  it('dropped images are saved as dropped files, each inserted', async () => {
    const images = fakeImages()
    await withDocument(
      'Only.\n',
      async (opened) => {
        cursorAt(opened, 0)
        await transfer(opened, 'drop', [png('a.png'), png('b.png')])
        expect(images.saved).toEqual([
          ['a.png', false],
          ['b.png', false],
        ])
        expect(opened.save()).toBe('Only.\n\n![](images/a.png)\n\n![](images/b.png)\n')
      },
      { images },
    )
  })

  it('an image that could not be saved, and a file that is not an image, insert nothing (FR-IM-007)', async () => {
    const images = fakeImages()
    await withDocument(
      DOC,
      async (opened) => {
        cursorAt(opened, 0)
        const text = new File(['hi'], 'notes.txt', { type: 'text/plain' })
        await transfer(opened, 'paste', [png('refused.png'), text])
        expect(images.saved).toEqual([['refused.png', true]])
        expect(opened.save()).toBe(DOC)
      },
      { images },
    )
  })
})

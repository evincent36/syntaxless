import type { EditorView } from '@milkdown/kit/prose/view'

// Edit > Cut, Copy, Paste and Paste as plain text (KIMP-006 FR-MN-002). Cut and copy are the
// browser's own, so ProseMirror writes the clipboard as it does for Ctrl+X and Ctrl+C. A page can
// only read the clipboard through the clipboard API, which asks for permission the first time
// (OQ-04); what it reads is pasted through the editor's normal paste handling.

export type ClipboardAction = 'cut' | 'copy'

export function clipboardCommand(view: EditorView, action: ClipboardAction): boolean {
  view.focus()
  return document.execCommand(action)
}

/** The clipboard's text, HTML and images, as a paste event would carry them. */
async function readClipboard(withImages: boolean): Promise<DataTransfer> {
  const data = new DataTransfer()
  for (const item of await navigator.clipboard.read()) {
    for (const type of item.types) {
      const blob = await item.getType(type)
      if (type === 'text/plain' || type === 'text/html') {
        data.setData(type, await blob.text())
      } else if (withImages && type.startsWith('image/')) {
        data.items.add(new File([blob], `image.${type.slice('image/'.length)}`, { type }))
      }
    }
  }
  return data
}

/**
 * Pastes the clipboard. A paste goes through the same handlers as Ctrl+V: a URL over selected
 * text makes a link, an image is saved next to the file, and Markdown text is parsed. A plain
 * paste goes through ProseMirror's plain-text paste, as Ctrl+Shift+V does. Returns false if the
 * clipboard can't be read, such as when the user refuses permission.
 */
export async function pasteFromClipboard(view: EditorView, plain: boolean): Promise<boolean> {
  let data: DataTransfer
  try {
    data = await readClipboard(!plain)
  } catch {
    view.focus()
    return false
  }
  view.focus()
  const event = new ClipboardEvent('paste', {
    clipboardData: data,
    bubbles: true,
    cancelable: true,
  })
  if (plain) return view.pasteText(data.getData('text/plain'), event)
  view.dom.dispatchEvent(event)
  return true
}

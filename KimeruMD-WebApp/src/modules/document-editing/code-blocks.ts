// Code blocks (KIMP-014) and their highlighting (KIMP-036), configured through Crepe's CodeMirror
// feature: the language list its picker and highlighter use, Tab's indent unit, and a language
// typed into the picker that isn't in its list.
import { indentUnit, LanguageDescription } from '@codemirror/language'
import { languages as codeMirrorLanguages } from '@codemirror/language-data'
import { EditorState, type Extension } from '@codemirror/state'
import { editorViewCtx } from '@milkdown/kit/core'
import type { Editor } from '@milkdown/kit/core'
import { $prose } from '@milkdown/kit/utils'
import { Plugin } from '@milkdown/kit/prose/state'

/**
 * The common languages, first in the picker, with the short name written into the info string
 * (KIMP-014 FR-CB-002) and the extra names they highlight under (KIMP-036 FR-SH-004).
 */
const commonLanguages: { name: string; id: string; alias?: string[] }[] = [
  { name: 'Shell', id: 'bash' },
  { name: 'PowerShell', id: 'powershell', alias: ['ps1', 'pwsh', 'ps'] },
  { name: 'TypeScript', id: 'ts' },
  { name: 'TSX', id: 'tsx' },
  { name: 'JavaScript', id: 'js' },
  { name: 'JSX', id: 'jsx' },
  { name: 'JSON', id: 'json' },
  { name: 'YAML', id: 'yaml' },
  { name: 'C#', id: 'csharp' },
  { name: 'Markdown', id: 'md', alias: ['mkd'] },
  { name: 'HTML', id: 'html' },
  { name: 'CSS', id: 'css' },
  { name: 'SQL', id: 'sql' },
  { name: 'XML', id: 'xml' },
]

/** A language's short lowercase name with no spaces, which is what goes in the info string. */
function shortName(language: LanguageDescription): string {
  const common = commonLanguages.find((it) => it.name === language.name)
  if (common) return common.id
  const lower = language.name.toLowerCase()
  const candidates = [lower, ...language.alias].filter((name) => !/\s/.test(name))
  return candidates[0] ?? lower.replace(/\s+/g, '-')
}

/** Display names for the picker, by short name. */
const displayNames = new Map<string, string>()

/**
 * CodeMirror's languages renamed to their short names, common ones first. Crepe's picker writes a
 * language's `name` into the file and finds the highlighter by alias, so every description lists
 * its short name, its original name and its original aliases. Loading stays on demand
 * (KIMP-036 DR-SH-01.4): `load` defers to CodeMirror's description.
 */
export const codeLanguages: LanguageDescription[] = (() => {
  const order = (language: LanguageDescription) => {
    const index = commonLanguages.findIndex((it) => it.name === language.name)
    return index === -1 ? commonLanguages.length : index
  }
  const sorted = [...codeMirrorLanguages].sort((a, b) => order(a) - order(b))
  return sorted.map((language) => {
    const id = shortName(language)
    displayNames.set(id, language.name)
    const extra = commonLanguages.find((it) => it.name === language.name)?.alias ?? []
    const alias = [...new Set([id, language.name.toLowerCase(), ...language.alias, ...extra])]
    return LanguageDescription.of({
      name: id,
      alias,
      extensions: language.extensions,
      load: () => language.load(),
    })
  })
})()

/** The picker shows the language's full name beside the short name it writes: `TypeScript (ts)`. */
export function renderLanguage(id: string): string {
  const name = displayNames.get(id)
  return name && name.toLowerCase() !== id ? `${name} (${id})` : id
}

/**
 * `Tab` indents with a tab character when a line of the block already starts with one (a Makefile,
 * say), and with 2 spaces otherwise (KIMP-014 FR-CB-001). Crepe's keymap binds Tab to CodeMirror's
 * `indentMore`, which indents by this unit.
 */
export const blockIndentUnit: Extension = indentUnit.compute(['doc'], (state: EditorState) =>
  /^\t/m.test(state.doc.toString()) ? '\t' : '  ',
)

/**
 * What the picker's search text sets the language to when Enter is pressed (KIMP-014 FR-CB-003):
 * a listed language's short name when the text names one, otherwise the text as typed. Only the
 * first word is used, because a space ends the language in an info string. Null for no text.
 */
export function languageFromSearch(text: string): string | null {
  const typed = text.trim().split(/\s+/)[0]
  if (!typed) return null
  const lower = typed.toLowerCase()
  const listed = codeLanguages.find((it) => it.name === lower || it.alias.includes(lower))
  return listed ? listed.name : typed
}

/**
 * Enter in the language picker's search box applies the typed language. Crepe's picker only
 * accepts a click on (or Enter in) its list. The picker is closed by its own button afterwards.
 */
const customLanguagePlugin = $prose(
  (ctx) =>
    new Plugin({
      view: (view) => {
        const onKeyDown = (event: KeyboardEvent) => {
          const target = event.target
          if (event.key !== 'Enter' || !(target instanceof HTMLInputElement)) return
          if (!target.matches('.milkdown-code-block .language-picker .search-input')) return
          const language = languageFromSearch(target.value)
          if (language === null) return
          const block = target.closest('.milkdown-code-block')
          event.preventDefault()
          event.stopPropagation()
          const editorView = ctx.get(editorViewCtx)
          editorView.state.doc.descendants((node, pos) => {
            if (node.type.name !== 'code_block') return true
            if (editorView.nodeDOM(pos) === block) {
              editorView.dispatch(editorView.state.tr.setNodeAttribute(pos, 'language', language))
            }
            return false
          })
          block?.querySelector<HTMLButtonElement>('.language-button')?.click()
        }
        view.dom.addEventListener('keydown', onKeyDown, true)
        return { destroy: () => view.dom.removeEventListener('keydown', onKeyDown, true) }
      },
    }),
)

/** Adds the code block behaviour that isn't Crepe configuration. */
export function addCodeBlockCommands(editor: Editor) {
  editor.use(customLanguagePlugin)
}

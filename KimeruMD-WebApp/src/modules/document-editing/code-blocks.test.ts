import { indentMore } from '@codemirror/commands'
import { getIndentUnit } from '@codemirror/language'
import { EditorState, type Transaction } from '@codemirror/state'
import { describe, expect, it } from 'vitest'
import { blockIndentUnit, codeLanguages, languageFromSearch, renderLanguage } from './code-blocks'

// The code block configuration given to Crepe's CodeMirror feature (KIMP-014, KIMP-036). The picker
// and Tab are checked in the browser by tests/e2e/code-blocks.spec.ts.

/** How Crepe's loader finds a block's highlighter: by lowercase alias. */
const highlighterFor = (lang: string) =>
  codeLanguages.find((language) => language.alias.includes(lang.toLowerCase()))

describe('code block languages', () => {
  it('lists the common languages first under their short names (FR-CB-002)', () => {
    expect(codeLanguages.slice(0, 14).map((language) => language.name)).toEqual([
      'bash',
      'powershell',
      'ts',
      'tsx',
      'js',
      'jsx',
      'json',
      'yaml',
      'csharp',
      'md',
      'html',
      'css',
      'sql',
      'xml',
    ])
  })

  it('every language has a unique lowercase name without spaces, for the info string', () => {
    const names = codeLanguages.map((language) => language.name)
    expect(new Set(names).size).toBe(names.length)
    for (const name of names) expect(name).toMatch(/^[^\sA-Z`]+$/)
  })

  it('the picker shows the full name beside the short one', () => {
    expect(renderLanguage('ts')).toBe('TypeScript (ts)')
    expect(renderLanguage('csharp')).toBe('C# (csharp)')
    expect(renderLanguage('json')).toBe('json')
    expect(renderLanguage('python')).toBe('python')
  })

  it('no language support is loaded until a block needs it (DR-SH-01.4)', () => {
    expect(codeLanguages.filter((language) => language.support)).toEqual([])
  })

  it.each([
    'bash',
    'sh',
    'powershell',
    'ps1',
    'pwsh',
    'ts',
    'tsx',
    'js',
    'json',
    'yaml',
    'yml',
    'csharp',
    'cs',
    'md',
    'html',
    'css',
    'sql',
    'xml',
    'TypeScript',
    'Shell',
  ])('%s is highlighted (FR-SH-001, FR-SH-004)', async (lang) => {
    const language = highlighterFor(lang)
    expect(language).toBeDefined()
    const support = await language!.load()
    expect(support.language).toBeDefined()
  })

  it.each(['', 'not-a-language', 'text'])('"%s" has no highlighter (FR-SH-002)', (lang) => {
    expect(highlighterFor(lang)).toBeUndefined()
  })
})

describe('a language typed into the picker (FR-CB-003)', () => {
  it.each([
    ['text', 'text'],
    ['console', 'console'],
    ['mermaid', 'mermaid'],
    ['  TypeScript ', 'ts'],
    ['typescript', 'ts'],
    ['Shell', 'bash'],
    ['ps1', 'powershell'],
    ['ts title="a.ts"', 'ts'],
    ['My-Lang', 'My-Lang'],
  ])('"%s" sets %s', (typed, language) => {
    expect(languageFromSearch(typed)).toBe(language)
  })

  it('no text sets nothing', () => {
    expect(languageFromSearch('   ')).toBeNull()
  })
})

describe('Tab in a code block (FR-CB-001)', () => {
  function tab(doc: string, line: number) {
    let state = EditorState.create({ doc, extensions: [blockIndentUnit] })
    state = state.update({ selection: { anchor: state.doc.line(line).from } }).state
    indentMore({ state, dispatch: (tr: Transaction) => (state = tr.state) })
    return state.doc.line(line).text
  }

  it('indents with 2 spaces in a block without tabs', () => {
    expect(tab('const a = 1\nreturn a', 2)).toBe('  return a')
    expect(tab('if (x) {\n    y()\n}', 2)).toBe('      y()')
  })

  it('indents with a tab in a block whose lines start with tabs', () => {
    const makefile = 'all:\n\techo a\necho b'
    expect(
      getIndentUnit(EditorState.create({ doc: makefile, extensions: [blockIndentUnit] })),
    ).toBe(4)
    expect(tab(makefile, 3)).toBe('\techo b')
  })
})

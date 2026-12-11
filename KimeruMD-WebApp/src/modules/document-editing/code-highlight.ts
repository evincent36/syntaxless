// Code block highlighting (KIMP-036 DR-SH-01.3). The colours are CSS variables set in `index.css`
// for the light and dark schemes, so blocks follow the OS setting without rebuilding the editor.
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { tags as t } from '@lezer/highlight'

const colour = (name: string) => `var(--code-${name})`

const kimeruHighlightStyle = HighlightStyle.define([
  { tag: [t.keyword, t.operatorKeyword, t.modifier, t.controlKeyword], color: colour('keyword') },
  { tag: [t.string, t.special(t.string), t.regexp, t.inserted], color: colour('string') },
  {
    tag: [t.comment, t.lineComment, t.blockComment, t.docComment],
    color: colour('comment'),
    fontStyle: 'italic',
  },
  { tag: [t.number, t.bool, t.null, t.atom, t.unit], color: colour('number') },
  { tag: [t.typeName, t.className, t.namespace, t.tagName], color: colour('type') },
  {
    tag: [t.function(t.variableName), t.function(t.propertyName), t.macroName],
    color: colour('function'),
  },
  { tag: [t.meta, t.attributeName, t.annotation, t.processingInstruction], color: colour('meta') },
  { tag: [t.heading], fontWeight: '600', color: colour('function') },
  { tag: [t.link, t.url], color: colour('type'), textDecoration: 'underline' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.strong, fontWeight: '600' },
  { tag: [t.invalid, t.deleted], color: colour('invalid') },
])

export const codeHighlighting = syntaxHighlighting(kimeruHighlightStyle)

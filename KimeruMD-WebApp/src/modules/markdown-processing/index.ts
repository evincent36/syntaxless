// Public surface of the markdown-processing module.
export { keepFileFraming } from './file-framing'
export { decodeMarkdownFile, encodeMarkdownFile, type DecodedFile } from './file-text'
export {
  joinFrontmatter,
  splitFrontmatter,
  withFrontmatterYaml,
  yamlError,
  type Frontmatter,
  type SplitDocument,
} from './frontmatter'
export { AT_PATH_PATTERN } from './keep-literals'
export { configureMarkdown, markdownStyle } from './markdown-config'

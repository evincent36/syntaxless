// Fuzzy matching of workspace file paths for Quick open (KIMP-034 FR-QO-001).

export interface QuickOpenMatch {
  path: string
  /** Higher is better. */
  score: number
  /** Indexes into `path` of the matched characters, ascending. */
  positions: number[]
}

const SEPARATORS = '/\\-_. '

// Scoring: every matched character scores 1, plus a bonus where it starts a word or follows
// the previous match directly. Each gap between matches costs a little, and characters matched
// in the file name rather than its folders count extra, so `techst` prefers `tech-stack.md`.
const MATCH = 1
const WORD_START = 8
const CAMEL = 6
const CONSECUTIVE = 6
const GAP = 3
const IN_NAME = 2

function boundaryBonus(text: string, index: number): number {
  if (index === 0) return WORD_START
  const previous = text[index - 1]
  if (SEPARATORS.includes(previous)) return WORD_START
  const current = text[index]
  if (previous === previous.toLowerCase() && current !== current.toLowerCase()) return CAMEL
  return 0
}

/** The query as matched: lower case, without spaces, `\` read as `/`. */
export function normaliseQuery(query: string): string {
  return query.replace(/\s+/g, '').replace(/\\/g, '/').toLowerCase()
}

/**
 * The best match of the query's characters, in order, against the path, or null if they don't
 * all appear in it. `query` must already be normalised.
 */
export function matchPath(path: string, query: string): QuickOpenMatch | null {
  const text = path.toLowerCase()
  const m = query.length
  const n = text.length
  if (m === 0) return { path, score: 0, positions: [] }
  if (m > n) return null

  // Quick rejection: the query must be a subsequence of the path.
  let found = 0
  for (let j = 0; j < n && found < m; j++) if (text[j] === query[found]) found++
  if (found < m) return null

  const nameStart = path.lastIndexOf('/') + 1
  const NONE = -Infinity
  // score[i * n + j]: the best score with query[i] matched at path[j].
  // from[i * n + j]: where query[i - 1] was matched on that best path.
  const score = new Float64Array(m * n).fill(NONE)
  const from = new Int32Array(m * n).fill(-1)

  for (let i = 0; i < m; i++) {
    // The best score of query[i - 1] matched anywhere before j - 1, and where.
    let bestBefore = NONE
    let bestBeforeAt = -1
    for (let j = i; j < n; j++) {
      if (i > 0 && j >= 2) {
        const candidate = score[(i - 1) * n + j - 2]
        if (candidate > bestBefore) {
          bestBefore = candidate
          bestBeforeAt = j - 2
        }
      }
      if (text[j] !== query[i]) continue
      const own = MATCH + boundaryBonus(path, j) + (j >= nameStart ? IN_NAME : 0)
      if (i === 0) {
        score[j] = own
        continue
      }
      const adjacent = score[(i - 1) * n + j - 1]
      const viaAdjacent = adjacent === NONE ? NONE : adjacent + CONSECUTIVE
      const viaGap = bestBefore === NONE ? NONE : bestBefore - GAP
      if (viaAdjacent === NONE && viaGap === NONE) continue
      if (viaAdjacent >= viaGap) {
        score[i * n + j] = own + viaAdjacent
        from[i * n + j] = j - 1
      } else {
        score[i * n + j] = own + viaGap
        from[i * n + j] = bestBeforeAt
      }
    }
  }

  let end = -1
  let best = NONE
  for (let j = m - 1; j < n; j++) {
    const candidate = score[(m - 1) * n + j]
    if (candidate > best) {
      best = candidate
      end = j
    }
  }
  if (end < 0) return null

  const positions = new Array<number>(m)
  for (let i = m - 1, j = end; i >= 0; i--) {
    positions[i] = j
    j = from[i * n + j]
  }
  return { path, score: best, positions }
}

/** The paths that match, best first; ties go to the shorter path, then alphabetical. */
export function searchPaths(paths: readonly string[], query: string): QuickOpenMatch[] {
  const normalised = normaliseQuery(query)
  const matches: QuickOpenMatch[] = []
  for (const path of paths) {
    const match = matchPath(path, normalised)
    if (match) matches.push(match)
  }
  return matches.sort(
    (a, b) => b.score - a.score || a.path.length - b.path.length || byPath.compare(a.path, b.path),
  )
}

const byPathBase = new Intl.Collator(undefined, { sensitivity: 'base' })
const byPath = new Intl.Collator()

/**
 * The list for an empty search box (FR-QO-002): the files opened this session, most recent first,
 * without the current file, then every other file sorted by path.
 */
export function emptyQueryPaths(
  paths: readonly string[],
  recent: readonly string[],
  current: string | null,
): string[] {
  const existing = new Set(paths)
  const first = recent.filter((path) => path !== current && existing.has(path))
  const listed = new Set(first)
  const rest = paths
    .filter((path) => path !== current && !listed.has(path))
    .sort((a, b) => byPathBase.compare(a, b) || byPath.compare(a, b))
  return [...first, ...rest]
}

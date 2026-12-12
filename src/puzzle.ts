import { makeRng } from './rng.ts'

export interface Puzzle {
  seed: string
  weekday: number // 0 = Sunday
  n: number
  blocked: boolean[]
  /** Cells that must be connected by the path (pre-drawn golden segments). */
  hints: [number, number][]
  /** Cells to visit in order (waypoint number = index + 1). Empty when unused. */
  waypoints: number[]
  start: number
  total: number // number of usable cells
  /** The generator's own solution (used by tests; any valid path wins in play). */
  solution: number[]
  /** Padding cells of a non-square board (e.g. 2×3 drawn on a 3×3 canvas). They are also marked blocked and are not drawn. */
  hidden?: boolean[]
  /** Set for Levels-mode puzzles. */
  level?: number
}

/** What the generator needs to build one puzzle. rows/cols (default n) make a smaller rectangle inside the n×n canvas. */
export interface GenSpec {
  n: number
  blocked: number
  hints: number
  waypoints: number
  rows?: number
  cols?: number
}

export interface LevelConfig {
  n: number
  blocked: number
  hints: number
  waypoints: number
  label: string
  blurb: string
}

export const LEVELS: Record<number, LevelConfig> = {
  1: { n: 4, blocked: 0, hints: 3, waypoints: 0, label: 'Gentle', blurb: '4×4 · fixed start · golden hints' },
  2: { n: 5, blocked: 0, hints: 4, waypoints: 0, label: 'Easy', blurb: '5×5 · fixed start · golden hints' },
  3: { n: 6, blocked: 2, hints: 4, waypoints: 0, label: 'Medium', blurb: '6×6 · blocked dots · fewer hints' },
  4: { n: 6, blocked: 3, hints: 3, waypoints: 0, label: 'Tricky', blurb: '6×6 · more blocked dots · fewer hints' },
  5: { n: 7, blocked: 2, hints: 0, waypoints: 5, label: 'Hard', blurb: '7×7 · numbered waypoints in order' },
  6: { n: 7, blocked: 3, hints: 0, waypoints: 4, label: 'Harder', blurb: '7×7 · blocked dots · fewer waypoints' },
  0: { n: 8, blocked: 4, hints: 0, waypoints: 4, label: 'Master', blurb: '8×8 · blocked dots · the big one' },
}

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function neighbors(n: number, i: number): number[] {
  const r = Math.floor(i / n)
  const c = i % n
  const out: number[] = []
  if (r > 0) out.push(i - n)
  if (r < n - 1) out.push(i + n)
  if (c > 0) out.push(i - 1)
  if (c < n - 1) out.push(i + 1)
  return out
}

export function adjacent(n: number, a: number, b: number): boolean {
  const d = Math.abs(a - b)
  if (d === n) return true
  if (d === 1) return Math.floor(a / n) === Math.floor(b / n)
  return false
}

/** Randomise a Hamiltonian path in place with "backbite" moves (keeps it Hamiltonian over the allowed cells). */
function backbite(P: number[], n: number, allowed: boolean[], rng: () => number, steps: number) {
  for (let s = 0; s < steps; s++) {
    if (rng() < 0.5) P.reverse()
    const len = P.length
    if (len < 3) return
    const head = P[len - 1]
    const prev = P[len - 2]
    const nbrs = neighbors(n, head).filter((v) => allowed[v] && v !== prev)
    if (!nbrs.length) continue
    const v = nbrs[Math.floor(rng() * nbrs.length)]
    const k = P.indexOf(v)
    // reverse the tail after k
    let a = k + 1
    let b = len - 1
    while (a < b) {
      const t = P[a]
      P[a] = P[b]
      P[b] = t
      a++
      b--
    }
  }
}

export function generate(seed: string, weekday: number): Puzzle {
  return build(seed, LEVELS[weekday], weekday)
}

/** Builds a puzzle from any spec. For full n×n specs the random stream is identical to the original weekday generator. */
export function build(seed: string, cfg: GenSpec, weekday = 0): Puzzle {
  const rng = makeRng(seed)
  const n = cfg.n
  const rows = cfg.rows ?? n
  const cols = cfg.cols ?? n
  const N = n * n
  const A = rows * cols // usable cells before blocking

  // start from a boustrophedon snake over the rows×cols area, then shuffle it into a random Hamiltonian path
  let P: number[] = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) P.push(r * n + (r % 2 === 0 ? c : cols - 1 - c))
  }
  const hidden: boolean[] = new Array(N).fill(false)
  for (let i = 0; i < N; i++) if (Math.floor(i / n) >= rows || (i % n) >= cols) hidden[i] = true
  backbite(P, n, hidden.map((h) => !h), rng, A * 40)

  // block a few cells by trimming the ends, then shuffle what is left
  const blocked: boolean[] = hidden.slice()
  if (cfg.blocked > 0) {
    const a = Math.floor(rng() * (cfg.blocked + 1))
    const c = cfg.blocked - a
    for (const cell of P.slice(0, a)) blocked[cell] = true
    for (const cell of P.slice(A - c)) blocked[cell] = true
    P = P.slice(a, A - c)
    const allowed = blocked.map((b) => !b)
    backbite(P, n, allowed, rng, A * 30)
  }

  const len = P.length
  const hints: [number, number][] = []
  if (cfg.hints > 0) {
    const idx = Array.from({ length: len - 1 }, (_, i) => i)
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[idx[i], idx[j]] = [idx[j], idx[i]]
    }
    const chosen: number[] = []
    for (const i of idx) {
      if (chosen.length >= cfg.hints) break
      if (chosen.every((x) => Math.abs(x - i) > 1)) chosen.push(i)
    }
    chosen.sort((a, b) => a - b)
    for (const i of chosen) hints.push([P[i], P[i + 1]])
  }

  let waypoints: number[] = []
  if (cfg.waypoints > 0) {
    const k = cfg.waypoints
    const idxs = [0]
    const gap = (len - 1) / (k - 1)
    for (let j = 1; j < k - 1; j++) {
      const jitter = Math.round((rng() - 0.5) * gap * 0.5)
      let v = Math.round(j * gap) + jitter
      v = Math.max(idxs[idxs.length - 1] + 1, Math.min(len - 2 - (k - 2 - j), v))
      idxs.push(v)
    }
    idxs.push(len - 1)
    waypoints = idxs.map((i) => P[i])
  }

  const puzzle: Puzzle = { seed, weekday, n, blocked, hints, waypoints, start: P[0], total: len, solution: P }
  if (hidden.some(Boolean)) puzzle.hidden = hidden
  return puzzle
}

export type Verdict = 'ok' | 'incomplete' | 'hints' | 'invalid'

/** Check a finished path against the rules (not against the generator's own path). */
export function validate(p: Puzzle, path: number[]): Verdict {
  if (path.length !== p.total) return 'incomplete'
  if (path[0] !== p.start) return 'invalid'
  const seen = new Set<number>()
  for (let i = 0; i < path.length; i++) {
    const c = path[i]
    if (c < 0 || c >= p.n * p.n || p.blocked[c] || seen.has(c)) return 'invalid'
    seen.add(c)
    if (i > 0 && !adjacent(p.n, path[i - 1], c)) return 'invalid'
  }
  if (p.waypoints.length) {
    let w = 0
    for (const c of path) if (c === p.waypoints[w]) w++
    if (w !== p.waypoints.length) return 'invalid'
    if (path[path.length - 1] !== p.waypoints[p.waypoints.length - 1]) return 'invalid'
  }
  for (const [a, b] of p.hints) {
    const ia = path.indexOf(a)
    const ib = path.indexOf(b)
    if (Math.abs(ia - ib) !== 1) return 'hints'
  }
  return 'ok'
}

/** Apply one move to a path following the game rules. Returns the same array when nothing changes. */
export function stepPath(
  p: Puzzle,
  path: number[],
  cell: number,
  fromTap: boolean,
): { path: number[]; bad: number } {
  const none = { path, bad: -1 }
  if (cell < 0 || p.blocked[cell]) return none
  const head = path[path.length - 1]
  if (cell === head) return none
  const idx = path.indexOf(cell)
  if (idx >= 0) {
    if (idx === path.length - 2) return { path: path.slice(0, -1), bad: -1 } // drag back
    if (fromTap && idx >= 0) return { path: path.slice(0, idx + 1), bad: -1 } // tap an earlier cell to rewind
    return none
  }
  if (!adjacent(p.n, head, cell)) return none
  if (p.waypoints.length) {
    const wi = p.waypoints.indexOf(cell)
    if (wi >= 0) {
      const visited = path.filter((c) => p.waypoints.includes(c)).length
      const isLast = wi === p.waypoints.length - 1
      if (wi !== visited || (isLast && path.length + 1 !== p.total)) return { path, bad: cell }
    }
  }
  return { path: [...path, cell], bad: -1 }
}

/** Countdown limits in seconds, by weekday (0 = Sunday). Practice uses the limit of its chosen level. */
export const TIME_LIMITS: Record<number, number> = {
  1: 60, // Monday
  2: 90, // Tuesday
  3: 120, // Wednesday
  4: 120, // Thursday
  5: 180, // Friday
  6: 180, // Saturday
  0: 300, // Sunday
}

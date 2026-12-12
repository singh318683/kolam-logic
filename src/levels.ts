import { build, type GenSpec, type Puzzle } from './puzzle.ts'
import { symClass, visibleSig } from './levelSig.ts'

/** Levels mode: 600 deterministic levels in 15 worlds of 40. Level N always yields the same puzzle (seed "level:N"). */
export const WORLD_SIZE = 40
export const WORLDS = 15
export const MAX_LEVEL = WORLD_SIZE * WORLDS

export type Tier = 'Tutorial' | 'Easy' | 'Medium' | 'Hard' | 'Expert'

interface Seg {
  /** Applies to level positions 1..to inside the world (positions are 1-based). */
  to: number
  n: number
  rows?: number
  cols?: number
  b: number // blocked dots
  h: number // golden hint segments
  w: number // numbered waypoints
  /** Countdown in seconds, or null for no timer. */
  limit: number | null
}

interface World {
  name: string
  tier: Tier
  segs: Seg[]
}

const s = (to: number, n: number, b: number, h: number, w: number, limit: number | null, rows?: number, cols?: number): Seg => ({ to, n, b, h, w, limit, rows, cols })

export const WORLD_TABLE: World[] = [
  {
    // World 1 is the tutorial: no timer, and no two levels in the whole game are the same board (rotations/mirrors count as the same).
    // Distinct boards that exist: 2x2 = 1, 2x3 = 2, plain 3x3 = 2, 3x3 + 1 blocked = 7, 3x3 + 1 hint = 8, so each size is used up before the next idea.
    // 1: 2x2 | 2-3: 2x3 | 4-5: plain 3x3 | 6-12: blocked dot | 13-20: golden hint | 21-26: blocked + hint | 27-30: two hints | 31-40: 4x4.
    name: 'First Dots',
    tier: 'Tutorial',
    segs: [
      s(1, 2, 0, 0, 0, null, 2, 2),
      s(3, 3, 0, 0, 0, null, 2, 3), // 2x3 (alternates with 3x2)
      s(5, 3, 0, 0, 0, null),
      s(12, 3, 1, 0, 0, null),
      s(20, 3, 0, 1, 0, null),
      s(26, 3, 1, 1, 0, null),
      s(30, 3, 0, 2, 0, null),
      s(35, 4, 0, 2, 0, null),
      s(40, 4, 1, 2, 0, null),
    ],
  },
  { name: 'Rice Flour', tier: 'Easy', segs: [s(10, 4, 0, 3, 0, 150), s(20, 4, 1, 2, 0, 150), s(30, 5, 0, 4, 0, 180), s(40, 5, 1, 3, 0, 180)] },
  { name: 'Doorstep', tier: 'Easy', segs: [s(10, 5, 1, 3, 0, 150), s(20, 5, 2, 2, 0, 150), s(30, 6, 1, 4, 0, 240), s(40, 6, 2, 3, 0, 240)] },
  { name: 'Morning Light', tier: 'Medium', segs: [s(10, 5, 2, 3, 0, 90), s(20, 5, 3, 2, 0, 90), s(30, 6, 2, 4, 0, 120), s(40, 6, 3, 3, 0, 120)] },
  { name: 'Lotus', tier: 'Medium', segs: [s(15, 6, 3, 3, 0, 120), s(30, 6, 3, 2, 0, 120), s(40, 6, 4, 3, 0, 120)] },
  { name: 'Courtyard', tier: 'Medium', segs: [s(20, 6, 2, 2, 0, 115), s(40, 6, 3, 2, 0, 115)] },
  { name: 'Marigold', tier: 'Medium', segs: [s(20, 6, 3, 2, 0, 110), s(40, 6, 4, 2, 0, 110)] },
  { name: 'Festival', tier: 'Medium', segs: [s(20, 6, 4, 2, 0, 105), s(40, 6, 4, 1, 0, 105)] },
  { name: 'Sikku', tier: 'Hard', segs: [s(20, 6, 2, 0, 4, 150), s(30, 6, 3, 0, 4, 150), s(40, 7, 2, 0, 5, 180)] },
  { name: 'Peacock', tier: 'Hard', segs: [s(10, 6, 3, 0, 3, 150), s(40, 7, 2, 0, 5, 180)] },
  { name: 'Temple Floor', tier: 'Hard', segs: [s(20, 7, 3, 0, 5, 180), s(40, 7, 3, 0, 4, 170)] },
  { name: 'Margazhi', tier: 'Hard', segs: [s(20, 7, 4, 0, 4, 170), s(40, 7, 4, 0, 3, 170)] },
  { name: 'Pongal', tier: 'Expert', segs: [s(10, 7, 4, 0, 4, 160), s(40, 8, 3, 0, 5, 240)] },
  { name: 'Great Hall', tier: 'Expert', segs: [s(20, 8, 4, 0, 4, 270), s(40, 8, 5, 0, 4, 270)] },
  { name: "Lakshmi's Gate", tier: 'Expert', segs: [s(20, 8, 4, 0, 3, 300), s(40, 8, 6, 0, 3, 300)] },
]

export interface LevelInfo {
  level: number
  world: number // 1-based
  pos: number // 1-based position inside the world
  worldName: string
  tier: Tier
  spec: GenSpec
  /** Countdown seconds, or null when the level has no timer. */
  limit: number | null
  /** Human readable grid, e.g. "3×3" or "2×3". */
  grid: string
}

export function worldOf(level: number): number {
  return Math.floor((level - 1) / WORLD_SIZE) + 1
}
export function worldStart(world: number): number {
  return (world - 1) * WORLD_SIZE + 1
}

export function levelInfo(level: number): LevelInfo {
  if (!Number.isInteger(level) || level < 1 || level > MAX_LEVEL) throw new Error('bad level ' + level)
  const world = worldOf(level)
  const pos = level - worldStart(world) + 1
  const w = WORLD_TABLE[world - 1]
  const seg = w.segs.find((x) => pos <= x.to)!
  let rows = seg.rows
  let cols = seg.cols
  // 2x3 levels alternate between wide (2 rows x 3 cols) and tall (3 rows x 2 cols)
  if (rows === 2 && cols === 3 && level % 2 === 1) [rows, cols] = [3, 2]
  const spec: GenSpec = { n: seg.n, blocked: seg.b, hints: seg.h, waypoints: seg.w, rows, cols }
  return { level, world, pos, worldName: w.name, tier: w.tier, spec, limit: seg.limit, grid: `${rows ?? seg.n}×${cols ?? seg.n}` }
}

/**
/**
 * Levels are deterministic: level N is built from the seed "level:N". If that board would look the same as an earlier level
 * (rotated or mirrored counts as the same), a later attempt index is used instead ("level:N~2" ...). The attempt index per level
 * is stored below, so building a level is a single cheap build. scripts/selftest.ts checks that this table is exactly what
 * computeReseed() produces and that all 600 boards are different; re-generate with: node --experimental-strip-types scripts/gen-reseed.ts
 */
const RESEED: Record<number, number> = {
  3: 1, 8: 1, 9: 1, 10: 3, 11: 8, 12: 10, 17: 1, 18: 7, 19: 3, 20: 26, 29: 1,
}

export function levelSeed(level: number, attempt: number): string {
  return attempt === 0 ? 'level:' + level : 'level:' + level + '~' + attempt
}

function buildLevel(level: number, attempt: number): Puzzle {
  const p = build(levelSeed(level, attempt), levelInfo(level).spec, 0)
  p.level = level
  return p
}

export function levelPuzzle(level: number): Puzzle {
  levelInfo(level) // validates
  return buildLevel(level, RESEED[level] ?? 0)
}

/**
 * In level order, picks for every level the first attempt whose board has not been used by any earlier level. "The same board" means
 * the same grid size, blocked dots, golden segments, numbered dots and start dot, after allowing rotation and mirroring (symClass).
 * Returns the attempts that are not 0.
 */
export function computeReseed(): Record<number, number> {
  const out: Record<number, number> = {}
  const used = new Set<string>()
  for (let l = 1; l <= MAX_LEVEL; l++) {
    let ok = false
    for (let a = 0; a < 6000 && !ok; a++) {
      const cls = symClass(buildLevel(l, a))
      if (used.has(cls)) continue
      used.add(cls)
      if (a > 0) out[l] = a
      ok = true
    }
    if (!ok) throw new Error('levels: no unused board left for level ' + l + ' (too many levels for this size)')
  }
  return out
}

export type TipKey = 'start' | 'blocked' | 'hints' | 'bigger' | 'timer' | 'strict' | 'waypoints'

const TIP_TEXT: Record<TipKey, string> = {
  start: 'Start at the glowing dot, then drag through every dot once.',
  blocked: 'New: dots marked ✕ are blocked. Your line skips them.',
  hints: 'New: golden segments are part of the answer. Your line must use them.',
  bigger: 'A bigger grid! Same rule: one line through every dot.',
  timer: 'New: a gentle countdown. It starts on your first move.',
  strict: 'Strict countdown from here. Solve before it hits 0:00.',
  waypoints: 'New: visit the numbered dots in order. The highest number is where you finish.',
}

/** The one-line tip that belongs to the level where a mechanic first appears (computed from the curve). */
export const TIPS: Map<number, { key: TipKey; text: string }> = (() => {
  const m = new Map<number, { key: TipKey; text: string }>()
  const seen = new Set<TipKey>()
  const add = (level: number, key: TipKey) => {
    if (seen.has(key)) return
    seen.add(key)
    m.set(level, { key, text: TIP_TEXT[key] })
  }
  for (let l = 1; l <= MAX_LEVEL; l++) {
    const i = levelInfo(l)
    if (l === 1) add(l, 'start')
    if (i.spec.blocked > 0) add(l, 'blocked')
    if (i.spec.hints > 0) add(l, 'hints')
    if (i.spec.n >= 4) add(l, 'bigger')
    if (i.limit !== null) add(l, i.world >= 4 ? 'strict' : 'timer')
    if (i.spec.waypoints > 0) add(l, 'waypoints')
  }
  return m
})()

/** Timer text for a level: "No timer" or m:ss. */
export function limitText(limit: number | null): string {
  if (limit === null) return 'no timer'
  return Math.floor(limit / 60) + ':' + String(limit % 60).padStart(2, '0')
}




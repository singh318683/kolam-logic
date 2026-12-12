export interface Stats {
  streak: number
  best: number
  total: number
  lastSolved: string // YYYY-MM-DD or ''
}

export interface DailyResult {
  /** Elapsed solve time in ms. */
  ms: number
  /** Time remaining on the countdown when solved, in ms. */
  leftMs?: number
  path: number[]
}

const empty: Stats = { streak: 0, best: 0, total: 0, lastSolved: '' }

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage unavailable (private mode) */
  }
}

export function dateKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
  return x
}

const LAUNCH = Date.UTC(2026, 11, 10)

export function puzzleNumber(d: Date): number {
  const days = Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - LAUNCH) / 86400000)
  return Math.max(1, days + 1)
}

export function loadStats(todayKey: string, yesterdayKey: string): Stats {
  const s = read<Stats>('kolam.stats', empty)
  // A streak is only alive if you solved today or yesterday.
  if (s.lastSolved !== todayKey && s.lastSolved !== yesterdayKey) return { ...s, streak: 0 }
  return s
}

export function loadDaily(key: string): DailyResult | null {
  return read<DailyResult | null>('kolam.daily.' + key, null)
}

/**
 * One combined daily streak. Any solve (a level or the daily puzzle) counts for the calendar day it happens on:
 * the streak goes up once per day, carries on from yesterday, and starts again at 1 after a missed day.
 * `total` counts first-time solves only (new levels and daily puzzles); replays keep the streak but not the total.
 */
function bumpStats(todayKey: string, yesterdayKey: string, countTotal: boolean): Stats {
  const s = cleanStats(read<Stats>('kolam.stats', empty))
  let streak: number
  if (s.lastSolved === todayKey) streak = Math.max(1, s.streak)
  else if (s.lastSolved === yesterdayKey) streak = s.streak + 1
  else streak = 1
  const next: Stats = { streak, best: Math.max(s.best, streak), total: s.total + (countTotal ? 1 : 0), lastSolved: todayKey }
  write('kolam.stats', next)
  return next
}

export function recordDaily(key: string, yesterdayKey: string, result: DailyResult): Stats {
  if (loadDaily(key)) return loadStats(key, yesterdayKey)
  write('kolam.daily.' + key, result)
  return bumpStats(key, yesterdayKey, true)
}

function cleanStats(s: Partial<Stats> | null): Stats {
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0)
  return {
    streak: num(s?.streak),
    best: Math.max(num(s?.best), num(s?.streak)),
    total: num(s?.total),
    lastSolved: typeof s?.lastSolved === 'string' ? s.lastSolved : '',
  }
}

/**
 * Storage schema 2 (Levels mode). Keeps the existing "kolam.stats" record as the one combined stats/streak record,
 * so players who updated from the daily-only versions keep their streak, best and total. Runs on every launch, cheap and idempotent.
 */
export function migrateStorage() {
  const raw = read<Partial<Stats> | null>('kolam.stats', null)
  if (raw) write('kolam.stats', cleanStats(raw))
  if (read<number>('kolam.schema', 1) < 2) write('kolam.schema', 2)
}

/** Levels progress: the highest level ever solved. Level solvedMax + 1 is the highest unlocked one. */
export function loadSolvedMax(max: number): number {
  const v = read<{ solvedMax?: number } | null>('kolam.levels', null)
  const n = v && typeof v.solvedMax === 'number' ? Math.floor(v.solvedMax) : 0
  return Math.max(0, Math.min(max, n))
}

export function recordLevel(level: number, todayKey: string, yesterdayKey: string, max: number): { stats: Stats; solvedMax: number; first: boolean } {
  const before = loadSolvedMax(max)
  const first = level > before
  const solvedMax = Math.max(before, Math.min(level, max))
  write('kolam.levels', { solvedMax })
  const stats = bumpStats(todayKey, yesterdayKey, first)
  return { stats, solvedMax, first }
}

/** One-line tips that were already shown (by key), so each appears only the first time. */
export function tipsSeen(): string[] {
  return read<string[]>('kolam.tips', [])
}
export function markTip(key: string) {
  const list = tipsSeen()
  if (!list.includes(key)) write('kolam.tips', [...list, key])
}

export function seen(): boolean {
  return read<boolean>('kolam.seen', false)
}
export function markSeen() {
  write('kolam.seen', true)
}

/** True once the player has made any move on a board (used for the first-game nudge). */
export function moved(): boolean {
  return read<boolean>('kolam.moved', false)
}
export function markMoved() {
  write('kolam.moved', true)
}

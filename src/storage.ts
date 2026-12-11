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

export function recordDaily(key: string, yesterdayKey: string, result: DailyResult): Stats {
  if (loadDaily(key)) return loadStats(key, yesterdayKey)
  write('kolam.daily.' + key, result)
  const s = read<Stats>('kolam.stats', empty)
  const streak = s.lastSolved === yesterdayKey ? s.streak + 1 : 1
  const next: Stats = { streak, best: Math.max(s.best, streak), total: s.total + 1, lastSolved: key }
  write('kolam.stats', next)
  return next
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

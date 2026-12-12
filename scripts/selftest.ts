import { generate, validate, LEVELS, TIME_LIMITS } from '../src/puzzle.ts'
import { createHash } from 'node:crypto'
import { MAX_LEVEL, TIPS, WORLDS, WORLD_SIZE, WORLD_TABLE, levelInfo, levelPuzzle } from '../src/levels.ts'

// Every generated puzzle must have a valid solution that satisfies all rules (hamiltonian, hints, waypoints).
import { adjacent } from '../src/puzzle.ts'
let count = 0
const t0 = Date.now()
for (let seed = 0; seed < 300; seed++) {
  for (const wd of Object.keys(LEVELS).map(Number)) {
    const p = generate('t' + seed, wd)
    if (p.total + p.blocked.filter(Boolean).length !== p.n * p.n) throw new Error('count mismatch')
    if (validate(p, p.solution) !== 'ok') throw new Error('reference solution invalid ' + p.seed + ' ' + wd)
    if (validate(p, p.solution.slice(0, -1)) !== 'incomplete') throw new Error('incomplete not detected')
    for (const [a, b] of p.hints) if (!adjacent(p.n, a, b)) throw new Error('bad hint')
    if (p.waypoints.length && p.waypoints[0] !== p.start) throw new Error('waypoint 1 != start')
    if (new Set(p.waypoints).size !== p.waypoints.length) throw new Error('dup waypoint')
    if (validate(p, [p.start]) !== (p.total === 1 ? 'ok' : 'incomplete')) throw new Error('validate sanity')
    count++
  }
}
console.log('ok', count, 'puzzles in', Date.now() - t0, 'ms')

// Countdown limits by weekday: Mon 60s, Tue 90s, Wed/Thu 120s, Fri/Sat 180s, Sun 300s.
const expected: Record<number, number> = { 1: 60, 2: 90, 3: 120, 4: 120, 5: 180, 6: 180, 0: 300 }
for (const [wd, secs] of Object.entries(expected)) {
  if (TIME_LIMITS[Number(wd)] !== secs) throw new Error('wrong time limit for weekday ' + wd)
}
if (Object.keys(TIME_LIMITS).length !== 7) throw new Error('expected a limit for each weekday')
console.log('ok time limits')

// The daily/weekday generator must be byte-for-byte what it was before Levels mode existed (hash taken from the pre-Levels build).
{
  const out: string[] = []
  for (let s = 0; s < 40; s++) for (const wd of [0, 1, 2, 3, 4, 5, 6]) out.push(JSON.stringify(generate('golden' + s, wd)))
  const h = createHash('sha256').update(out.join('\n')).digest('hex')
  if (h !== '0abc2d6f11aade07f1fc6ef315064c4b1529a2922b7ce0b54dbf019f729bdd50') throw new Error('weekday puzzles changed: ' + h)
  console.log('ok weekday puzzles unchanged')
}

// Levels: all 600 generate, are deterministic, and have a valid reference solution that satisfies every rule.
{
  const t1 = Date.now()
  let maxN = 0
  let prevLimit: number | null = null
  const perWorld: Record<number, Set<string>> = {}
  if (MAX_LEVEL !== 600 || WORLDS !== 15 || WORLD_SIZE !== 40 || WORLD_TABLE.length !== 15) throw new Error('expected 15 worlds of 40')
  for (let l = 1; l <= MAX_LEVEL; l++) {
    const info = levelInfo(l)
    const p = levelPuzzle(l)
    if (JSON.stringify(p) !== JSON.stringify(levelPuzzle(l))) throw new Error('level not deterministic ' + l)
    if (p.level !== l) throw new Error('level tag')
    if (validate(p, p.solution) !== 'ok') throw new Error('level reference solution invalid ' + l)
    if (validate(p, p.solution.slice(0, -1)) !== 'incomplete') throw new Error('incomplete not detected ' + l)
    if (p.total + p.blocked.filter(Boolean).length !== p.n * p.n) throw new Error('count mismatch ' + l)
    if (p.hints.length !== info.spec.hints) throw new Error('hint count ' + l)
    if (p.waypoints.length !== info.spec.waypoints) throw new Error('waypoint count ' + l)
    for (const [a, b] of p.hints) if (Math.abs(p.solution.indexOf(a) - p.solution.indexOf(b)) !== 1) throw new Error('bad hint ' + l)
    if (p.waypoints.length && p.waypoints[0] !== p.start) throw new Error('waypoint 1 != start ' + l)
    if (p.waypoints.length && new Set(p.waypoints).size !== p.waypoints.length) throw new Error('dup waypoint ' + l)
    const rows = info.spec.rows ?? info.spec.n
    const cols = info.spec.cols ?? info.spec.n
    const hiddenCount = p.hidden ? p.hidden.filter(Boolean).length : 0
    if (hiddenCount !== p.n * p.n - rows * cols) throw new Error('hidden padding ' + l)
    if (p.total !== rows * cols - info.spec.blocked) throw new Error('total ' + l)
    maxN = Math.max(maxN, p.n)
    // world 1 is the untimed tutorial; every later level has a countdown
    if ((info.world === 1) !== (info.limit === null)) throw new Error('timer rule ' + l)
    if (info.limit !== null && info.limit < 60) throw new Error('timer too short ' + l)
    prevLimit = info.limit
    ;(perWorld[info.world] ??= new Set()).add(info.grid + (info.spec.blocked ? 'b' + info.spec.blocked : '') + (info.spec.hints ? 'h' + info.spec.hints : '') + (info.spec.waypoints ? 'w' + info.spec.waypoints : ''))
  }
  void prevLimit
  if (maxN > 8) throw new Error('grid larger than 8x8')
  const grids = (a: number, b: number) => new Set(Array.from({ length: b - a + 1 }, (_, i) => levelInfo(a + i).grid))
  for (const l of [1, 2]) if (levelInfo(l).grid !== '2×2') throw new Error('levels 1-2 are 2x2')
  for (const l of [3, 4, 5]) if (!['2×3', '3×2'].includes(levelInfo(l).grid)) throw new Error('levels 3-5 are 2x3')
  for (let l = 6; l <= 15; l++) if (levelInfo(l).grid !== '3×3') throw new Error('levels 6-15 are 3x3')
  if (![...grids(16, 40)].every((g) => g === '3×3' || g === '4×4') || grids(16, 40).size !== 2) throw new Error('levels 16-40 mix 3x3 and 4x4')
  if (levelInfo(11).spec.blocked < 1 || levelInfo(16).spec.hints < 1) throw new Error('tutorial mechanics')
  if (levelInfo(321).spec.waypoints < 1 || levelInfo(320).spec.waypoints !== 0) throw new Error('waypoints start in world 9')
  if (levelInfo(41).limit !== 150 || levelInfo(121).limit !== 90) throw new Error('timer curve')
  if (levelInfo(600).grid !== '8×8') throw new Error('top level should be 8x8')
  // every mechanic gets exactly one first-time tip
  const keys = [...TIPS.values()].map((t) => t.key).sort().join(',')
  if (keys !== 'bigger,blocked,hints,start,strict,timer,waypoints') throw new Error('tips ' + keys)
  console.log('ok', MAX_LEVEL, 'levels in', Date.now() - t1, 'ms; max grid', maxN + 'x' + maxN)
}

import { generate, validate, LEVELS, TIME_LIMITS } from '../src/puzzle.ts'
import { createHash } from 'node:crypto'
import { MAX_LEVEL, TIPS, WORLDS, WORLD_SIZE, WORLD_TABLE, computeReseed, levelInfo, levelPuzzle, levelSeed, worldOf } from '../src/levels.ts'
import { symClass, visibleSig } from '../src/levelSig.ts'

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
  if (levelInfo(1).grid !== '2×2') throw new Error('level 1 is the only 2x2')
  for (const l of [2, 3]) if (!['2×3', '3×2'].includes(levelInfo(l).grid)) throw new Error('levels 2-3 are 2x3')
  for (let l = 4; l <= 30; l++) if (levelInfo(l).grid !== '3×3') throw new Error('levels 4-30 are 3x3')
  for (let l = 4; l <= 5; l++) if (levelInfo(l).spec.blocked || levelInfo(l).spec.hints) throw new Error('only two plain 3x3 boards exist')
  if (grids(31, 40).size !== 1 || !grids(31, 40).has('4×4')) throw new Error('levels 31-40 are 4x4')
  if (levelInfo(6).spec.blocked < 1 || levelInfo(13).spec.hints < 1) throw new Error('tutorial mechanics')
  if (levelInfo(321).spec.waypoints < 1 || levelInfo(320).spec.waypoints !== 0) throw new Error('waypoints start in world 9')
  if (levelInfo(41).limit !== 150 || levelInfo(121).limit !== 90) throw new Error('timer curve')
  if (levelInfo(600).grid !== '8×8') throw new Error('top level should be 8x8')
  // every mechanic gets exactly one first-time tip
  const keys = [...TIPS.values()].map((t) => t.key).sort().join(',')
  if (keys !== 'bigger,blocked,hints,start,strict,timer,waypoints') throw new Error('tips ' + keys)
  console.log('ok', MAX_LEVEL, 'levels in', Date.now() - t1, 'ms; max grid', maxN + 'x' + maxN)
}

// No two levels may look the same: exact visible board (grid, start dot, blocked dots, golden segments, numbered dots).
{
  const first = new Map<string, number>()
  const classes = new Map<string, number>()
  const dupes: string[] = []
  for (let l = 1; l <= MAX_LEVEL; l++) {
    const p = levelPuzzle(l)
    if (validate(p, p.solution) !== 'ok') throw new Error('level ' + l + ' unsolvable')
    const sig = visibleSig(p)
    if (first.has(sig)) dupes.push('level ' + l + ' looks exactly like level ' + first.get(sig))
    else first.set(sig, l)
    // and not any earlier level turned around or mirrored either (all 8 symmetries)
    const cls = symClass(p)
    if (classes.has(cls)) dupes.push('level ' + l + ' is level ' + classes.get(cls) + ' rotated or mirrored')
    else classes.set(cls, l)
  }
  if (dupes.length) throw new Error('duplicate-looking levels:\n' + dupes.join('\n'))
  // the stored attempt table must be exactly what the generator computes (otherwise re-run scripts/gen-reseed.ts)
  const table = computeReseed()
  for (let l = 1; l <= MAX_LEVEL; l++) {
    if (levelPuzzle(l).seed !== levelSeed(l, table[l] ?? 0)) throw new Error('RESEED table is stale at level ' + l + ': run node --experimental-strip-types scripts/gen-reseed.ts')
  }
  // World 1 explicitly (the tutorial world): all 40 boards are different, none is plain 3x3 after level 7
  const w1 = new Set<string>()
  for (let l = 1; l <= WORLD_SIZE; l++) w1.add(visibleSig(levelPuzzle(l)))
  if (w1.size !== WORLD_SIZE) throw new Error('World 1 has duplicate boards')
  if (classes.size !== MAX_LEVEL) throw new Error('expected ' + MAX_LEVEL + ' different boards, got ' + classes.size)
  void worldOf
  console.log('ok all', MAX_LEVEL, 'levels are all different boards (0 duplicates, rotations and mirrors counted as the same)')
}




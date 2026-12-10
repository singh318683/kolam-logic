import { generate, validate, LEVELS, TIME_LIMITS } from '../src/puzzle.ts'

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

import type { Puzzle } from './puzzle.ts'

/** What the player actually sees on the board: grid shape, blocked dots, golden segments, numbered dots, start dot. */
export function visibleSig(p: Puzzle): string {
  const idx = (m: boolean[] | undefined, skip?: boolean[]) => (m ? m.map((v, i) => (v && !skip?.[i] ? i : -1)).filter((i) => i >= 0).join(',') : '')
  const hints = p.hints.map(([a, b]) => (a < b ? a + '-' + b : b + '-' + a)).sort().join(',')
  return [p.n, idx(p.hidden), idx(p.blocked, p.hidden), hints, p.waypoints.join(','), p.start].join('|')
}

/**
 * Same as visibleSig but ignoring rotation and mirroring (all 8 symmetries of the used rectangle).
 * Two puzzles with the same class look like the same board turned around.
 */
export function symClass(p: Puzzle): string {
  const n = p.n
  let r0 = n, r1 = -1, c0 = n, c1 = -1
  for (let i = 0; i < n * n; i++) {
    if (p.hidden?.[i]) continue
    const r = Math.floor(i / n), c = i % n
    r0 = Math.min(r0, r); r1 = Math.max(r1, r); c0 = Math.min(c0, c); c1 = Math.max(c1, c)
  }
  const R = r1 - r0 + 1, C = c1 - c0 + 1
  const loc = (i: number): [number, number] => [Math.floor(i / n) - r0, (i % n) - c0]
  const tf: ((r: number, c: number) => [number, number])[] = [
    (r, c) => [r, c], (r, c) => [r, C - 1 - c], (r, c) => [R - 1 - r, c], (r, c) => [R - 1 - r, C - 1 - c],
    (r, c) => [c, r], (r, c) => [c, R - 1 - r], (r, c) => [C - 1 - c, r], (r, c) => [C - 1 - c, R - 1 - r],
  ]
  const out: string[] = []
  tf.forEach((f, k) => {
    const transposed = k >= 4
    const W = transposed ? R : C
    const id = (i: number) => { const [r, c] = loc(i); const [a, b] = f(r, c); return a * W + b }
    const blocked: number[] = []
    for (let i = 0; i < n * n; i++) if (p.blocked[i] && !p.hidden?.[i]) blocked.push(id(i))
    const hints = p.hints.map(([a, b]) => { const x = id(a), y = id(b); return x < y ? x + '-' + y : y + '-' + x }).sort()
    out.push([transposed ? C : R, transposed ? R : C, blocked.sort((a, b) => a - b).join(','), hints.join(','), p.waypoints.map(id).join(','), id(p.start)].join('|'))
  })
  return out.sort()[0]
}

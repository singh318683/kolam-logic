import { generate } from '../src/puzzle.ts'
const wd = Number(process.argv[2])
const p = generate(process.argv[3] ?? 'kolam:2026-12-10', wd)
console.log(JSON.stringify({ n: p.n, sol: p.solution }))

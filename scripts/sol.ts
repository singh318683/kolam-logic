import { generate } from '../src/puzzle.ts'
import { levelPuzzle } from '../src/levels.ts'

// usage: sol.ts <weekday> [seed]   or   sol.ts level <n>
const p = process.argv[2] === 'level' ? levelPuzzle(Number(process.argv[3])) : generate(process.argv[3] ?? 'kolam:2026-12-10', Number(process.argv[2]))
console.log(JSON.stringify({ n: p.n, sol: p.solution }))

// Regenerates the RESEED table in src/levels.ts:  node --experimental-strip-types scripts/gen-reseed.ts
import { readFileSync, writeFileSync } from 'node:fs'
import { computeReseed } from '../src/levels.ts'

const file = new URL('../src/levels.ts', import.meta.url)
const text = readFileSync(file, 'utf8')
const table = computeReseed()
const body = Object.entries(table).map(([l, a]) => l + ': ' + a).join(', ')
const next = text.replace(/const RESEED: Record<number, number> = \{[\s\S]*?\n\}/, 'const RESEED: Record<number, number> = {\n  ' + body + ',\n}')
writeFileSync(file, next)
console.log('RESEED has', Object.keys(table).length, 'entries')

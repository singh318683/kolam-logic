import type { Puzzle } from './puzzle'

export const PAL = ['#ff4d8d', '#ffb703', '#1fc8b4', '#ff7a1a', '#b06cff', '#ff5a5f', '#4cc9f0', '#ffd166']

export const CELL = 100

export function xy(i: number, n: number): [number, number] {
  return [(i % n) * CELL + CELL / 2, Math.floor(i / n) * CELL + CELL / 2]
}

/** Smooth path through cell centres with rounded corners. */
export function roundedPath(path: number[], n: number, radius: number): string {
  const pts = path.map((i) => xy(i, n))
  if (pts.length === 0) return ''
  if (pts.length === 1) return `M${pts[0][0]},${pts[0][1]} l0.01,0`
  let d = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 1; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i - 1]
    const [bx, by] = pts[i]
    const [cx, cy] = pts[i + 1]
    const straight = (bx - ax) * (cy - by) - (by - ay) * (cx - bx) === 0
    if (straight) {
      d += ` L${bx},${by}`
      continue
    }
    const r = Math.min(radius, CELL / 2)
    const ux = Math.sign(ax - bx)
    const uy = Math.sign(ay - by)
    const vx = Math.sign(cx - bx)
    const vy = Math.sign(cy - by)
    d += ` L${bx + ux * r},${by + uy * r} Q${bx},${by} ${bx + vx * r},${by + vy * r}`
  }
  const last = pts[pts.length - 1]
  d += ` L${last[0]},${last[1]}`
  return d
}

function petal(len: number, w: number): string {
  return `M0,0 C${w},${-len * 0.35} ${w},${-len * 0.75} 0,${-len} C${-w},${-len * 0.75} ${-w},${-len * 0.35} 0,0 Z`
}

const P_BIG = petal(40, 15)
const P_MID = petal(32, 12)
const P_SMALL = petal(24, 9)

/** The solved path, blooming into a kolam. */
export default function KolamArt({ puzzle, path }: { puzzle: Puzzle; path: number[] }) {
  const n = puzzle.n
  const d = roundedPath(path, n, 50)
  const total = path.length
  const blooms = path.map((cell, i) => {
    const [cx, cy] = xy(cell, n)
    let turn = false
    if (i > 0 && i < total - 1) {
      const [ax, ay] = xy(path[i - 1], n)
      const [bx, by] = xy(path[i + 1], n)
      turn = ax !== bx && ay !== by
    }
    const end = i === 0 || i === total - 1
    const color = PAL[(i * 3) % PAL.length]
    const color2 = PAL[(i * 3 + 4) % PAL.length]
    const delay = 1.1 + (i / total) * 1.6
    const petals: JSX.Element[] = []
    if (turn || end) {
      for (let k = 0; k < 8; k++) {
        const card = k % 2 === 0
        petals.push(
          <path
            key={k}
            d={card ? P_BIG : P_SMALL}
            transform={`rotate(${k * 45})`}
            fill={card ? color : color2}
            stroke="#2a0812"
            strokeWidth={1.5}
          />,
        )
      }
    } else {
      for (let k = 0; k < 4; k++) {
        petals.push(
          <path key={k} d={P_MID} transform={`rotate(${45 + k * 90})`} fill={k % 2 ? color2 : color} stroke="#2a0812" strokeWidth={1.5} />,
        )
      }
    }
    return (
      <g key={cell} transform={`translate(${cx} ${cy})`}>
        <g className="bloom" style={{ animationDelay: `${delay}s` }}>
          {petals}
          <circle r={7} fill="#fff3dc" />
        </g>
      </g>
    )
  })
  return (
    <g className="kolam-art" pointerEvents="none">
      <g>{blooms}</g>
      <path d={d} pathLength={100} className="draw glow" />
      <path d={d} pathLength={100} className="draw rice" />
      <path d={d} pathLength={100} className="draw gold" />
    </g>
  )
}

import { useEffect, useRef } from 'react'
import { CELL, roundedPath, xy } from './art'
import KolamArt from './art'
import { FingerIcon } from './Demo'
import { type Puzzle, neighbors, stepPath } from './puzzle'

interface Props {
  puzzle: Puzzle
  path: number[]
  solved: boolean
  /** Blocks input without showing the solved art (e.g. time's up). */
  locked?: boolean
  bad: number
  onChange: (p: number[]) => void
  onBad: (cell: number) => void
  /** First-game nudge: pulsing finger + "Drag from here" on the start dot. */
  nudge?: boolean
  /** Called on any pointer press on the board (used to dismiss the nudge). */
  onTouch?: () => void
}

export default function Board({ puzzle, path, solved, locked = false, bad, onChange, onBad, nudge = false, onTouch }: Props) {
  const frozen = solved || locked
  const n = puzzle.n
  const size = n * CELL
  // Visible window: the full grid, or (for rectangular boards drawn on a bigger canvas) the used cells centred in a
  // square at least 3 cells wide, so 2×2 and 2×3 boards keep roomy dots.
  const view = (() => {
    if (!puzzle.hidden && n >= 3) return { x: 0, y: 0, side: size }
    let r0 = n, r1 = -1, c0 = n, c1 = -1
    for (let i = 0; i < n * n; i++) {
      if (puzzle.hidden?.[i]) continue
      const r = Math.floor(i / n), c = i % n
      r0 = Math.min(r0, r); r1 = Math.max(r1, r); c0 = Math.min(c0, c); c1 = Math.max(c1, c)
    }
    const w = (c1 - c0 + 1) * CELL, h = (r1 - r0 + 1) * CELL
    const side = Math.max(w, h, 3 * CELL)
    return { x: c0 * CELL + w / 2 - side / 2, y: r0 * CELL + h / 2 - side / 2, side }
  })()
  const svgRef = useRef<SVGSVGElement>(null)
  const pathRef = useRef(path)
  const dragging = useRef(false)
  const last = useRef<[number, number] | null>(null)
  useEffect(() => {
    pathRef.current = path
  }, [path])

  function toUnits(e: { clientX: number; clientY: number }): [number, number] {
    const r = svgRef.current!.getBoundingClientRect()
    return [view.x + ((e.clientX - r.left) / r.width) * view.side, view.y + ((e.clientY - r.top) / r.height) * view.side]
  }
  function hit([x, y]: [number, number]): number {
    const c = Math.floor(x / CELL)
    const r = Math.floor(y / CELL)
    if (c < 0 || r < 0 || c >= n || r >= n) return -1
    const [cx, cy] = [c * CELL + CELL / 2, r * CELL + CELL / 2]
    return Math.hypot(x - cx, y - cy) <= 46 ? r * n + c : -1
  }
  function enter(cell: number, tap: boolean) {
    if (cell < 0) return
    const res = stepPath(puzzle, pathRef.current, cell, tap)
    if (res.bad >= 0) onBad(res.bad)
    if (res.path !== pathRef.current) {
      pathRef.current = res.path
      onChange(res.path)
    }
  }
  function down(e: React.PointerEvent) {
    if (frozen) return
    onTouch?.()
    e.preventDefault()
    svgRef.current?.setPointerCapture(e.pointerId)
    dragging.current = true
    const p = toUnits(e)
    last.current = p
    enter(hit(p), true)
  }
  function move(e: React.PointerEvent) {
    if (!dragging.current || frozen) return
    const p = toUnits(e)
    const from = last.current ?? p
    const dist = Math.hypot(p[0] - from[0], p[1] - from[1])
    const steps = Math.max(1, Math.ceil(dist / 12))
    for (let s = 1; s <= steps; s++) {
      const q: [number, number] = [from[0] + ((p[0] - from[0]) * s) / steps, from[1] + ((p[1] - from[1]) * s) / steps]
      enter(hit(q), false)
    }
    last.current = p
  }
  function up() {
    dragging.current = false
    last.current = null
  }
  function key(e: React.KeyboardEvent) {
    if (frozen) return
    const head = pathRef.current[pathRef.current.length - 1]
    const map: Record<string, number> = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 }
    if (e.key in map) {
      e.preventDefault()
      const t = head + map[e.key]
      if (neighbors(n, head).includes(t)) enter(t, false)
    } else if (e.key === 'Backspace') {
      e.preventDefault()
      if (pathRef.current.length > 1) {
        const np = pathRef.current.slice(0, -1)
        pathRef.current = np
        onChange(np)
      }
    }
  }

  const cells = Array.from({ length: n * n }, (_, i) => i)
  const guides: JSX.Element[] = []
  for (const i of cells) {
    if (puzzle.blocked[i]) continue
    const [x, y] = xy(i, n)
    if ((i % n) + 1 < n && !puzzle.blocked[i + 1]) guides.push(<line key={'h' + i} x1={x} y1={y} x2={x + CELL} y2={y} className="guide" />)
    if (i + n < n * n && !puzzle.blocked[i + n]) guides.push(<line key={'v' + i} x1={x} y1={y} x2={x} y2={y + CELL} className="guide" />)
  }
  const head = path[path.length - 1]
  const [hx, hy] = xy(head, n)
  const inPath = new Set(path)
  const hintDone = (a: number, b: number) => Math.abs(path.indexOf(a) - path.indexOf(b)) === 1 && inPath.has(a) && inPath.has(b)

  return (
    <svg
      ref={svgRef}
      className={'board' + (solved ? ' solved' : '')}
      viewBox={`${view.x} ${view.y} ${view.side} ${view.side}`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      tabIndex={0}
      onKeyDown={key}
      role="application"
      aria-label={`Kolam puzzle grid ${n} by ${n}. Draw one line through every dot.`}
    >
      <defs>
        <linearGradient id="pg" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={size} y2={size}>
          <stop offset="0" stopColor="#ff4d8d" />
          <stop offset="0.5" stopColor="#ffb703" />
          <stop offset="1" stopColor="#1fc8b4" />
        </linearGradient>
      </defs>
      <g>{guides}</g>

      {puzzle.hints.map(([a, b]) => {
        const [x1, y1] = xy(a, n)
        const [x2, y2] = xy(b, n)
        return (
          <line key={a + '-' + b} x1={x1} y1={y1} x2={x2} y2={y2} className={'hint' + (hintDone(a, b) ? ' done' : '')} />
        )
      })}

      {!solved && path.length > 0 && (
        <>
          <path d={roundedPath(path, n, 40)} className="trail-glow" />
          <path d={roundedPath(path, n, 40)} className="trail" stroke="url(#pg)" />
        </>
      )}

      {cells.map((i) => {
        const [x, y] = xy(i, n)
        if (puzzle.hidden?.[i]) return null
        if (puzzle.blocked[i]) {
          return (
            <g key={i} className="blocked">
              <circle cx={x} cy={y} r={20} />
              <path d={`M${x - 9},${y - 9} L${x + 9},${y + 9} M${x + 9},${y - 9} L${x - 9},${y + 9}`} />
            </g>
          )
        }
        return <circle key={i} cx={x} cy={y} r={inPath.has(i) ? 7 : 9} className={'pulli' + (inPath.has(i) ? ' on' : '')} />
      })}

      {puzzle.waypoints.map((cell, wi) => {
        const [x, y] = xy(cell, n)
        const reached = inPath.has(cell)
        return (
          <g key={'w' + cell} className={'wp' + (reached ? ' reached' : '') + (bad === cell ? ' shake' : '')} style={{ opacity: solved ? 0 : 1 }}>
            <circle cx={x} cy={y} r={27} />
            <text x={x} y={y + 1} textAnchor="middle" dominantBaseline="central">
              {wi + 1}
            </text>
          </g>
        )
      })}

      {puzzle.waypoints.length === 0 && !solved && (
        <g className="startmark">
          {(() => {
            const [x, y] = xy(puzzle.start, n)
            return (
              <>
                <circle cx={x} cy={y} r={27} />
                <text x={x} y={y + 1} textAnchor="middle" dominantBaseline="central">
                  ❀
                </text>
              </>
            )
          })()}
        </g>
      )}

      {!solved && (
        <g className="head" pointerEvents="none">
          <circle cx={hx} cy={hy} r={19} className="head-ring" />
          {!puzzle.waypoints.includes(head) && <circle cx={hx} cy={hy} r={11} className="head-dot" />}
        </g>
      )}

      {solved && <KolamArt puzzle={puzzle} path={path} />}

      {nudge && !frozen && path.length <= 1 && (
        <g className="nudge" pointerEvents="none" aria-hidden>
          {(() => {
            const [x, y] = xy(puzzle.start, n)
            const labelW = 190
            const lx = Math.max(view.x + 6, Math.min(view.x + view.side - labelW - 6, x - labelW / 2))
            const below = y < view.y + view.side / 2
            const ly = below ? y + 62 : y - 62 - 46
            return (
              <>
                <g transform={'translate(' + x + ' ' + y + ')'}>
                  <FingerIcon scale={1.05} />
                </g>
                <g transform={'translate(' + lx + ' ' + ly + ')'} className="nudge-label">
                  <rect width={labelW} height={46} rx={23} />
                  <text x={labelW / 2} y={24} textAnchor="middle" dominantBaseline="central">
                    Drag from here
                  </text>
                </g>
              </>
            )
          })()}
        </g>
      )}
    </svg>
  )
}

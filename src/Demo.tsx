import { useEffect, useMemo, useRef, useState } from 'react'
import KolamArt, { CELL, roundedPath, xy } from './art'
import type { Puzzle } from './puzzle'

/**
 * Tiny 3x3 demo board: the centre is blocked (8 playable dots) and one golden hint segment.
 * Path 0-1-2-5-8-7-6-3 visits every playable dot, routes around the blocked centre and uses the golden 6-7 segment.
 *   0 1 2
 *   3 X 5
 *   6 7 8
 */
export const DEMO_N = 3
export const DEMO_BLOCKED = 4
export const DEMO_HINT: [number, number] = [6, 7]
export const DEMO_PATH = [0, 1, 2, 5, 8, 7, 6, 3]

const DEMO_PUZZLE: Puzzle = {
  seed: 'demo',
  weekday: 1,
  n: DEMO_N,
  blocked: Array.from({ length: 9 }, (_, i) => i === DEMO_BLOCKED),
  hints: [DEMO_HINT],
  waypoints: [],
  start: DEMO_PATH[0],
  total: 8,
  solution: DEMO_PATH,
}

const SIZE = DEMO_N * CELL

type Phase = 'appear' | 'press' | 'drag' | 'done' | 'undo'

interface Timeline {
  loop: number
  appear: number
  press: number
  dragEnd: number
  doneEnd: number
}

// ~7.6 s per loop: finger appears, presses, drags, blooms, short undo tip, pause.
const NORMAL: Timeline = { loop: 7600, appear: 500, press: 1000, dragEnd: 4400, doneEnd: 6500 }

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  )
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return
    const on = () => setReduced(mq.matches)
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])
  return reduced
}

/** Simple hand pointer drawn in SVG. The fingertip sits at (0, 0). */
export function FingerIcon({ pressed = false, scale = 1 }: { pressed?: boolean; scale?: number }) {
  return (
    <g className={'finger' + (pressed ? ' pressed' : '')} transform={'scale(' + scale + ')'} pointerEvents="none">
      <circle className="finger-touch" r={pressed ? 18 : 27} />
      <g transform="translate(4 2) rotate(-20)">
        <path
          className="finger-hand"
          d="M-9,0 C-9,-11 9,-11 9,0 L9,40 C14,36 22,37 26,43 L40,62 C47,72 42,86 30,90 L10,97 C-2,101 -15,95 -20,83 L-30,60 C-34,50 -27,43 -19,46 L-9,50 Z"
        />
        <path className="finger-line" d="M9,44 L9,62 M24,50 L30,60" />
      </g>
    </g>
  )
}

function phaseAt(t: number, tl: Timeline): Phase {
  if (t < tl.appear) return 'appear'
  if (t < tl.press) return 'press'
  if (t < tl.dragEnd) return 'drag'
  if (t < tl.doneEnd) return 'done'
  return 'undo'
}

const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2)

export default function Demo() {
  const reduced = usePrefersReducedMotion()
  const [elapsed, setElapsed] = useState(0)
  const startRef = useRef<number | null>(null)

  useEffect(() => {
    let raf = 0
    startRef.current = null
    const step = (now: number) => {
      if (startRef.current === null) startRef.current = now
      setElapsed(now - startRef.current)
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [])

  const tl = NORMAL
  let phase: Phase
  let progress: number // 0..1 along the demo path
  let fingerVisible = true
  let pressed = false
  let solved = false
  let loopIndex = 0

  if (!reduced) {
    loopIndex = Math.floor(elapsed / tl.loop)
    const t = elapsed % tl.loop
    phase = phaseAt(t, tl)
    if (phase === 'appear' || phase === 'press') progress = 0
    else if (phase === 'drag') progress = easeInOut((t - tl.press) / (tl.dragEnd - tl.press))
    else progress = 1
    pressed = phase === 'press' || phase === 'drag'
    fingerVisible = phase !== 'done' && phase !== 'undo'
    solved = phase === 'done' || phase === 'undo'
  } else {
    // Reduced motion: step through four still frames (start, part-way, near the end, finished).
    const stepMs = 1800
    const k = Math.floor(elapsed / stepMs) % 4
    phase = (['appear', 'drag', 'drag', 'done'] as Phase[])[k]
    progress = [0, 3 / 7, 5 / 7, 1][k]
    fingerVisible = false
    solved = k === 3
  }

  const pts = useMemo(() => DEMO_PATH.map((c) => xy(c, DEMO_N)), [])
  const segCount = pts.length - 1
  const fpos = progress * segCount
  const seg = Math.min(segCount - 1, Math.floor(fpos))
  const frac = progress >= 1 ? 0 : fpos - seg
  const fx = pts[seg][0] + (pts[seg + 1][0] - pts[seg][0]) * frac
  const fy = pts[seg][1] + (pts[seg + 1][1] - pts[seg][1]) * frac

  const visited = DEMO_PATH.slice(0, seg + 1)
  let trailD = ''
  if (progress > 0) {
    trailD = roundedPath(visited, DEMO_N, 40)
    if (frac > 0 && seg < segCount) trailD += ' L' + fx + ',' + fy
  }

  const reached = new Set(progress > 0 ? visited : [])
  if (frac > 0.85) reached.add(DEMO_PATH[seg + 1])
  if (progress >= 1) DEMO_PATH.forEach((c) => reached.add(c))

  let caption = 'Start at the glowing dot'
  let step = 0
  if (phase === 'drag') {
    if (fpos >= 2.2 && fpos < 6.2) {
      caption = 'Skip the ✕ dots, use the gold pieces'
      step = 2
    } else {
      caption = 'Drag through every dot'
      step = 1
    }
  } else if (phase === 'done') {
    caption = 'Finish to make your kolam'
    step = 3
  } else if (phase === 'undo') {
    caption = 'Wrong turn? Drag back to undo'
    step = 3
  }

  const hintDone =
    reached.has(DEMO_HINT[0]) && reached.has(DEMO_HINT[1]) && Math.abs(DEMO_PATH.indexOf(DEMO_HINT[0]) - DEMO_PATH.indexOf(DEMO_HINT[1])) === 1
  const [sx, sy] = xy(DEMO_PATH[0], DEMO_N)

  return (
    <div className={'demo' + (reduced ? ' reduced' : '')} data-phase={phase}>
      <div className="demo-board">
        <svg
          viewBox={'-10 -10 ' + (SIZE + 20) + ' ' + (SIZE + 20)}
          className="demo-svg"
          role="img"
          aria-label="Demo: a finger drags one line from the glowing start dot through every dot, around the blocked dot and through the golden segment, then the line becomes a kolam."
        >
          <defs>
            <linearGradient id="demo-pg" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={SIZE} y2={SIZE}>
              <stop offset="0" stopColor="#ff4d8d" />
              <stop offset="0.5" stopColor="#ffb703" />
              <stop offset="1" stopColor="#1fc8b4" />
            </linearGradient>
          </defs>
          {Array.from({ length: 9 }, (_, i) => {
            if (i === DEMO_BLOCKED) return null
            const [x, y] = xy(i, DEMO_N)
            const out: JSX.Element[] = []
            if (i % DEMO_N < DEMO_N - 1 && i + 1 !== DEMO_BLOCKED) out.push(<line key={'h' + i} x1={x} y1={y} x2={x + CELL} y2={y} className="guide" />)
            if (i + DEMO_N < 9 && i + DEMO_N !== DEMO_BLOCKED) out.push(<line key={'v' + i} x1={x} y1={y} x2={x} y2={y + CELL} className="guide" />)
            return out
          })}
          {(() => {
            const [x1, y1] = xy(DEMO_HINT[0], DEMO_N)
            const [x2, y2] = xy(DEMO_HINT[1], DEMO_N)
            return <line x1={x1} y1={y1} x2={x2} y2={y2} className={'hint' + (hintDone ? ' done' : '')} />
          })()}

          {!solved && trailD && (
            <>
              <path d={trailD} className="trail-glow" />
              <path d={trailD} className="trail" stroke="url(#demo-pg)" />
            </>
          )}

          {Array.from({ length: 9 }, (_, i) => {
            const [x, y] = xy(i, DEMO_N)
            if (i === DEMO_BLOCKED) {
              return (
                <g key={i} className="blocked">
                  <circle cx={x} cy={y} r={20} />
                  <path d={'M' + (x - 9) + ',' + (y - 9) + ' L' + (x + 9) + ',' + (y + 9) + ' M' + (x + 9) + ',' + (y - 9) + ' L' + (x - 9) + ',' + (y + 9)} />
                </g>
              )
            }
            return <circle key={i} cx={x} cy={y} r={reached.has(i) ? 7 : 9} className={'pulli' + (reached.has(i) ? ' on' : '')} />
          })}

          {!solved && (
            <g className="startmark">
              <circle cx={sx} cy={sy} r={27} />
              <text x={sx} y={sy + 1} textAnchor="middle" dominantBaseline="central">
                ❀
              </text>
            </g>
          )}

          {solved && <KolamArt key={loopIndex} puzzle={DEMO_PUZZLE} path={DEMO_PATH} />}

          {fingerVisible && (
            <g transform={'translate(' + fx + ' ' + fy + ')'} className="demo-finger">
              <FingerIcon pressed={pressed} scale={1.1} />
            </g>
          )}
        </svg>
      </div>
      <p className={'demo-caption' + (phase === 'done' || phase === 'undo' ? ' done' : '')}>{caption}</p>
      <div className="demo-steps" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={i === step ? 'cur' : i < step ? 'on' : ''} />
        ))}
      </div>
    </div>
  )
}

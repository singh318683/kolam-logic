import { useEffect, useRef, useState } from 'react'
import { registerBack } from './backStack'

const FADE_MS = 300
const WPM = 200 // reading speed used to time the intro
const EXTRA_S = 1.5
const MIN_S = 6
const MAX_S = 12
const FACT_KEY = 'kolam.introFact'

export const WHAT =
  'Kolam: a pattern of lines around a grid of dots, drawn at the doorstep each dawn in South India.'
export const LOGIC = 'The Logic: connect every dot in one unbroken line.'

/** One cultural note per launch, shown in this order and remembered between launches. */
export const FACTS = [
  'It is traditionally drawn at dawn by the women of the home, to welcome Lakshmi, goddess of prosperity, and keep misfortune away.',
  'It is traditionally made with rice flour, so ants, birds and small creatures can eat it: a daily act of feeding others.',
  'When a home skips its morning kolam, neighbours may understand that the family is in mourning.',
  'The single unbroken loop of sikku kolam, drawn around the dots, has fascinated mathematicians and computer scientists for decades.',
  'In Margazhi, from mid-December to mid-January, streets fill with the largest kolams of the year, leading up to Pongal.',
  'Many people see drawing the kolam as a quiet, meditative way to begin the day.',
  'Across India, related floor-art traditions include rangoli in many regions, muggu in Andhra and Telangana, rangavalli in Karnataka and alpana in Bengal.',
]

function words(s: string): number {
  return s.trim().split(/\s+/).length
}

/** Seconds on screen: reading time for all visible text at 200 wpm, plus 1.5 s, kept between 6 and 12 s. */
export function introSeconds(fact: string): number {
  const n = words('Kolam Logic') + words(WHAT) + words(LOGIC) + words('Did you know?') + words(fact)
  return Math.min(MAX_S, Math.max(MIN_S, (n / WPM) * 60 + EXTRA_S))
}

// Picked once per page load, so React StrictMode's double render does not skip a fact.
let picked: number | null = null
function pickFact(): number {
  if (picked !== null) return picked
  let i = 0
  try {
    const raw = localStorage.getItem(FACT_KEY)
    const n = raw === null ? 0 : parseInt(raw, 10)
    i = Number.isFinite(n) && n >= 0 ? n % FACTS.length : 0
    localStorage.setItem(FACT_KEY, String((i + 1) % FACTS.length))
  } catch {
    i = 0
  }
  picked = i
  return i
}

/** The app's kolam mark, ringed by pulli dots like the app icon. */
function IntroArt() {
  const petal = 'M0,0 C7,-9 7,-19 0,-25 C-7,-19 -7,-9 0,0Z'
  return (
    <svg className="intro-art" viewBox="-40 -40 80 80" aria-hidden>
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2
        return <circle key={i} cx={(Math.cos(a) * 34).toFixed(2)} cy={(Math.sin(a) * 34).toFixed(2)} r={i % 3 === 0 ? 2.1 : 1.6} fill="#fff3dc" opacity="0.92" />
      })}
      {[0, 90, 180, 270].map((a) => (
        <path key={a} d={petal} transform={`rotate(${a})`} fill="#ff4d8d" />
      ))}
      {[45, 135, 225, 315].map((a) => (
        <path key={a} d={petal} transform={`rotate(${a}) scale(0.7)`} fill="#ffb703" />
      ))}
      <circle r="4" fill="#fff3dc" />
    </svg>
  )
}

/** Shown on every launch, timed to reading speed, then calls onDone. Tap anywhere (or Android back) to skip. */
export default function Intro({ onDone }: { onDone: () => void }) {
  const [factIndex] = useState(pickFact)
  const fact = FACTS[factIndex]
  const seconds = introSeconds(fact)
  const [leaving, setLeaving] = useState(false)
  const done = useRef(false)
  const timers = useRef<number[]>([])

  const finish = () => {
    if (done.current) return
    done.current = true
    onDone()
  }
  const leave = () => {
    if (done.current) return
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      finish()
      return
    }
    setLeaving(true)
    timers.current.push(window.setTimeout(finish, FADE_MS))
  }

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    timers.current.push(window.setTimeout(leave, reduced ? seconds * 1000 : seconds * 1000 - FADE_MS))
    const unregister = registerBack(leave)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') leave()
    }
    document.addEventListener('keydown', onKey)
    const t = timers.current
    return () => {
      t.forEach((id) => window.clearTimeout(id))
      unregister()
      document.removeEventListener('keydown', onKey)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div
      className={'intro' + (leaving ? ' leaving' : '')}
      role="dialog"
      aria-label="Welcome to Kolam Logic"
      data-fact={factIndex}
      data-seconds={seconds.toFixed(2)}
      onPointerDown={leave}
      onClick={leave}
    >
      <div className="intro-inner">
        <IntroArt />
        <h1 className="intro-title">Kolam Logic</h1>
        <p className="intro-text">{WHAT}</p>
        <p className="intro-text intro-logic">
          The <b>Logic</b>: connect every dot in one unbroken line.
        </p>
        <div className="intro-fact">
          <span className="intro-fact-label">Did you know?</span>
          <p>{fact}</p>
        </div>
      </div>
      <p className="intro-by">Ikshana Solutions</p>
      <p className="intro-skip">Tap to start</p>
      <div className="intro-progress" aria-hidden>
        <div className="intro-progress-bar" style={{ animationDuration: `${seconds}s` }} />
      </div>
    </div>
  )
}

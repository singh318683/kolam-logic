import { useEffect, useRef, useState } from 'react'
import { registerBack } from './backStack'

const SHOW_MS = 2000 // total time the intro is on screen (including fades)
const FADE_MS = 300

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

/** Shown on every launch for about 2 seconds, then calls onDone. Tap anywhere (or Android back) to skip. */
export default function Intro({ onDone }: { onDone: () => void }) {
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
    timers.current.push(window.setTimeout(leave, reduced ? SHOW_MS : SHOW_MS - FADE_MS))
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
      onPointerDown={leave}
      onClick={leave}
    >
      <div className="intro-inner">
        <IntroArt />
        <h1 className="intro-title">Kolam Logic</h1>
        <p className="intro-text">
          A kolam is a line pattern drawn on a grid of dots, made at the doorstep each morning in South India, traditionally with rice flour.
        </p>
        <p className="intro-text intro-logic">
          The <b>Logic</b>: connect every dot with one unbroken line.
        </p>
      </div>
      <p className="intro-by">Ikshana Solutions</p>
      <p className="intro-skip" aria-hidden>Tap to skip</p>
    </div>
  )
}

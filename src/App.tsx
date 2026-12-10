import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Board from './Board'
import { NOTES } from './notes'
import { LEVELS, WEEKDAYS, generate, validate, type Puzzle } from './puzzle'
import { addDays, dateKey, loadDaily, loadStats, markSeen, puzzleNumber, recordDaily, seen, type Stats } from './storage'

type Mode = 'daily' | 'practice'
type Kind = 'daily' | 'preview' | 'practice'

const SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const ORDER = [1, 2, 3, 4, 5, 6, 0] // Monday first

function fmt(ms: number): string {
  const s = Math.floor(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function randSeed(): string {
  return Math.random().toString(36).slice(2, 10)
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(ta)
      return ok
    } catch {
      return false
    }
  }
}

export default function App() {
  const today = useMemo(() => new Date(), [])
  const todayKey = dateKey(today)
  const yesterdayKey = dateKey(addDays(today, -1))
  const todayWd = today.getDay()
  const num = puzzleNumber(today)

  const [mode, setMode] = useState<Mode>('daily')
  const [weekday, setWeekday] = useState(todayWd)
  const [practiceSeed, setPracticeSeed] = useState(randSeed)
  const [stats, setStats] = useState<Stats>(() => loadStats(todayKey, yesterdayKey))
  const [help, setHelp] = useState(() => !seen())
  const [toast, setToast] = useState('')

  const kind: Kind = mode === 'daily' ? (weekday === todayWd ? 'daily' : 'preview') : 'practice'

  const puzzle = useMemo<Puzzle>(() => {
    if (kind === 'daily') return generate('kolam:' + todayKey, weekday)
    if (kind === 'preview') {
      let d = today
      for (let i = 0; i < 7; i++) {
        if (addDays(today, i).getDay() === weekday) {
          d = addDays(today, i)
          break
        }
      }
      return generate('preview:' + dateKey(d), weekday)
    }
    return generate('practice:' + practiceSeed + ':' + weekday, weekday)
  }, [kind, weekday, practiceSeed, todayKey, today])

  const showToast = useCallback((t: string) => {
    setToast(t)
    window.setTimeout(() => setToast(''), 1800)
  }, [])

  const closeHelp = () => {
    markSeen()
    setHelp(false)
  }

  const level = LEVELS[weekday]

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <KolamMark />
          <div>
            <h1>Kolam Logic</h1>
            <p className="by">by Ikshana Solutions</p>
          </div>
        </div>
        <div className="top-actions">
          <div className="chip" title="Daily streak" aria-label={`Streak ${stats.streak} days`}>
            <span aria-hidden>🪔</span> {stats.streak}
          </div>
          <button className="icon-btn" onClick={() => setHelp(true)} aria-label="How to play">
            ?
          </button>
        </div>
      </header>

      <nav className="tabs" role="tablist">
        <button role="tab" aria-selected={mode === 'daily'} className={mode === 'daily' ? 'on' : ''} onClick={() => setMode('daily')}>
          Daily
        </button>
        <button role="tab" aria-selected={mode === 'practice'} className={mode === 'practice' ? 'on' : ''} onClick={() => setMode('practice')}>
          Practice
        </button>
      </nav>

      <div className="days" role="group" aria-label="Choose weekday difficulty">
        {ORDER.map((wd) => {
          const isToday = wd === todayWd
          return (
            <button
              key={wd}
              className={'day' + (wd === weekday ? ' on' : '') + (isToday && mode === 'daily' ? ' today' : '')}
              onClick={() => setWeekday(wd)}
              aria-pressed={wd === weekday}
              aria-label={WEEKDAYS[wd]}
            >
              <span>{SHORT[wd]}</span>
              <small>{LEVELS[wd].n}×{LEVELS[wd].n}</small>
            </button>
          )
        })}
      </div>

      <div className="meta">
        <div>
          <strong>
            {kind === 'daily' ? `Kolam #${num} · ${WEEKDAYS[weekday]}` : kind === 'preview' ? `${WEEKDAYS[weekday]} sneak peek` : `Practice · ${level.label}`}
          </strong>
          <span>{level.blurb}</span>
        </div>
        {kind === 'practice' && (
          <button className="ghost" onClick={() => setPracticeSeed(randSeed())}>
            New puzzle
          </button>
        )}
      </div>
      {kind === 'preview' && (
        <p className="banner">Just a preview of {WEEKDAYS[weekday]}'s difficulty. It won't count towards your streak.</p>
      )}

      <Game
        key={puzzle.seed}
        puzzle={puzzle}
        kind={kind}
        num={num}
        todayKey={todayKey}
        yesterdayKey={yesterdayKey}
        onStats={setStats}
        toast={showToast}
        onPractice={() => {
          setMode('practice')
          setPracticeSeed(randSeed())
        }}
        onNewPractice={() => setPracticeSeed(randSeed())}
        onBackToDaily={() => {
          setMode('daily')
          setWeekday(todayWd)
        }}
      />

      <footer>
        <p>
          Kolam Logic · a daily path puzzle by <a href="https://www.ikshana-solutions.com" target="_blank" rel="noreferrer">Ikshana Solutions</a>
        </p>
        <p className="small">Best streak {stats.best} · Solved {stats.total}</p>
      </footer>

      {help && <HowTo onClose={closeHelp} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  )
}

interface GameProps {
  puzzle: Puzzle
  kind: Kind
  num: number
  todayKey: string
  yesterdayKey: string
  onStats: (s: Stats) => void
  toast: (t: string) => void
  onPractice: () => void
  onNewPractice: () => void
  onBackToDaily: () => void
}

function Game({ puzzle, kind, num, todayKey, yesterdayKey, onStats, toast, onPractice, onNewPractice, onBackToDaily }: GameProps) {
  const saved = useMemo(() => (kind === 'daily' ? loadDaily(todayKey) : null), [kind, todayKey])
  const [path, setPath] = useState<number[]>(saved ? saved.path : [puzzle.start])
  const [solved, setSolved] = useState(!!saved)
  const [ms, setMs] = useState(saved ? saved.ms : 0)
  const [msg, setMsg] = useState('')
  const [bad, setBad] = useState(-1)
  const [running, setRunning] = useState(false)
  const startRef = useRef<number | null>(null)

  useEffect(() => {
    if (!running || solved) return
    const id = window.setInterval(() => {
      if (startRef.current !== null) setMs(performance.now() - startRef.current)
    }, 250)
    return () => window.clearInterval(id)
  }, [running, solved])

  const noteIndex = useMemo(() => (kind === 'daily' ? num : Math.floor(Math.random() * NOTES.length)) % NOTES.length, [kind, num])

  const onChange = (np: number[]) => {
    if (startRef.current === null && np.length > 1) {
      startRef.current = performance.now()
      setRunning(true)
    }
    setPath(np)
    const v = validate(puzzle, np)
    if (v === 'ok') {
      const final = startRef.current === null ? 0 : performance.now() - startRef.current
      setMs(final)
      setSolved(true)
      setMsg('')
      setRunning(false)
      if (kind === 'daily') onStats(recordDaily(todayKey, yesterdayKey, { ms: final, path: np }))
    } else if (v === 'hints') {
      setMsg('Every dot is filled, but your line must also follow the golden segments. Rewind and try again.')
    } else {
      setMsg('')
    }
  }

  const onBad = (cell: number) => {
    setBad(cell)
    window.setTimeout(() => setBad(-1), 450)
    setMsg('Visit the numbered dots in order. The highest number is where your line ends.')
    window.setTimeout(() => setMsg((m) => (m.startsWith('Visit the numbered') ? '' : m)), 2200)
  }

  const undo = () => {
    if (solved || path.length <= 1) return
    onChange(path.slice(0, -1))
  }
  const reset = () => {
    if (solved) return
    startRef.current = null
    setRunning(false)
    setMs(0)
    setMsg('')
    setPath([puzzle.start])
  }

  const dayName = WEEKDAYS[puzzle.weekday]
  const shareText = () => {
    const url = window.location.origin + window.location.pathname
    return kind === 'daily'
      ? `Kolam Logic #${num} · ${dayName} · ${fmt(ms)} 🪷 ${url}`
      : `Kolam Logic · Practice (${dayName} level) · ${fmt(ms)} 🪷 ${url}`
  }
  const share = async () => {
    const ok = await copyText(shareText())
    toast(ok ? 'Copied to clipboard!' : 'Could not copy. Long-press to copy manually.')
  }

  const note = NOTES[noteIndex]

  return (
    <main className="game">
      <div className="status">
        <span className="timer" aria-label="Timer">⏱ {fmt(ms)}</span>
        <span className="progress">
          {path.length} / {puzzle.total} dots
        </span>
      </div>

      <div className={'board-card' + (solved ? ' won' : '')}>
        <Board puzzle={puzzle} path={path} solved={solved} bad={bad} onChange={onChange} onBad={onBad} />
      </div>

      {!solved && (
        <>
          <p className={'msg' + (msg ? ' show' : '')} role="status">
            {msg || (path.length <= 1 ? 'Start at the glowing dot and drag through every dot once.' : 'Keep going. Drag back to undo.')}
          </p>
          <div className="controls">
            <button className="ghost" onClick={undo} disabled={path.length <= 1}>
              ↶ Undo
            </button>
            <button className="ghost" onClick={reset} disabled={path.length <= 1}>
              ↺ Restart
            </button>
          </div>
        </>
      )}

      {solved && (
        <section className="win">
          <h2>🪷 Kolam complete!</h2>
          <p className="result">
            {kind === 'daily' ? `Kolam #${num}` : kind === 'preview' ? 'Preview' : 'Practice'} · {dayName} · <b>{fmt(ms)}</b>
          </p>
          <div className="controls">
            <button className="primary" onClick={share}>
              Share
            </button>
            {kind === 'practice' ? (
              <button className="ghost" onClick={onNewPractice}>
                Another puzzle
              </button>
            ) : (
              <button className="ghost" onClick={onPractice}>
                Practice more
              </button>
            )}
            {kind !== 'daily' && (
              <button className="ghost" onClick={onBackToDaily}>
                Today's puzzle
              </button>
            )}
          </div>
          {kind === 'daily' && <p className="small">Come back tomorrow for Kolam #{num + 1}. Your streak is safe if you solve one each day.</p>}
          <aside className="note">
            <h3>About kolam: {note.title}</h3>
            <p>{note.text}</p>
          </aside>
        </section>
      )}
    </main>
  )
}

function HowTo({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="How to play">
        <h2>How to play</h2>
        <ol>
          <li>
            <b>Draw one line</b> through <b>every dot</b> exactly once. Move up, down, left or right between neighbouring dots. No diagonals, no revisits.
          </li>
          <li>
            <b>Drag</b> with your finger or mouse, or <b>tap</b> a neighbouring dot to extend. Drag back (or tap an earlier dot) to rewind. Arrow keys and Backspace work too.
          </li>
          <li>
            Start at the <span className="k gold">glowing dot</span>. Golden segments are pieces of the answer that your line must use.
          </li>
          <li>
            <span className="k wp">1 2 3</span> Numbered dots must be visited in order. The highest number is where your line ends.
          </li>
          <li>
            Dots marked <span className="k x">✕</span> are blocked and are skipped.
          </li>
        </ol>
        <p>
          A new puzzle appears every day and gets harder through the week, from a little 4×4 on Monday to a big 8×8 on Sunday. Solve it and your line blooms into a kolam. Use <b>Practice</b> for extra puzzles at any level.
        </p>
        <button className="primary" onClick={onClose}>
          Let's draw
        </button>
      </div>
    </div>
  )
}

function KolamMark() {
  const petal = 'M0,0 C7,-9 7,-19 0,-25 C-7,-19 -7,-9 0,0Z'
  return (
    <svg className="mark" viewBox="-30 -30 60 60" aria-hidden>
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

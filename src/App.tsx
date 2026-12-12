import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Board from './Board'
import { NOTES } from './notes'
import { LEVELS, TIME_LIMITS, WEEKDAYS, generate, validate, type Puzzle } from './puzzle'
import { addDays, dateKey, loadDaily, loadSolvedMax, loadStats, markMoved, markSeen, markTip, migrateStorage, moved, puzzleNumber, recordDaily, recordLevel, seen, tipsSeen, type Stats } from './storage'
import { MAX_LEVEL, TIPS, levelInfo, levelPuzzle, limitText } from './levels'
import LevelMap from './LevelMap'
import Demo from './Demo'
import { registerBack } from './backStack'
import { setBannerVisible } from './ads/banner'
import { showRewarded, useRewardedStatus } from './ads/rewarded'
import Intro from './Intro'

/** Rewarded-ad buttons never show on Levels 1-15 (the very first, tiny puzzles): new players get a calm start. */
const ADS_FROM_LEVEL = 16
/** A player counts as "stuck" after this long without changing the line. */
const STUCK_MS = 20000
/** Extra time one rewarded ad buys, and how many times per attempt. */
const BONUS_MS = 30000
const MAX_BONUS = 2

type Mode = 'levels' | 'daily' | 'practice'
type Kind = 'level' | 'daily' | 'preview' | 'practice'

// Bring older saved data (daily-only versions) up to the Levels schema before anything reads it.
migrateStorage()

const SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const ORDER = [1, 2, 3, 4, 5, 6, 0] // Monday first

function fmt(ms: number): string {
  const s = Math.ceil(ms / 1000 - 1e-9)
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

function neverSolved(): boolean {
  try {
    const raw = localStorage.getItem('kolam.stats')
    return !raw || !(JSON.parse(raw).total > 0)
  } catch {
    return true
  }
}

export default function App() {
  const today = useMemo(() => new Date(), [])
  const todayKey = dateKey(today)
  const yesterdayKey = dateKey(addDays(today, -1))
  const todayWd = today.getDay()
  const num = puzzleNumber(today)

  const [mode, setMode] = useState<Mode>('levels')
  const [solvedMax, setSolvedMax] = useState(() => loadSolvedMax(MAX_LEVEL))
  // Returning players resume at their highest unlocked level.
  const [level, setLevel] = useState(() => Math.min(MAX_LEVEL, loadSolvedMax(MAX_LEVEL) + 1))
  const [view, setView] = useState<'play' | 'map'>('play')
  const [nonce, setNonce] = useState(0)
  const [tipDismissed, setTipDismissed] = useState(false)
  const [weekday, setWeekday] = useState(todayWd)
  const [practiceSeed, setPracticeSeed] = useState(randSeed)
  const [stats, setStats] = useState<Stats>(() => loadStats(todayKey, yesterdayKey))
  const [help, setHelp] = useState(() => !seen())
  const [toast, setToast] = useState('')
  // Intro screen on every launch/page load; the tutorial waits until it is gone.
  const [intro, setIntro] = useState(true)
  const appRef = useRef<HTMLDivElement>(null)
  // While the intro is up, the game underneath cannot be touched, focused or reached by keys.
  useEffect(() => {
    const el = appRef.current
    if (!el) return
    if (intro) el.setAttribute('inert', '')
    else el.removeAttribute('inert')
  }, [intro])

  // Native app: hide the bottom banner while the How to play tutorial is open.
  useEffect(() => {
    void setBannerVisible(!help && !intro)
  }, [help, intro])

  const kind: Kind = mode === 'levels' ? 'level' : mode === 'daily' ? (weekday === todayWd ? 'daily' : 'preview') : 'practice'
  const info = useMemo(() => (kind === 'level' ? levelInfo(level) : null), [kind, level])

  // Android back button closes the level map.
  useEffect(() => {
    if (view !== 'map' || help || intro) return
    return registerBack(() => setView('play'))
  }, [view, help, intro])

  // One-line tip the first time a new mechanic appears; shown once, then remembered.
  const tip = useMemo(() => {
    const t = kind === 'level' ? TIPS.get(level) : undefined
    return t && !tipsSeen().includes(t.key) ? t : null
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, level, nonce])
  const tipShown = !!tip && view === 'play' && !help && !intro && !tipDismissed
  useEffect(() => {
    if (tipShown && tip) markTip(tip.key)
  }, [tipShown, tip])
  useEffect(() => setTipDismissed(false), [level, nonce, mode])

  const goLevel = useCallback((l: number) => {
    setLevel(l)
    setNonce((n) => n + 1)
    setMode('levels')
    setView('play')
    window.scrollTo(0, 0)
  }, [])

  const puzzle = useMemo<Puzzle>(() => {
    if (kind === 'level') return levelPuzzle(level)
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
  }, [kind, level, weekday, practiceSeed, todayKey, today])

  const showToast = useCallback((t: string) => {
    setToast(t)
    window.setTimeout(() => setToast(''), 1800)
  }, [])

  const closeHelp = useCallback(() => {
    markSeen()
    setHelp(false)
  }, [])

  // Track the *visible* viewport. On iOS Safari (and in-app browsers like WhatsApp) the bottom
  // toolbar shrinks the visible area while 100vh stays tall, which hid the modal's button.
  useEffect(() => {
    const root = document.documentElement
    const vv = window.visualViewport
    const sync = () => {
      const h = vv ? vv.height : window.innerHeight
      const top = vv ? vv.offsetTop : 0
      root.style.setProperty('--vvh', `${Math.round(h)}px`)
      root.style.setProperty('--vvtop', `${Math.round(top)}px`)
      root.classList.toggle('vv-short', h < 620)
    }
    sync()
    window.addEventListener('resize', sync)
    vv?.addEventListener('resize', sync)
    vv?.addEventListener('scroll', sync)
    return () => {
      window.removeEventListener('resize', sync)
      vv?.removeEventListener('resize', sync)
      vv?.removeEventListener('scroll', sync)
    }
  }, [])

  const dayCfg = LEVELS[weekday]
  const limit: number | null = info ? info.limit : TIME_LIMITS[puzzle.weekday]

  return (
    <>
    <div className="app" ref={appRef}>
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
        <button role="tab" aria-selected={mode === 'levels'} className={mode === 'levels' ? 'on' : ''} onClick={() => { setMode('levels'); setView('play') }}>
          Levels
        </button>
        <button role="tab" aria-selected={mode === 'daily'} aria-label="Today's Kolam" className={mode === 'daily' ? 'on' : ''} onClick={() => { setMode('daily'); setView('play') }}>
          Today
        </button>
        <button role="tab" aria-selected={mode === 'practice'} className={mode === 'practice' ? 'on' : ''} onClick={() => { setMode('practice'); setView('play') }}>
          Practice
        </button>
      </nav>

      {mode !== 'levels' && (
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
      )}

      <div className="meta">
        {info ? (
          <>
            <div>
              <strong>
                Level {level} · World {info.world}
              </strong>
              <span>
                {info.worldName} · {info.tier} · {info.grid} · {limitText(info.limit)}
              </span>
            </div>
            <button className="ghost" onClick={() => setView(view === 'map' ? 'play' : 'map')} aria-label="Open level map" aria-expanded={view === 'map'}>
              ▦ Map
            </button>
          </>
        ) : (
          <>
            <div>
              <strong>
                {kind === 'daily' ? `Kolam #${num} · ${WEEKDAYS[weekday]}` : kind === 'preview' ? `${WEEKDAYS[weekday]} sneak peek` : `Practice · ${dayCfg.label}`}
              </strong>
              <span>{dayCfg.blurb}</span>
            </div>
            {kind === 'practice' && (
              <button className="ghost" onClick={() => setPracticeSeed(randSeed())}>
                New puzzle
              </button>
            )}
          </>
        )}
      </div>
      {tipShown && tip && view === 'play' && (
        <p className="banner tip" role="note">
          <span>{tip.text}</span>
          <button className="tip-x" onClick={() => setTipDismissed(true)} aria-label="Dismiss tip">
            ✕
          </button>
        </p>
      )}
      {kind === 'preview' && (
        <p className="banner">Just a preview of {WEEKDAYS[weekday]}'s difficulty. It won't count towards your streak.</p>
      )}

      {view === 'map' && info ? (
        <LevelMap solvedMax={solvedMax} current={level} onPick={goLevel} onClose={() => setView('play')} />
      ) : (
      <Game
        key={puzzle.seed + ':' + nonce}
        puzzle={puzzle}
        kind={kind}
        num={num}
        limit={limit}
        level={kind === 'level' ? level : 0}
        streak={stats.streak}
        todayKey={todayKey}
        yesterdayKey={yesterdayKey}
        onStats={setStats}
        onLevelSolved={(m) => { setSolvedMax(m); setTipDismissed(true) }}
        onNext={() => goLevel(Math.min(MAX_LEVEL, level + 1))}
        onMap={() => setView('map')}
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
        helpOpen={help || intro}
      />
      )}

      <footer>
        <p>
          Kolam Logic · a daily path puzzle by <a href="https://www.ikshana-solutions.com" target="_blank" rel="noreferrer">Ikshana Solutions</a> · <a href="/privacy.html" target="_blank" rel="noreferrer">Privacy</a>
        </p>
        <p className="small">Best streak {stats.best} · Solved {stats.total}</p>
      </footer>

      {help && !intro && <HowTo onClose={closeHelp} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
      {intro && <Intro onDone={() => setIntro(false)} />}
    </>
  )
}

interface GameProps {
  puzzle: Puzzle
  kind: Kind
  num: number
  todayKey: string
  yesterdayKey: string
  limit: number | null
  level: number
  streak: number
  onStats: (s: Stats) => void
  onLevelSolved: (solvedMax: number) => void
  onNext: () => void
  onMap: () => void
  toast: (t: string) => void
  onPractice: () => void
  onNewPractice: () => void
  onBackToDaily: () => void
  helpOpen: boolean
}

function Game({ puzzle, kind, num, limit, level, streak, todayKey, yesterdayKey, onStats, onLevelSolved, onNext, onMap, toast, onPractice, onNewPractice, onBackToDaily, helpOpen }: GameProps) {
  const saved = useMemo(() => (kind === 'daily' ? loadDaily(todayKey) : null), [kind, todayKey])
  const [path, setPath] = useState<number[]>(saved ? saved.path : [puzzle.start])
  const [solved, setSolved] = useState(!!saved)
  const timed = limit !== null // early levels have no timer
  const limitMs = (limit ?? 0) * 1000
  const nextRef = useRef<HTMLButtonElement>(null)
  // Remaining time in ms. Saved solves also store elapsed time; convert it so older results still read sensibly.
  const [left, setLeft] = useState(() => (saved ? (saved.leftMs ?? Math.max(0, limitMs - saved.ms)) : limitMs))
  const [timeUp, setTimeUp] = useState(false)
  const [peek, setPeek] = useState(false) // lets the player look at the board on the time's up screen
  const [msg, setMsg] = useState('')
  const [bad, setBad] = useState(-1)
  const [running, setRunning] = useState(false)
  const startRef = useRef<number | null>(null)

  // ---- Rewarded ads (opt-in, native app only) ----
  const adStatus = useRewardedStatus()
  const [bonusMs, setBonusMs] = useState(0) // extra time earned from ads this attempt
  const bonusRef = useRef(0)
  const [bonusUses, setBonusUses] = useState(0)
  const [stuck, setStuck] = useState(false)
  const adBusy = useRef(false) // an ad is on screen: the game clock is frozen
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  const totalMs = () => limitMs + bonusRef.current

  // First-game nudge: for players who have never finished a puzzle and never moved, show a pulsing
  // finger on the start dot if they haven't moved ~4 s after reaching the board.
  const nudgeEligible = useRef(!moved() && neverSolved())
  const dismissNudge = useCallback(() => {
    if (!nudgeEligible.current) return
    nudgeEligible.current = false
    markMoved()
    setNudge(false)
  }, [])
  const [nudge, setNudge] = useState(false)
  const enteredAt = useRef<number | null>(null)
  const idleMs = useRef(0)
  useEffect(() => {
    if (!nudgeEligible.current || helpOpen || solved || timeUp || path.length > 1) {
      if (path.length > 1 && nudgeEligible.current) {
        nudgeEligible.current = false
        markMoved()
        setNudge(false)
      }
      if (enteredAt.current !== null) {
        idleMs.current += performance.now() - enteredAt.current
        enteredAt.current = null
      }
      return
    }
    enteredAt.current = performance.now()
    const wait = Math.max(0, 4000 - idleMs.current)
    const id = window.setTimeout(() => setNudge(true), wait)
    return () => window.clearTimeout(id)
  }, [helpOpen, solved, timeUp, path.length])

  useEffect(() => {
    if (!running || solved || timeUp) return
    const tick = () => {
      if (startRef.current === null) return
      if (adBusy.current) return
      const remaining = Math.max(0, totalMs() - (performance.now() - startRef.current))
      setLeft(remaining)
      if (remaining <= 0) {
        setTimeUp(true)
        setRunning(false)
      }
    }
    const id = window.setInterval(tick, 200)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, solved, timeUp, limitMs, bonusMs])

  // Android back button closes the Time's up overlay (same as "See the board").
  useEffect(() => {
    if (!timeUp || peek) return
    return registerBack(() => setPeek(true))
  }, [timeUp, peek])

  const remainingNow = () =>
    !timed ? Infinity : startRef.current === null ? totalMs() : Math.max(0, totalMs() - (performance.now() - startRef.current))

  const noteIndex = useMemo(
    () => (kind === 'daily' ? num : kind === 'level' ? level : Math.floor(Math.random() * NOTES.length)) % NOTES.length,
    [kind, num, level],
  )

  // After a level is solved, bring the Next level button into view once the bloom has played.
  const levelSolved = kind === 'level' && solved
  useEffect(() => {
    if (!levelSolved) return
    const id = window.setTimeout(() => nextRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 2400)
    return () => window.clearTimeout(id)
  }, [levelSolved])

  const onChange = (np: number[]) => {
    if (timeUp || remainingNow() <= 0) return
    if (startRef.current === null && np.length > 1) {
      startRef.current = performance.now()
      if (timed) setRunning(true)
    }
    setPath(np)
    const v = validate(puzzle, np)
    if (v === 'ok') {
      const elapsed = startRef.current === null ? 0 : performance.now() - startRef.current
      const remaining = remainingNow()
      if (timed) setLeft(remaining)
      setSolved(true)
      setMsg('')
      setRunning(false)
      if (kind === 'daily' && remaining > 0) onStats(recordDaily(todayKey, yesterdayKey, { ms: elapsed, leftMs: remaining, path: np }))
      if (kind === 'level' && remaining > 0) {
        const r = recordLevel(level, todayKey, yesterdayKey, MAX_LEVEL)
        onStats(r.stats)
        onLevelSolved(r.solvedMax)
      }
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
    if (solved || timeUp || path.length <= 1) return
    onChange(path.slice(0, -1))
  }
  const reset = () => {
    if (solved) return
    startRef.current = null
    setRunning(false)
    setTimeUp(false)
    setPeek(false)
    bonusRef.current = 0
    setBonusMs(0)
    setBonusUses(0)
    setLeft(limitMs)
    setMsg('')
    setPath([puzzle.start])
  }

  // "Stuck" = the line has not changed for a while. Resets on every move.
  useEffect(() => {
    setStuck(false)
    if (solved || timeUp || helpOpen) return
    const id = window.setTimeout(() => setStuck(true), STUCK_MS)
    return () => window.clearTimeout(id)
  }, [path, solved, timeUp, helpOpen])

  // Runs one rewarded ad with the game clock frozen. Returns true only if the reward was earned.
  const runAd = async (): Promise<boolean> => {
    if (adBusy.current) return false
    adBusy.current = true
    const t0 = performance.now()
    const res = await showRewarded()
    const dt = performance.now() - t0
    adBusy.current = false
    if (!alive.current) return false
    if (startRef.current !== null) startRef.current += dt // the ad's time does not count against the player
    if (res === 'rewarded') return true
    toast(res === 'dismissed' ? 'Watch the whole ad to get the reward.' : 'No ad available right now.')
    return false
  }

  // Reward: reveal the next correct move from the reference solution.
  const watchForHint = async () => {
    if (!(await runAd())) return
    const sol = puzzle.solution
    let k = 0
    while (k < path.length && k < sol.length && path[k] === sol[k]) k++
    const wentBack = k < path.length
    const np = sol.slice(0, Math.min(sol.length, k + 1))
    onChange(np)
    toast(wentBack ? 'Back to your last correct dot, plus the next move.' : 'Next move revealed.')
  }

  // Reward: +30 seconds (also continues a run that just timed out).
  const watchForTime = async () => {
    if (!(await runAd())) return
    const wasUp = timeUp
    bonusRef.current += BONUS_MS
    setBonusMs(bonusRef.current)
    setBonusUses((n) => n + 1)
    if (wasUp) {
      startRef.current = performance.now() - (limitMs + bonusRef.current - BONUS_MS)
      setTimeUp(false)
      setPeek(false)
      setRunning(true)
      setLeft(BONUS_MS)
      setMsg('')
    } else {
      setLeft(remainingNow())
    }
    toast('+30 seconds')
  }

  // Where the ad buttons may show: native app with a preloaded ad, never on the first levels, never once finished.
  const adEligible = !helpOpen && !solved && !(kind === 'level' && level < ADS_FROM_LEVEL)
  const adReady = adStatus === 'ready' && adEligible
  const showHintAd = adReady && !timeUp && stuck && path.length < puzzle.total
  const timeAdOk = adReady && timed && bonusUses < MAX_BONUS
  const showTimeAd = timeAdOk && !timeUp && running && left <= 20000
  const showTimeUpAd = timeAdOk && timeUp
  // The slot is reserved (not just the buttons) so the board never jumps when a button fades in.
  const adSlot = !timeUp && !solved && adEligible && adStatus !== 'off'

  const dayName = WEEKDAYS[puzzle.weekday]
  const shareText = () => {
    const url = window.location.origin + window.location.pathname
    if (kind === 'level') return `Kolam Logic · Level ${level} · ${timed ? fmt(left) + ' left ' : ''}🪷 ${url}`
    return kind === 'daily'
      ? `Kolam Logic #${num} · ${dayName} · ${fmt(left)} left 🪷 ${url}`
      : `Kolam Logic · Practice (${dayName} level) · ${fmt(left)} left 🪷 ${url}`
  }
  const share = async () => {
    const ok = await copyText(shareText())
    toast(ok ? 'Copied to clipboard!' : 'Could not copy. Long-press to copy manually.')
  }

  const note = NOTES[noteIndex]

  return (
    <main className="game">
      <div className="status">
        <span
          className={'timer' + (running && !solved && !timeUp && left <= 10000 ? ' urgent' : '') + (timeUp ? ' out' : '') + (timed ? '' : ' none')}
          aria-label={timed ? 'Time remaining' : 'No time limit on this level'}
          role="timer"
        >
          {timed ? `⏳ ${fmt(left)}` : '🌸 No timer'}
        </span>
        <span className="progress">
          {path.length} / {puzzle.total}<span className="dots-word"> dots</span>
        </span>
        {!solved && !timeUp && (
          <div className="status-actions">
            <button className="ghost mini" onClick={undo} disabled={path.length <= 1} aria-label="Undo">
              ↶ <span>Undo</span>
            </button>
            <button className="ghost mini" onClick={reset} disabled={path.length <= 1} aria-label="Restart">
              ↺ <span>Restart</span>
            </button>
          </div>
        )}
      </div>

      {adSlot && (
        <div className="ad-row" aria-live="polite">
          <button className={'ghost mini ad-btn' + (showHintAd ? ' on' : '')} onClick={watchForHint} disabled={!showHintAd} tabIndex={showHintAd ? 0 : -1} aria-hidden={!showHintAd}>
            🎬 <span>Watch ad: next move</span>
          </button>
          {timed && (
            <button className={'ghost mini ad-btn' + (showTimeAd ? ' on' : '')} onClick={watchForTime} disabled={!showTimeAd} tabIndex={showTimeAd ? 0 : -1} aria-hidden={!showTimeAd}>
              🎬 <span>Watch ad: +30s</span>
            </button>
          )}
        </div>
      )}

      <div className="board-slot">
      <div className={'board-card' + (solved ? ' won' : '')}>
        <Board puzzle={puzzle} path={path} solved={solved} locked={timeUp} bad={bad} onChange={onChange} onBad={onBad} nudge={nudge} onTouch={dismissNudge} />
        {timeUp && !peek && (
          <div className="timesup" role="alertdialog" aria-label="Time's up">
            <div className="timesup-box">
              <h2>⏳ Time's up</h2>
              <p>
                You connected {path.length} of {puzzle.total} dots.
              </p>
              <div className="controls">
                <button className="primary" onClick={reset}>
                  Retry
                </button>
                <button className="ghost" onClick={() => setPeek(true)}>
                  See the board
                </button>
              </div>
              {showTimeUpAd && (
                <button className="ghost mini ad-btn on" onClick={watchForTime}>
                  🎬 <span>Watch ad: +30s and keep going</span>
                </button>
              )}
              {kind === 'daily' && <p className="small">Your streak only counts when you solve today's puzzle before time runs out.</p>}
            </div>
          </div>
        )}
      </div>
      </div>

      {timeUp && peek && (
        <div className="controls">
          <button className="primary" onClick={reset}>
            Retry
          </button>
          {showTimeUpAd && (
            <button className="ghost" onClick={watchForTime}>
              🎬 Watch ad: +30s
            </button>
          )}
        </div>
      )}

      {!solved && !timeUp && (
        <>
          <p className={'msg' + (msg ? ' show' : '')} role="status">
            {msg || (path.length <= 1 ? 'Start at the glowing dot and drag through every dot once.' : 'Keep going. Drag back to undo.')}
          </p>
          <div className="controls below-controls">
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
        <section className={'win' + (kind === 'level' ? ' level' : '')}>
          <h2>{kind === 'level' ? `🪷 Level ${level} complete!` : '🪷 Kolam complete!'}</h2>
          <p className="result">
            {kind === 'level' ? (
              <>
                {levelInfo(level).worldName} · <b>{timed ? `Solved with ${fmt(left)} left` : 'Solved'}</b>
              </>
            ) : (
              <>
                {kind === 'daily' ? `Kolam #${num}` : kind === 'preview' ? 'Preview' : 'Practice'} · {dayName} · <b>Solved with {fmt(left)} left</b>
              </>
            )}
          </p>
          {kind !== 'practice' && kind !== 'preview' && streak > 0 && (
            <p className="streak-line">
              🪔 <b>{streak}-day streak</b>
            </p>
          )}
          <div className="controls">
            {kind === 'level' && level < MAX_LEVEL && (
              <button className="primary" ref={nextRef} onClick={onNext}>
                Next level ▸
              </button>
            )}
            <button className={kind === 'level' && level < MAX_LEVEL ? 'ghost' : 'primary'} onClick={share}>
              Share
            </button>
            {kind === 'level' ? (
              <button className="ghost" onClick={onMap}>
                ▦ Map
              </button>
            ) : kind === 'practice' ? (
              <button className="ghost" onClick={onNewPractice}>
                Another puzzle
              </button>
            ) : (
              <button className="ghost" onClick={onPractice}>
                Practice more
              </button>
            )}
            {kind !== 'daily' && kind !== 'level' && (
              <button className="ghost" onClick={onBackToDaily}>
                Today's puzzle
              </button>
            )}
          </div>
          {kind === 'level' && level >= MAX_LEVEL && <p className="small">You have finished all {MAX_LEVEL} levels. Try Today's Kolam for a fresh puzzle each day.</p>}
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
  const [rules, setRules] = useState(false)
  useEffect(() => registerBack(onClose), [onClose])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [onClose])

  return (
    <div className="modal-back" onClick={onClose} onPointerDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="howto-title">
        <div className="modal-head">
          <h2 id="howto-title">How to play</h2>
          <button className="modal-x" onClick={onClose} aria-label="Close how to play">
            <svg viewBox="0 0 24 24" aria-hidden width="18" height="18">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="modal-body">
          <Demo />
          <button className="rules-toggle" onClick={() => setRules((r) => !r)} aria-expanded={rules} aria-controls="howto-rules">
            {rules ? 'Hide rules' : 'Rules'} <span aria-hidden>{rules ? '▴' : '▾'}</span>
          </button>
          <div id="howto-rules" className="rules" hidden={!rules}>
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
            <li>
              <b>Beat the clock.</b> The first 40 levels have no timer. After that each puzzle has a countdown that starts with your first move. Solve before it reaches 0:00. Today's Kolam: Monday 1:00, Tuesday 1:30, Wednesday and Thursday 2:00, Friday and Saturday 3:00, Sunday 5:00.
            </li>
          </ol>
          <p>
            Play <b>Levels</b> to start with tiny grids and grow, 600 levels in 15 worlds. <b>Today</b> has a new puzzle every day that gets harder through the week, from a little 4×4 on Monday to a big 8×8 on Sunday. Solve any puzzle and your line blooms into a kolam, and solving one each day keeps your 🪔 streak going. Use <b>Practice</b> for extra puzzles at any level.
          </p>
            <p className="small"><a href="/privacy.html" target="_blank" rel="noreferrer">Privacy policy</a></p>
          </div>
        </div>
        <div className="modal-foot">
          <button className="primary" onClick={onClose}>
            Let me try
          </button>
        </div>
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


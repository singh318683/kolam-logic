import { useEffect, useRef, useState } from 'react'
import { MAX_LEVEL, WORLDS, WORLD_SIZE, WORLD_TABLE, worldOf, worldStart } from './levels'

interface Props {
  solvedMax: number
  current: number
  onPick: (level: number) => void
  onClose: () => void
}

/** Level select: a grid of worlds with progress; tap a world to see its 40 levels. Solved levels can be replayed. */
export default function LevelMap({ solvedMax, current, onPick, onClose }: Props) {
  const unlocked = Math.min(MAX_LEVEL, solvedMax + 1)
  const [world, setWorld] = useState<number | null>(null)
  const curRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (world !== null) curRef.current?.scrollIntoView({ block: 'nearest' })
  }, [world])

  if (world === null) {
    return (
      <section className="levelmap" aria-label="Level map">
        <div className="lm-head">
          <strong>Worlds</strong>
          <span>
            {solvedMax} of {MAX_LEVEL} solved
          </span>
          <button className="ghost mini" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="worlds">
          {Array.from({ length: WORLDS }, (_, i) => i + 1).map((w) => {
            const start = worldStart(w)
            const locked = start > unlocked
            const done = Math.max(0, Math.min(WORLD_SIZE, solvedMax - start + 1))
            const isCur = worldOf(unlocked) === w
            return (
              <button
                key={w}
                className={'wtile' + (locked ? ' locked' : '') + (isCur ? ' cur' : '') + (done === WORLD_SIZE ? ' full' : '')}
                disabled={locked}
                data-world={w}
                onClick={() => setWorld(w)}
                aria-label={`World ${w}, ${WORLD_TABLE[w - 1].name}, ${locked ? 'locked' : done + ' of ' + WORLD_SIZE + ' solved'}`}
              >
                <b>{locked ? '🔒' : w}</b>
                <small>{locked ? 'World ' + w : done + '/' + WORLD_SIZE}</small>
                <i style={{ width: (done / WORLD_SIZE) * 100 + '%' }} />
              </button>
            )
          })}
        </div>
        <p className="lm-note">Tap a world to pick a level. Solve a level to unlock the next one.</p>
      </section>
    )
  }

  const w = WORLD_TABLE[world - 1]
  const start = worldStart(world)
  return (
    <section className="levelmap" aria-label={`World ${world} levels`}>
      <div className="lm-head">
        <button className="ghost mini" onClick={() => setWorld(null)}>
          ◂ Worlds
        </button>
        <strong>
          World {world}: {w.name}
        </strong>
        <span>{w.tier}</span>
      </div>
      <div className="levels">
        {Array.from({ length: WORLD_SIZE }, (_, i) => start + i).map((l) => {
          const locked = l > unlocked
          const solved = l <= solvedMax
          return (
            <button
              key={l}
              ref={l === Math.min(current, unlocked) ? curRef : undefined}
              className={'ltile' + (locked ? ' locked' : '') + (solved ? ' solved' : '') + (l === unlocked && !solved ? ' next' : '') + (l === current ? ' cur' : '')}
              disabled={locked}
              data-level={l}
              onClick={() => onPick(l)}
              aria-label={`Level ${l}${locked ? ', locked' : solved ? ', solved' : ', next to play'}`}
            >
              {locked ? '🔒' : l}
              {solved && <em aria-hidden>✓</em>}
            </button>
          )
        })}
      </div>
    </section>
  )
}

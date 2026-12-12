// A tiny stack of "close me" handlers. Overlays (How to play, Time's up) register while open;
// the Android back button (see native.ts) calls the most recent one. Does nothing on the web.
type Handler = () => void
const stack: Handler[] = []

export function registerBack(fn: Handler): () => void {
  stack.push(fn)
  return () => {
    const i = stack.lastIndexOf(fn)
    if (i >= 0) stack.splice(i, 1)
  }
}

/** Runs the top handler. Returns false when nothing was open. */
export function handleBack(): boolean {
  const fn = stack[stack.length - 1]
  if (!fn) return false
  fn()
  return true
}

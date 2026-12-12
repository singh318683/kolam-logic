import { useSyncExternalStore } from 'react'
import { ADMOB_REWARDED_ID_ANDROID, ADMOB_USE_TEST_IDS } from './admobConfig'

/**
 * Opt-in rewarded ad (native Android app only; the website never loads the plugin).
 *
 * Status:
 *   off      no ads here (web, consent refused, plugin missing): buttons stay hidden
 *   loading  an ad is being prepared (buttons stay hidden)
 *   ready    one rewarded ad is preloaded: buttons may show
 *   showing  the ad is on screen
 *
 * A reward is granted ONLY when the plugin's "Rewarded" event fired, and it is handed out after the ad
 * is closed (so the game clock never runs while the ad is up). Dismissing early or any failure grants nothing.
 */
export type RewardedStatus = 'off' | 'loading' | 'ready' | 'showing'
export type RewardedResult = 'rewarded' | 'dismissed' | 'failed'

type AdMobModule = typeof import('@capacitor-community/admob')
let mod: AdMobModule | null = null
let status: RewardedStatus = 'off'
const subs = new Set<() => void>()
let earned = false
let settle: ((r: RewardedResult) => void) | null = null
let retryTimer: number | undefined
let expireTimer: number | undefined
let failures = 0

function set(s: RewardedStatus) {
  if (s === status) return
  status = s
  subs.forEach((f) => f())
}

/** React hook: current status. */
export function useRewardedStatus(): RewardedStatus {
  return useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => status,
  )
}

export function rewardedStatus(): RewardedStatus {
  return status
}

/** Called by banner.ts once the plugin is initialised and consent allows ad requests. */
export async function startRewarded(m: AdMobModule): Promise<void> {
  if (mod) return
  mod = m
  const { AdMob, RewardAdPluginEvents: E } = m
  try {
    await AdMob.addListener(E.Rewarded, () => {
      if (status === 'showing') earned = true
    })
    await AdMob.addListener(E.Dismissed, () => finish(earned ? 'rewarded' : 'dismissed'))
    await AdMob.addListener(E.FailedToShow, () => finish('failed'))
    await AdMob.addListener(E.Loaded, () => {
      if (status === 'loading') {
        failures = 0
        set('ready')
        // Rewarded ads expire after about an hour: quietly refresh before that.
        window.clearTimeout(expireTimer)
        expireTimer = window.setTimeout(() => {
          if (status === 'ready') void load()
        }, 50 * 60 * 1000)
      }
    })
    await AdMob.addListener(E.FailedToLoad, () => {
      if (status === 'loading') loadFailed()
    })
  } catch (e) {
    console.warn('AdMob rewarded unavailable:', e)
    mod = null
    return
  }
  void load()
}

function loadFailed() {
  set('off') // no fill: buttons hidden, play is never blocked
  failures += 1
  if (failures > 5) return
  window.clearTimeout(retryTimer)
  retryTimer = window.setTimeout(() => void load(), Math.min(15 * 60_000, 20_000 * 2 ** (failures - 1)))
}

async function load(): Promise<void> {
  if (!mod) return
  window.clearTimeout(retryTimer)
  set('loading')
  try {
    await mod.AdMob.prepareRewardVideoAd({ adId: ADMOB_REWARDED_ID_ANDROID, isTesting: ADMOB_USE_TEST_IDS })
  } catch (e) {
    console.warn('AdMob rewarded failed to load:', e)
    if (status === 'loading') loadFailed()
  }
}

function finish(r: RewardedResult) {
  if (!settle) return
  const f = settle
  settle = null
  const result = r === 'rewarded' && !earned ? 'dismissed' : r
  earned = false
  set('loading')
  f(result)
  void load() // preload the next one
}

/** Shows the preloaded ad. Resolves after it closes: 'rewarded' only if the Rewarded event fired. */
export function showRewarded(): Promise<RewardedResult> {
  if (!mod || status !== 'ready' || settle) return Promise.resolve('failed')
  earned = false
  set('showing')
  return new Promise<RewardedResult>((resolve) => {
    settle = resolve
    mod!.AdMob.showRewardVideoAd().catch((e: unknown) => {
      // Closing the ad early also rejects (REWARDED_AD_CANCELLED) just before the Dismissed event arrives.
      // Give the real event a moment to land; if none does, treat it as a failed show.
      console.warn('AdMob rewarded show rejected:', e)
      window.setTimeout(() => {
        if (settle === resolve) finish('failed') // only if THIS show is still waiting (not a later one)
      }, 1500)
    })
  })
}




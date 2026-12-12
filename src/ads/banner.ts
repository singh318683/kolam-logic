import { startRewarded } from './rewarded'
import { ADMOB_BANNER_ID_ANDROID, ADMOB_TEST_DEVICE_IDS, ADMOB_USE_TEST_IDS } from './admobConfig'

/**
 * Bottom anchored adaptive banner for the native Android app only.
 * On the web nothing here runs: the plugin is loaded with a dynamic import that only happens
 * inside the native app, so the website stays ad-free.
 *
 * The banner's real height (dp == CSS px) is written to the CSS variable --ad-h on <html>;
 * the layout adds that to its bottom padding. 0 when no banner is shown.
 */

type AdMobModule = typeof import('@capacitor-community/admob')
let mod: AdMobModule | null = null
let loaded = false // a banner is on screen (or hidden)
let shown = false
let wantedVisible = true
/** Whether the native banner view is currently hidden by hideBanner(). */
let nativeHidden = false
let syncing: Promise<void> = Promise.resolve()

/** Height the banner last reported while visible. */
let reported = 0

function applyHeight(): void {
  const h = loaded && shown && wantedVisible ? reported : 0
  document.documentElement.style.setProperty('--ad-h', Math.max(0, Math.round(h)) + 'px')
}

export async function initBanner(): Promise<void> {
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string } }).Capacitor
  if (!cap?.isNativePlatform?.()) return
  if (cap.getPlatform && cap.getPlatform() !== 'android') return
  applyHeight()

  try {
    mod = await import('@capacitor-community/admob')
    const { AdMob } = mod

    // Listen for size changes first, so the very first report is not missed.
    await AdMob.addListener(mod.BannerAdPluginEvents.SizeChanged, (size) => {
      const h = size?.height ?? 0
      // hideBanner()/removeBanner() report 0; keep the last real height so resume can restore the space.
      if (h > 0) {
        reported = h
        loaded = true
        shown = true
      }
      applyHeight()
      if (!wantedVisible) void syncVisibility()
    })
    await AdMob.addListener(mod.BannerAdPluginEvents.FailedToLoad, () => {
      reported = 0
      loaded = false
      applyHeight()
    })
    await AdMob.addListener(mod.BannerAdPluginEvents.Loaded, () => {
      // If the size event was missed, reserve a standard banner height anyway (better a little spare room than an overlap).
      if (reported <= 0) reported = 60
      loaded = true
      shown = true
      applyHeight()
    })

    await AdMob.initialize({
      initializeForTesting: ADMOB_USE_TEST_IDS,
      testingDevices: ADMOB_TEST_DEVICE_IDS,
    })

    // Google's UMP consent flow: ask for consent info, show the form if it is required.
    let canRequestAds = true
    try {
      const info = await AdMob.requestConsentInfo()
      canRequestAds = info.canRequestAds
      if (info.status === mod.AdmobConsentStatus.REQUIRED && info.isConsentFormAvailable) {
        const after = await AdMob.showConsentForm()
        canRequestAds = after.canRequestAds
      }
    } catch (e) {
      // Consent lookup failed (e.g. offline). UMP keeps any earlier decision; try to load ads anyway,
      // the SDK itself refuses requests when consent is required and missing.
      console.warn('AdMob consent:', e)
    }
    if (!canRequestAds) return

    // Preload one rewarded ad (opt-in "Watch ad" buttons). Never blocks the banner or play.
    void startRewarded(mod).catch((e) => console.warn('AdMob rewarded:', e))

    await AdMob.showBanner({
      adId: ADMOB_BANNER_ID_ANDROID,
      adSize: mod.BannerAdSize.ADAPTIVE_BANNER,
      position: mod.BannerAdPosition.BOTTOM_CENTER,
      isTesting: ADMOB_USE_TEST_IDS,
    })
    await syncVisibility()
  } catch (e) {
    console.warn('AdMob banner unavailable:', e)
    loaded = false
    applyHeight()
  }
}

/**
 * Makes the native banner match `wantedVisible`. Calls are chained so rapid open/close
 * (React StrictMode runs effects twice) cannot leave hide and resume out of order.
 */
function syncVisibility(): Promise<void> {
  syncing = syncing.then(async () => {
    if (!mod || !loaded) {
      applyHeight()
      return
    }
    try {
      if (wantedVisible && nativeHidden) {
        await mod.AdMob.resumeBanner()
        nativeHidden = false
        shown = true
      } else if (!wantedVisible && !nativeHidden) {
        await mod.AdMob.hideBanner()
        nativeHidden = true
        shown = false
      }
    } catch (e) {
      console.warn('AdMob banner visibility:', e)
    }
    applyHeight()
  })
  return syncing
}

/** Hide the banner (and free its space) or bring it back, e.g. while the How to play tutorial is open. */
export function setBannerVisible(visible: boolean): Promise<void> {
  wantedVisible = visible
  applyHeight()
  return syncVisibility()
}



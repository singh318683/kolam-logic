// ============================================================================
//  AdMob configuration.
//
//  ADMOB_USE_TEST_IDS is false since the Play release: RELEASE builds use the real Kolam Logic ad units.
//  DEBUG builds (installed from Android Studio, debuggable) still use Google's official TEST ad units
//  automatically, so testing on your own phone never shows or counts real ads.
//  Set ADMOB_USE_TEST_IDS to true to force test ads everywhere.
// ============================================================================

/** true = Google test ad units in every build. false = real units in release builds, test units in debuggable builds. */
export const ADMOB_USE_TEST_IDS = false

/** True when running inside a debuggable Android build (MainActivity exposes it as window.KolamBuild). */
function isDebugBuild(): boolean {
  try {
    const kb = (globalThis as { KolamBuild?: { isDebuggable?: () => boolean } }).KolamBuild
    return kb?.isDebuggable?.() === true
  } catch {
    return false
  }
}

/** true when this run must use Google's test ad units: forced by the flag, or a debuggable build. */
export const ADMOB_TEST_ADS = ADMOB_USE_TEST_IDS || isDebugBuild()

/** AdMob app ID (Android). The manifest reads it from strings.xml (admob_app_id), which holds the real ID. Test ID: ca-app-pub-3940256099942544~3347511713 */
export const ADMOB_APP_ID_ANDROID = 'ca-app-pub-7991398343029209~3576785796'

// ---- Ad units (Android) ----
const BANNER_TEST = 'ca-app-pub-3940256099942544/9214589741'
const BANNER_REAL = 'ca-app-pub-7991398343029209/2347143803'
const REWARDED_TEST = 'ca-app-pub-3940256099942544/5224354917'
const REWARDED_REAL = 'ca-app-pub-7991398343029209/6094817129'

/** Bottom banner ad unit (anchored adaptive). Test unit in debug builds or when ADMOB_USE_TEST_IDS is true. */
export const ADMOB_BANNER_ID_ANDROID = ADMOB_TEST_ADS ? BANNER_TEST : BANNER_REAL

/** Rewarded ad unit ("Watch ad: show next move" / "+30s"). Test unit in debug builds or when ADMOB_USE_TEST_IDS is true. */
export const ADMOB_REWARDED_ID_ANDROID = ADMOB_TEST_ADS ? REWARDED_TEST : REWARDED_REAL

/**
 * Optional hashed device IDs that should receive test ads even with real ad units
 * (logcat prints "Use ... setTestDeviceIds(...)"). Android emulators are test devices automatically.
 */
export const ADMOB_TEST_DEVICE_IDS: string[] = []


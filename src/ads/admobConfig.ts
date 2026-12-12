// ============================================================================
//  AdMob configuration.  >>> REAL IDs ARE ALREADY HERE; ONE FLAG SWITCHES THEM ON <<<
//
//  While ADMOB_USE_TEST_IDS is true the app uses Google's official TEST ad units
//  (they only show test creatives; safe on your own phone):
//    https://developers.google.com/admob/android/test-ads
//
//  Before the Play release build:
//    1. Set ADMOB_USE_TEST_IDS to false (this file, one line).
//    2. In android/app/src/main/res/values/strings.xml set admob_app_id to
//       ca-app-pub-7991398343029209~3576785796
//       (the AdMob APP ID is read by the Android manifest, so it cannot switch at runtime).
//    3. npm run android:sync, then rebuild.
// ============================================================================

/** true while testing: Google's test ad units are used. Set to false only for the Play release build. */
export const ADMOB_USE_TEST_IDS = true

/** AdMob app ID (Android). Test: ca-app-pub-3940256099942544~3347511713 (this value must ALSO match strings.xml). */
export const ADMOB_APP_ID_ANDROID = 'ca-app-pub-3940256099942544~3347511713'
/** Real AdMob app ID for Kolam Logic. Goes into strings.xml (admob_app_id) for the release build. */
export const ADMOB_APP_ID_ANDROID_REAL = 'ca-app-pub-7991398343029209~3576785796'

// ---- Ad units (Android) ----
const BANNER_TEST = 'ca-app-pub-3940256099942544/9214589741'
const BANNER_REAL = 'ca-app-pub-7991398343029209/2347143803'
const REWARDED_TEST = 'ca-app-pub-3940256099942544/5224354917'
const REWARDED_REAL = 'ca-app-pub-7991398343029209/6094817129'

/** Bottom banner ad unit (anchored adaptive). Test unless ADMOB_USE_TEST_IDS is false. */
export const ADMOB_BANNER_ID_ANDROID = ADMOB_USE_TEST_IDS ? BANNER_TEST : BANNER_REAL

/** Rewarded ad unit ("Watch ad: show next move" / "+30s"). Test unless ADMOB_USE_TEST_IDS is false. */
export const ADMOB_REWARDED_ID_ANDROID = ADMOB_USE_TEST_IDS ? REWARDED_TEST : REWARDED_REAL

/**
 * Optional hashed device IDs that should receive test ads even with real ad units
 * (logcat prints "Use ... setTestDeviceIds(...)"). Android emulators are test devices automatically.
 */
export const ADMOB_TEST_DEVICE_IDS: string[] = []

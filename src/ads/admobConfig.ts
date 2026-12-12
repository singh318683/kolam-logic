// ============================================================================
//  AdMob configuration.  >>> REAL IDs GO HERE, ONE LINE EACH <<<
//
//  Right now these are Google's official TEST IDs (they only show test ads):
//    https://developers.google.com/admob/android/test-ads
//  Before publishing, replace both with the IDs from your AdMob account, and set
//  ADMOB_USE_TEST_IDS to false.
//
//  The AdMob APP ID (with a ~) must ALSO be changed in
//  android/app/src/main/res/values/strings.xml  (admob_app_id).
// ============================================================================

/** true while using Google's test IDs. Only test creatives are served then. */
export const ADMOB_USE_TEST_IDS = true

/** AdMob app ID (Android). Test: ca-app-pub-3940256099942544~3347511713 */
export const ADMOB_APP_ID_ANDROID = 'ca-app-pub-3940256099942544~3347511713'

/** Bottom banner ad unit (Android, anchored adaptive). Test: ca-app-pub-3940256099942544/9214589741 */
export const ADMOB_BANNER_ID_ANDROID = 'ca-app-pub-3940256099942544/9214589741'

/**
 * Optional hashed device IDs that should receive test ads even with real ad units
 * (logcat prints "Use ... setTestDeviceIds(...)"). Android emulators are test devices automatically.
 */
export const ADMOB_TEST_DEVICE_IDS: string[] = []

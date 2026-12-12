# Kolam Logic on Android (Android Studio)

The Android app is the same web game wrapped with [Capacitor](https://capacitorjs.com). Everything is bundled, so it works offline.

- App name: **Kolam Logic**
- Package id (appId): **com.ikshana.kolamlogic**
- Version: **1.4.0** (versionCode **5**)
- minSdk **26** (Android 8.0), targetSdk **36**, compileSdk **37**
- Portrait only. Banner ads only (test IDs for now), see Ads below.

## Open and run it (Windows)

1. **Get the code outside OneDrive.** OneDrive sync often breaks Gradle builds. Use a plain folder such as `C:\Users\sudha\Apps\kolam-logic`.
   - First time: `git clone https://github.com/singh318683/kolam-logic.git C:\Users\sudha\Apps\kolam-logic`
   - Later: open a terminal in that folder and run `git pull`.
2. **Install Node.js LTS** from nodejs.org (once).
3. In a terminal in the repo folder run:
   ```
   npm install
   npm run android:sync
   ```
   `android:sync` builds the web game and copies it into the Android project. **Run it again after every web change**, then re-run the app in Android Studio.
4. **Open the `android` folder** (not the repo root) in Android Studio: File > Open > `C:\Users\sudha\Apps\kolam-logic\android`. Let Gradle sync finish. If it asks, accept the JDK that ships with Android Studio and install the Android SDK platform it suggests (API 37).
   - Shortcut: `npm run android:open` opens it for you.
5. **Run it.** Pick a phone (USB debugging on) or an emulator at the top and press the green Run button. A debug APK is also made by `cd android` then `gradlew assembleDebug` (output: `android\app\build\outputs\apk\debug\app-debug.apk`).

## Make a signed release bundle for Google Play

1. In Android Studio: **Build > Generate Signed App Bundle / APK** > **Android App Bundle** > Next.
2. Under Key store path choose **Create new...** and make a new **upload keystore** (a `.jks` file) in a safe place **outside the repo**. Pick strong passwords and an alias such as `kolam-upload`.
3. Choose the **release** build type and Finish. The `.aab` appears in `android\app\release\`. Upload it in Play Console.
4. **Back up the keystore file and both passwords** (password manager plus a second copy somewhere safe). If you lose the upload key you need Google's reset process to ship updates. Never commit it; `.gitignore` already blocks `*.jks` and `*.keystore`.
5. For the next release, raise `versionCode` (and `versionName`) in `android/app/build.gradle` before building.

## Handy commands

| Command | What it does |
| --- | --- |
| `npm run android:sync` | Build the web game and copy it into the Android project |
| `npm run android:open` | Open the `android` folder in Android Studio |
| `npm run android:run` | Sync, then run on a connected phone or emulator |
| `npm run android:debug` | Sync, then build the debug APK |
| `npm run android:assets` | Regenerate the app icon and splash from `scripts/make-icons.mjs` |

## Notes

- The Play Store icon is `store/play-icon-512.png`.
- Google Play requires new apps and updates to target API 36 or higher (from 31 Aug 2026). This project targets 36.
- Native-only behaviour (Android back button closes a dialog first, no pinch zoom, no text selection) lives in `src/native.ts` and only turns on inside the app. The website is unchanged.
- AdMob (banner + rewarded) is already wired in; see the Ads section below.


## Ads (banner + rewarded)

The Android app shows one **anchored adaptive banner** at the bottom, above the navigation bar, and one optional **rewarded ad**: a small "🎬 Watch ad" button that appears when a player is stuck ("next move") or low on time ("+30s"). There are no interstitial (between-level) ads. The website stays ad-free.

Rewarded button rules (src/App.tsx): never on Levels 1-15, never once the puzzle is solved, shown only when an ad has finished preloading, and the reward is granted only after the ad's reward event fired and the ad is closed. Closing early or any load/show failure gives nothing and never blocks play.

**Ad IDs.** Since version 1.5.1 (versionCode 7) the app is set up for the Play release and uses the real Kolam Logic IDs:

| What | Real ID |
| --- | --- |
| AdMob app ID (strings.xml, admob_app_id) | ca-app-pub-7991398343029209~3576785796 |
| Banner unit | ca-app-pub-7991398343029209/2347143803 |
| Rewarded unit | ca-app-pub-7991398343029209/6094817129 |

ADMOB_USE_TEST_IDS in src/ads/admobConfig.ts is **false**. Debug builds are protected automatically: a build installed from Android Studio (Run) is debuggable, MainActivity tells the web code so, and debuggable builds keep using Google's test ad units and test mode. Only release builds (the signed bundle for Play) request real ads. Set ADMOB_USE_TEST_IDS to true to force test ads in every build.

Never tap real ads on your own device. If you ever install a release build on your phone, add its device ID to ADMOB_TEST_DEVICE_IDS in src/ads/admobConfig.ts (logcat prints it).

**Consent:** on start the app runs Google's UMP consent flow and shows the consent form where it is required (for example in the EEA/UK). The banner loads only after that. The consent message itself is created in the AdMob console (Privacy & messaging).

**Behaviour:** the layout reserves exactly the banner's height, and anything scrolled into view (for example the Next level button) keeps clear of the banner. If the banner fails to load, the space goes back to 0. The banner is hidden while the How to play tutorial is open.

**Later: app-ads.txt.** Once you have an AdMob publisher ID, put an app-ads.txt file at https://www.ikshana-solutions.com/app-ads.txt containing
"google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0", and make sure the developer website in the Play listing is ikshana-solutions.com.

**Play Console declarations to update** when the app contains ads:

- App content > Ads: answer "Yes, my app contains ads".
- Data safety: declare that the app (through the AdMob SDK) collects or shares data such as device or other IDs, app interactions and diagnostics, used for advertising.
- Advertising ID: declare that the app uses the advertising ID (the app requests the AD_ID permission).
- Target audience: if the app is not meant for children, do not include under-13 age groups, otherwise Families policy applies.


## Release to Play

Current release: versionCode 7, versionName 1.5.1. Every new upload to Play needs a higher versionCode.

1. In PowerShell, in the project folder: `git pull`, then `npm run android:sync` (builds the web app and copies it into the Android project).
2. In Android Studio open the `android` folder and wait for Gradle sync. Then **Build > Generate Signed App Bundle / APK...**, choose **Android App Bundle**, and click Next.
3. Keystore: pick your upload keystore (or **Create new...** the first time). Enter the keystore password, key alias and key password. Keep **release** selected and finish.
4. The bundle is written to `android/app/release/app-release.aab` (Android Studio shows the path with a **locate** link when it finishes). Upload that file in Play Console. A command-line `./gradlew bundleRelease` instead writes an unsigned bundle to `android/app/build/outputs/bundle/release/`.
5. **Back up the keystore file and its passwords** somewhere safe (password manager plus a second copy). They are never committed to git.
6. **Play App Signing:** let Google manage the app signing key (the default for new apps). Your keystore is then only the upload key, and Google can reset a lost upload key.

The release build does not shrink or obfuscate code (minifyEnabled false), which avoids R8 breaking Capacitor or the AdMob plugin. It targets API 36, as Google Play requires.


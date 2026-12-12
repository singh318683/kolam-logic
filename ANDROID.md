# Kolam Logic on Android (Android Studio)

The Android app is the same web game wrapped with [Capacitor](https://capacitorjs.com). Everything is bundled, so it works offline.

- App name: **Kolam Logic**
- Package id (appId): **com.ikshana.kolamlogic**
- Version: **1.0.0** (versionCode **1**)
- minSdk **26** (Android 8.0), targetSdk **36**, compileSdk **37**
- Portrait only. No ads yet (AdMob comes later).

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
- To add AdMob later, add `@capacitor-community/admob` and run `npm run android:sync`.

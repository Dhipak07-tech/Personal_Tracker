# Android Build & Release Guide (Capacitor)

Daymark packages the responsive React web application into a native Android APK using **Capacitor** (`com.dhipak.daymark`).

---

## 1. Prerequisites

- **Node.js** `20.19+` / `22.12+` and `npm`
- **JDK 21** (Temurin / OpenJDK 21)
- **Android SDK** (`platform-tools`, `platforms;android-37` or matching `compileSdkVersion`, `build-tools`) and optionally Android Studio
- `android/local.properties` pointing to your local SDK:
  ```properties
  sdk.dir=C:\\Users\\Dhipak\\AppData\\Local\\Android\\Sdk
  ```

---

## 2. Syncing Web Changes to Android

Before building an APK, ensure your Supabase public credentials are set in `.env.local`, then build the web bundle and sync Capacitor:

```bash
npm run build
npx cap sync android
```

---

## 3. Generating the Debug APK

From the repository root:

```powershell
cd android
.\gradlew.bat assembleDebug
```

Output:
`android/app/build/outputs/apk/debug/app-debug.apk`

Install on a USB-connected device (with USB Debugging enabled):

```powershell
adb install -r android\app\build\outputs\apk\debug\app-debug.apk
```

---

## 4. Signing Configuration & Keystore Security

Release APKs must always be signed with the **same persistent release keystore** so future updates install cleanly over older versions.

1. Never commit `*.jks`, `*.keystore`, or `android/keystore.properties` to Git (all are excluded in `.gitignore` and `android/.gitignore`).
2. Keep a secure offline backup of:
   - `android/keystore/daymark-release.jks`
   - `android/keystore.properties`
3. If setting up a fresh machine, copy `android/keystore.properties.example` to `android/keystore.properties` and restore your backed-up `.jks` file:
   ```properties
   storeFile=keystore/daymark-release.jks
   storePassword=YOUR_STORE_PASSWORD
   keyAlias=daymark
   keyPassword=YOUR_KEY_PASSWORD
   ```

---

## 5. Building a Signed Release APK

```powershell
npm run build
npx cap sync android
cd android
.\gradlew.bat assembleRelease
```

Output:
`android/app/build/outputs/apk/release/app-release.apk`

Verify the APK signature:

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\build-tools\37.0.0\apksigner.bat" verify --verbose android\app\build\outputs\apk\release\app-release.apk
```

---

## 6. Releasing Future Updates

For every new release:

1. Increment `versionCode` (integer, e.g. `1` → `2`) and `versionName` (e.g. `"1.0.0"` → `"1.0.1"`) in `android/app/build.gradle`.
2. Update `src/lib/release-info.ts` with the new version, release date, APK size, SHA-256, and download filename.
3. Build with the **same** `daymark-release.jks` keystore (`.\gradlew.bat assembleRelease`).
4. Copy the signed APK to `public/downloads/` and rebuild/redeploy Vercel so `/download` serves the new version.

---

## 7. Troubleshooting

- **App opens `SetupScreen` on Android:** `.env.local` was missing when `npm run build` ran before `npx cap sync android`. Add `.env.local`, rebuild `dist/`, re-sync, and rebuild the APK.
- **Gradle fails due to missing SDK platform:** Install the required platform and build-tools via Android Studio SDK Manager or `sdkmanager`.
- **Update fails to install (`INSTALL_FAILED_UPDATE_INCOMPATIBLE`):** The new APK was signed with a different keystore than the installed app. Always sign releases with the original `daymark-release.jks`.

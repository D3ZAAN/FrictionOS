# FrictionOS

Calm daily tracker for moments of lost focus — built as a web/PWA app with Tauri v2 cloud builds for **Windows (.exe / .msi)** and **Android (.apk)**.

## Cloud Build via GitHub Actions (No Local Build Required)
1. Push this repository to GitHub (default branch `main`).
2. Open the **Actions** tab and select **Build FrictionOS (PC & Android)** (or let the push to `main` trigger it automatically).
3. Click **Run workflow** if triggering manually.
4. When finished, download from the run's **Artifacts**:
   - **`FrictionOS-PC-Windows`** — `.exe` and `.msi` installers
   - **`FrictionOS-Android-APK`** — signed universal `FrictionOS-universal-signed.apk`

## Local Web Development
```bash
npm install
npm run dev
npm run build
```

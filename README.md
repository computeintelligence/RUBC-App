# Osizweni Church App

The app is a static React SPA built with Vite and React Router. Supabase provides
authentication, application data and file storage; see
[supabase/README.md](./supabase/README.md) for database configuration and
migrations.

## Run locally

```bash
npm ci
npm run dev
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (or
`VITE_SUPABASE_PUBLISHABLE_KEY`) before building. For native builds, set
`VITE_SUPABASE_AUTH_REDIRECT_URL` to the app's registered deep-link callback
base URL and allow that URL in Supabase Auth. The default web callback uses the
app's origin and HashRouter route.

## Build

```bash
npm run lint
npm run build
```

The build emits a standalone static site in `dist/`; `dist/index.html` is the
entry point. `base: "./"` and HashRouter keep asset and route URLs suitable for
static hosting and Android WebViews. The generated `dist/` directory can be
copied into a Capacitor web asset directory.

## Android APK

Only the built site is an app: `dist/index.html` is a browser page that loads the
bundled code from `./assets/`. The `index.html` in the repository root is the Vite
development entry (`/src/main.jsx`) and does not open in a browser or WebView, so
uploading the source folder to an APK converter fails with "index.html is not a
browser page".

```bash
npm run build
```

That builds the site into `dist/` and writes `dist/rubc-app-apk.zip` with
`index.html` at the zip root — the artifact to upload to a website-to-APK
converter. Every deploy publishes it next to the app, so it can be downloaded
from `https://rubc-osizweni2.netlify.app/rubc-app-apk.zip` without a local build.
`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (or
`VITE_SUPABASE_PUBLISHABLE_KEY`) must be set during the build, because Vite
inlines them into the bundle.

For a native Capacitor build, `capacitor.config.json` already points at `dist`:

```bash
npm i -D @capacitor/cli && npm i @capacitor/core @capacitor/android
npx cap add android
npx cap sync android
```

Then open `android/` in Android Studio to build the APK. Set
`VITE_SUPABASE_AUTH_REDIRECT_URL` to the app's deep-link callback base URL before
the native build so password-reset emails return to the app.


## App structure

- `src/App.jsx` defines the React Router routes; `src/main.jsx` mounts the app.
- Browser Supabase access uses the caller's session and relies on database RLS.
- The Supabase browser client and entity/storage helpers are in `src/lib/`.
- Book chapter import and sync instructions are documented in
  [supabase/README.md](./supabase/README.md).

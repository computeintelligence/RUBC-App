# AGENTS.md

## Project Context

This is the Osizweni Church app, a static Vite + React 19 SPA written in
JavaScript. React Router's HashRouter handles client-side routes, and Supabase
provides authentication, application data and storage. The static `dist/`
output can be hosted normally or copied into a Capacitor Android build.

Start with `README.md` for local setup and `supabase/README.md` for Supabase
configuration, migrations and book chapter importing.

## Key Files

- `index.html` and `src/main.jsx`: static document and React entry point.
- `src/App.jsx`: HashRouter route tree and top-level providers.
- `src/routes/*.jsx`: client-side pages and layouts.
- `src/lib/supabase.js`: browser Supabase client. App data uses the signed-in
  user's client and relies on database RLS; never add a service credential to
  the client bundle.
- `src/api/supabaseClient.js`: Supabase-backed entity and storage helpers.
- `src/lib/AuthContext.jsx` and `src/components/auth/`: Supabase Auth session,
  login, registration, recovery and MFA flows.
- `vite.config.js`: keep the relative `base: "./"` for static/WebView asset
  paths and use the React plugin.

## Supabase and Client Security

- Every browser operation uses the signed-in user's Supabase session and relies
  on RLS. Protect member and admin operations with database policies; UI route
  guards are not authorization.
- Only `VITE_SUPABASE_URL` and a publishable/anon key belong in the static app.
  Never bundle service credentials.
- Configure `VITE_SUPABASE_AUTH_REDIRECT_URL` with the registered native
  callback URL for a mobile build; otherwise web builds use the current origin
  with a HashRouter callback.

## Auth and Rendering

- Keep auth pages outside authenticated layouts. Preserve Supabase Auth flows,
  same-origin return-target validation and the MFA flow when styling or
  changing these pages.
- Read browser globals/storage only in effects and event handlers. Format
  dates/numbers with explicit locale and time zone.

## Working Notes

- `npm run dev` starts the Vite development server.
- `npm run build` emits the static SPA into `dist/`. Do not commit generated
  output.
- Run `npm run lint` before finishing code changes. Write JavaScript/JSX only.

# Strudel Desktop (Electron)

An Electron app for Strudel, built around the website in `../website`.

## Dev (with HMR)

From the repo root:

```sh
pnpm desktop:dev
```

This starts the Astro dev server and an Electron window pointed at
`http://localhost:4321` (retrying until the server is up). Edits to website
sources hot-reload inside the window via Astro/Vite HMR.

## Run the production build locally

```sh
pnpm desktop        # builds the website, then opens Electron against it
```

In production the static build (`website/dist`) is served from a privileged
custom scheme at `strudel://app/` (Astro emits root-absolute asset paths, so
the site needs a real origin — plain `file://` won't work).

## Package

```sh
pnpm desktop:build  # builds the website, then packages with electron-builder
```

Output lands in `src-electron/release/`. The website build is shipped as an
extra resource (`Resources/dist` inside the app).

Note: the `electronVersion` in `electron-builder.yml` is pinned because
electron is hoisted to the pnpm workspace root — keep it in sync with the
`electron` devDependency in `package.json`.

If the electron binary is missing after a fresh `pnpm install` (pnpm gates
postinstall scripts), run `pnpm rebuild electron` or
`node node_modules/electron/install.js`.

## macOS signing & notarization (optional)

By default the build is unsigned and runs locally. Signing is
opt-in via [electron-builder's code signing system](https://www.electron.build/docs/features/code-signing/):

- **Sign**: have a `Developer ID Application` certificate in your keychain
  (auto-discovered), or set `CSC_LINK` / `CSC_KEY_PASSWORD`. The app is signed
  with the hardened runtime and `build/entitlements.mac.plist`.
- **Notarize**: additionally set `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`,
  and `APPLE_TEAM_ID`; electron-builder notarizes automatically.
- **Force-skip signing** (e.g. a cert is in the keychain but you want an
  unsigned build): `CSC_IDENTITY_AUTO_DISCOVERY=false pnpm desktop:build`.

# Project Context — FlashChess (Wizard Chess 3D)

## What this app is
- An interactive 3D Gothic cathedral chess game.
- Features: sculpted stone pieces, melee capture animations, stone shatter physics, single-player AI, and optional AI music generation.
- Built with React, Three.js, Vite, Express, and TypeScript.
- Originally made in Google AI Studio (app ID `9071b4df-1dbd-404e-83f9-e0012b5a14f2`).

## How to run locally
1. Install dependencies: `npm install`
2. (Optional) Set `GEMINI_API_KEY` in `.env.local` for music generation.
3. Start the app: `npm run dev`
4. Open http://localhost:3002/

## Local changes made in this workspace
- **Port is now 3002** (was 3000). Port 3000 is left free for other apps.
- `server.ts`: port parsing now validates `PORT`. If `PORT` is not set, not a number, or not in the range 1–65535, the server uses **3002**. (The shell environment sets `PORT=0`, which used to make the server pick a random port.)
- `vite.config.ts`: `server.port` set to **3002**.
- `README.md`: updated with the app name, local URL on port 3002, `PORT` variable note, and optional `GEMINI_API_KEY` note.
- Dependencies were installed with bun because npm left out `gaxios`, which broke `google-auth-library`.
- **Responsive design** for desktops, laptops, tablets and phones:
  - `index.html`: viewport meta now has `viewport-fit=cover` (safe areas on notched phones).
  - `src/App.tsx`: `isCompactViewport` is true when width <= 1024px or height <= 560px. In compact mode, side panels start closed and the Controls panel opens as a bottom sheet. A window resize closes the sheet when the view is no longer compact.
  - `src/styles.css`: layout breakpoints raised to `max-width: 1024px` and `max-height: 560px`. A "Responsive Refinements" section at the end of the file adds compact spacing, safe-area padding and scrollable panels.
  - `src/wizardChessEngine.js`: camera and projection now adapt to the viewport shape. `getResponsiveFraming` gives a zoom below 1 and a pose distance factor from `narrowT` (tall/narrow screens), `wideT` (aspect 1.2 to 1.55, e.g. 4:3 landscape tablets) and `shortT` (short screens). `applyResponsiveProjection` and `fitPosePosition` use these values. Touch taps get 14px of slack.
  - Checked at 1024x768 and 844x390: the board, top bar, Controls sheet and Move History panel fit with no overlap or cut-off.
- **Deployable on Vercel and Render** (from the GitHub repo `main` branch):
  - `server/musicHandler.ts`: the `/api/music/generate` logic, moved out of `server.ts` and exported as `handleMusicGenerate(body)`, which returns `{ status, body }`. Both hosts share this one file.
  - `server.ts`: now a thin Express server. The route calls `handleMusicGenerate`. With `NODE_ENV=production` it serves the built `dist` folder and the SPA fallback; otherwise it uses Vite dev middleware. Port comes from `PORT`, default 3002.
  - `api/music/generate.ts`: Vercel serverless function for `POST /api/music/generate`. It calls `handleMusicGenerate` and sets `maxDuration: 60`.
  - `vercel.json`: Vercel settings for a Vite app: build `npm run build`, output `dist`, SPA rewrite to `/index.html`, `/api/*` left to the function.
  - `render.yaml`: Render Blueprint for a Node web service: Node 22.18.0, `NODE_ENV=production`, build `npm install && npm run build`, start `npm start`, `GEMINI_API_KEY` as a dashboard secret.
  - `package.json`: `start` is now `tsx server.ts`. Pre-scripts use a cross-platform `node -e` check. Added `engines.node` = `22.x`.
  - `tsconfig.json`: includes `server` and `api`.
  - Deploy steps are in `README.md` under "Deploy".

## Project layout
- `server.ts` — Express server, Vite dev middleware, `/api/music/generate` endpoint (Gemini Lyria; needs `GEMINI_API_KEY`).
- `vite.config.ts` — Vite config, port 3002, alias `@` to `./src`.
- `index.html` — page title "Wizard Chess 3D".
- `src/` — app code: `App.tsx`, `main.tsx`, `wizardChessEngine.js`, plus `ai/`, `audio/`, `components/`, `graphics/`.
- `test/applet.test.mjs` — existing test file.
- `metadata.json`, `.env.example` — AI Studio metadata and env template.

## Scripts (`package.json`)
- `dev`: `tsx server.ts` (predev installs deps if `node_modules/.bin` is missing)
- `build`: `vite build`
- `start`: `node server.ts`
- `lint`: `tsc --noEmit`
- `preview`: `vite preview`

## Known issues / notes
- Vite HMR (hot reload) uses port 24678. Another program on this PC already uses that port, so the browser console shows "Port 24678 is already in use". The app still loads and plays. Fix: stop the other program, or set `server.hmr.port` in `vite.config.ts`.
- `bun` is not on the system PATH. Use the Freebuff bun binary if bun is needed.
- This folder is not a git repository.
- `GEMINI_API_KEY` is optional. The chess game works without it. Music generation needs a valid, billing-enabled key.
- `vite build` works on this PC after replacing the `lightningcss-win32-x64-msvc` native file: bun install had copied a truncated copy. Reinstall the package if this happens again.
- Vercel serverless functions limit the request body to 4.5 MB. Music generation with an attached image larger than that works on Render, not on Vercel.
- The game's optional multiplayer code calls `/api/rooms/*`, and the screenshot tool calls `/api/upload-screenshot`. These routes are not in `server.ts`, so they are not served by the Express server or the Vercel function. Multiplayer still has its local same-browser fallback.

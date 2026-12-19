<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# FlashChess (Wizard Chess 3D)

An interactive 3D Gothic cathedral chess game. It has sculpted stone pieces, cinematic melee captures, stone shatter physics, and single-player AI.

This app was made in Google AI Studio: https://ai.studio/apps/9071b4df-1dbd-404e-83f9-e0012b5a14f2

## Run Locally

**Prerequisites:** Node.js 22

1. Install dependencies:
   `npm install`
2. (Optional) To use the music generation feature, set `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key. The chess game works without this key.
3. Run the app:
   `npm run dev`
4. Open http://localhost:3002/ in your browser.

## Notes

- The app runs on port **3002**. Port 3000 is left free for other apps.
- To use a different port, set the `PORT` environment variable before `npm run dev`. If `PORT` is not set or is not valid, the app uses 3002.
- The music generation endpoint (`/api/music/generate`) uses Gemini Lyria. It needs a valid, billing-enabled `GEMINI_API_KEY`.

## Deploy

The app is a standard Vite project with one API route (`/api/music/generate`). It can be deployed from the GitHub repo `main` branch to Vercel or Render.

### Vercel

`vercel.json` holds the build settings. Vercel serves the static `dist` folder and runs `api/music/generate.ts` as a serverless function.

1. In Vercel, choose **Add New > Project** and import the GitHub repo `topraveenkn/FlashChess`.
2. Keep the defaults. Vercel detects Vite and uses `npm run build` with output folder `dist`.
3. (Optional, for music only) Add the environment variable `GEMINI_API_KEY` in **Settings > Environment Variables**. Set it for Production, Preview and Development.
4. Click **Deploy**.

Limits on Vercel: a serverless function request body must be under 4.5 MB. So music prompts work, but image attachments larger than that do not work on Vercel. Use Render for large image attachments. The function timeout is set to 60 seconds in `api/music/generate.ts`.

### Render

`render.yaml` is a Render Blueprint with the web service settings. Render runs the Express server (`server.ts`), which serves the built `dist` folder and the API route.

Option A, Blueprint: in Render, choose **New > Blueprint**, select the GitHub repo, and apply. The file sets Node 22.18, `NODE_ENV=production`, build `npm install && npm run build`, and start `npm start`.

Option B, manual Web Service: set Build Command to `npm install && npm run build`, Start Command to `npm start`, and add these environment variables:
- `NODE_ENV` = `production` (the server then serves `dist` instead of starting the Vite dev server)
- `NODE_VERSION` = `22.18.0`
- `GEMINI_API_KEY` = your key (optional, for music only)

Render sets `PORT` for the service. The server uses it when it is a valid port number.

### API route on both hosts

Both hosts expose the same URL: `POST /api/music/generate`. The handler logic lives in `server/musicHandler.ts` and is shared by the Express route in `server.ts` and the Vercel function in `api/music/generate.ts`.

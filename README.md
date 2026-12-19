<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# FlashChess (Wizard Chess 3D)

An interactive 3D Gothic cathedral chess game. It has sculpted stone pieces, cinematic melee captures, stone shatter physics, and single-player AI.

This app was made in Google AI Studio: https://ai.studio/apps/9071b4df-1dbd-404e-83f9-e0012b5a14f2

## Run Locally

**Prerequisites:** Node.js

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

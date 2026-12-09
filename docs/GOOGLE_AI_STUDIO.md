# Google AI Studio integration

DashForge's AI Studio tab calls the Gemini API from Next.js server routes. This lets the dashboard use Google AI Studio API credentials without placing them in browser JavaScript.

## Connect Gemini
1. Open [Google AI Studio](https://aistudio.google.com/).
2. Create or select an API key in the API key area.
3. In Vercel, open the **dashforge-multi-ai-hub** project and add `GOOGLE_AI_STUDIO_API_KEY` to the **Preview** environment first.
4. Redeploy the preview branch.
5. Open the DashForge preview, select **AI Studio → Google AI Studio**, and refresh model discovery.
6. Run a small test prompt. The app should list models available to that key and return a Gemini response.

## What is integrated
- Gemini model discovery via the Google Generative Language API.
- Server-side `generateContent` calls.
- API key passed in the request header, never in the URL or browser bundle.
- Configurable default model via `GOOGLE_AI_MODEL`.
- Request validation and bounded provider timeouts.

## AI Studio app projects
The Google AI Studio Build workspace is a separate product surface. DashForge links to it and uses its Gemini API, but it does not automatically create or publish a separate AI Studio Build project. A dedicated AI Studio app export/import workflow can be added after the dashboard's authentication and workspace model are completed.

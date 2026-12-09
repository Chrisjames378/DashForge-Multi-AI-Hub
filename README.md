# DashForge Multi-AI Hub

A Next.js command centre for Google AI Studio (Gemini), xAI Grok, agent cataloguing and integration health.

## Features in this foundation
- Responsive dashboard with Overview, AI Studio, Agent Lab, Integrations and Activity views.
- Server-side Google AI Studio and xAI Grok API routes. Provider credentials are never sent to the browser.
- Health endpoint reports configured integrations without exposing secret values.
- Security response headers and prompt-size validation.
- Vercel-ready Next.js deployment.

## Local development
```bash
npm install
cp .env.example .env.local
npm run dev
```

## Environment variables
Set `GOOGLE_AI_STUDIO_API_KEY` and/or `XAI_API_KEY` on the server. Never use `NEXT_PUBLIC_` for secret credentials. Optional integrations are listed in `.env.example`.

## API
- `GET /api/health` — service and integration readiness.
- `POST /api/ai/chat` — JSON body: `{ "provider": "google" | "xai", "model": "...", "prompt": "..." }`.

## Deployment safety
The dashboard foundation is being developed on `feature/live-dashboard-foundation`. Production's `main` branch is unchanged. Configure provider credentials in Vercel Preview first, verify the health endpoint and run a live generation before merging or promoting to production.

## Planned integration phases
Persistent Supabase auth/database with RLS, durable agent execution and approvals, usage/cost telemetry, GitHub workflows, billing and PayPal webhooks, model gateway routing, and end-to-end tests.

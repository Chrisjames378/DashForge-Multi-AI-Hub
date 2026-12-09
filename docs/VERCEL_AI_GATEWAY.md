# Vercel AI Gateway integration

DashForge can route language prompts through Vercel AI Gateway using its OpenAI-compatible Chat Completions endpoint.

## Authentication
- On Vercel deployments, the server route first checks `VERCEL_OIDC_TOKEN`.
- For local development or non-Vercel hosting, set `AI_GATEWAY_API_KEY`.
- Never expose either credential with a `NEXT_PUBLIC_` variable.
- Optional default model: `AI_GATEWAY_MODEL`. Prefer selecting a model from the live catalog in the AI Studio tab.

## Runtime behavior
- Model discovery uses `GET https://ai-gateway.vercel.sh/v1/models`.
- Generation uses `POST https://ai-gateway.vercel.sh/v1/chat/completions`.
- The dashboard uses exact `provider/model` IDs returned by the live catalog.
- Requests have bounded timeouts and credentials remain server-side.
- The integration readiness panel reports whether a credential is present, not whether a paid request has succeeded.

## Billing and safety
AI Gateway requests may incur usage charges. Configure team/project/key budgets and inspect AI Gateway Logs before enabling broad user access. The app still needs authenticated sessions, durable user/workspace quotas, and production abuse protection before public AI generation is enabled.

Official documentation: https://vercel.com/docs/ai-gateway

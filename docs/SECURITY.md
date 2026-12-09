# Security and release controls

## Secret handling
- Keep Gemini, xAI, Supabase service-role and PayPal secrets server-side.
- Never use a `NEXT_PUBLIC_` prefix for secrets.
- Never commit `.env.local` or credential values.
- The health endpoint reports boolean configuration state only; it never returns secret values.

## AI request boundaries
- AI prompt input is capped at 12,000 characters.
- Request body and model identifier are validated.
- Provider requests have bounded timeouts.
- Provider credentials are sent in authorization headers, not query strings.

## Remaining production requirements
Before enabling public sign-up or exposing paid AI generation:
- Complete Supabase Auth and authenticated server-side session validation.
- Add durable per-user/workspace rate limits and quotas.
- Add abuse monitoring and prompt/output retention controls.
- Configure Vercel Firewall / bot protection and production environment secrets.
- Verify RLS with two real test users and run automated security checks.
- Keep PayPal webhooks signature-verified and idempotent.

Do not promote the preview branch to production until these checks pass.

## Temporary preview access guard
The AI generation and model-discovery routes require a signed, HTTP-only workspace access cookie. Configure these Vercel Preview variables before testing provider calls:
- `DASHFORGE_ACCESS_PASSWORD`: unique password, at least 12 characters.
- `DASHFORGE_ACCESS_SECRET`: cryptographically random secret, at least 32 characters (generate locally, e.g. `openssl rand -base64 48`).

The session cookie is HTTP-only, Secure in production, SameSite=Strict and expires after 12 hours. Do not reuse a personal account password. This is a temporary single-workspace access gate, **not** a replacement for Supabase Auth, per-user identity, multi-tenant authorization or durable rate limiting. Do not enable public production traffic based on this guard alone.

## Browser security headers
Production responses add a restrictive Content Security Policy, HSTS, frame denial, MIME sniffing protection, referrer policy, and a minimal Permissions Policy. The CSP permits the app's local API connections and the Google Fonts stylesheet/fonts used by the UI. Recheck it when adding any new external browser-side service or asset host.

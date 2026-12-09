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

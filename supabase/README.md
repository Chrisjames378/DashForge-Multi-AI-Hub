# Database setup and safety

DashForge's core schema is in `migrations/20261209000100_dashforge_core.sql`.

## Safe setup sequence
1. Create or select a **dedicated development Supabase project** for DashForge.
2. Confirm the project ref and backup/branch strategy before applying schema.
3. Apply the migration to development only.
4. Run the Supabase security and performance advisors.
5. Test two separate users and verify they cannot read one another's workspace, agents, runs, audit events or provider metadata.
6. Only after review, prepare a separate production migration and approval.

This repository migration has **not** been applied to any Supabase project. It does not create a Supabase project or change an existing database.

## Data model
- `workspaces`: tenant boundary and owner.
- `workspace_members`: workspace membership.
- `agents`: agent definitions and configuration (no provider secrets).
- `ai_runs`: model execution metadata; prompts and completions are intentionally not stored by default.
- `audit_events`: workspace-scoped event history.
- `provider_connections`: non-secret provider connection status metadata only.

Every table enables Row Level Security. Provider API keys must remain in server-side secret storage, never in these tables or browser environment variables.

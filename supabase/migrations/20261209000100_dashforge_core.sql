-- DashForge core workspace schema.
-- Apply to a dedicated Supabase development project first; do not run against production without review.
create extension if not exists pgcrypto;

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','admin','member','viewer')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create table if not exists public.agents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '',
  status text not null default 'draft' check (status in ('draft','active','paused','archived')),
  configuration jsonb not null default '{}'::jsonb,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ai_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  agent_id uuid references public.agents(id) on delete set null,
  user_id uuid not null references auth.users(id),
  provider text not null check (provider in ('google','xai','gateway')),
  model text not null,
  status text not null default 'queued' check (status in ('queued','running','succeeded','failed','cancelled')),
  prompt_chars integer not null default 0 check (prompt_chars >= 0),
  output_chars integer not null default 0 check (output_chars >= 0),
  input_tokens integer,
  output_tokens integer,
  duration_ms integer,
  error_code text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  event_type text not null check (char_length(event_type) between 1 and 100),
  resource_type text,
  resource_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Store connection metadata only. Provider secrets belong in server-side environment/secret storage.
create table if not exists public.provider_connections (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  provider text not null check (provider in ('google','xai','vercel_gateway','paypal','github')),
  display_name text not null,
  status text not null default 'not_configured' check (status in ('not_configured','connected','error','disabled')),
  last_checked_at timestamptz,
  last_error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, provider)
);

create index if not exists idx_workspace_members_user on public.workspace_members(user_id);
create index if not exists idx_agents_workspace_updated on public.agents(workspace_id, updated_at desc);
create index if not exists idx_ai_runs_workspace_created on public.ai_runs(workspace_id, created_at desc);
create index if not exists idx_audit_events_workspace_created on public.audit_events(workspace_id, created_at desc);
create index if not exists idx_provider_connections_workspace on public.provider_connections(workspace_id);

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.agents enable row level security;
alter table public.ai_runs enable row level security;
alter table public.audit_events enable row level security;
alter table public.provider_connections enable row level security;

drop policy if exists "workspace members can view workspaces" on public.workspaces;
create policy "workspace members can view workspaces" on public.workspaces
for select to authenticated
using (owner_id = (select auth.uid()) or exists (
  select 1 from public.workspace_members m
  where m.workspace_id = workspaces.id and m.user_id = (select auth.uid())
));

drop policy if exists "users create owned workspaces" on public.workspaces;
create policy "users create owned workspaces" on public.workspaces
for insert to authenticated with check (owner_id = (select auth.uid()));

drop policy if exists "owners update workspaces" on public.workspaces;
create policy "owners update workspaces" on public.workspaces
for update to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

drop policy if exists "members view own membership" on public.workspace_members;
create policy "members view own membership" on public.workspace_members
for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "workspace owners add members" on public.workspace_members;
create policy "workspace owners add members" on public.workspace_members
for insert to authenticated with check (exists (
  select 1 from public.workspaces w
  where w.id = workspace_id and w.owner_id = (select auth.uid())
));

drop policy if exists "workspace owners remove members" on public.workspace_members;
create policy "workspace owners remove members" on public.workspace_members
for delete to authenticated using (exists (
  select 1 from public.workspaces w
  where w.id = workspace_id and w.owner_id = (select auth.uid())
));

drop policy if exists "members read agents" on public.agents;
create policy "members read agents" on public.agents
for select to authenticated using (exists (
  select 1 from public.workspace_members m
  where m.workspace_id = agents.workspace_id and m.user_id = (select auth.uid())
) or exists (
  select 1 from public.workspaces w
  where w.id = agents.workspace_id and w.owner_id = (select auth.uid())
));

drop policy if exists "workspace owners manage agents" on public.agents;
create policy "workspace owners manage agents" on public.agents
for all to authenticated
using (exists (
  select 1 from public.workspaces w
  where w.id = agents.workspace_id and w.owner_id = (select auth.uid())
))
with check (exists (
  select 1 from public.workspaces w
  where w.id = agents.workspace_id and w.owner_id = (select auth.uid())
) and created_by = (select auth.uid()));

drop policy if exists "members read ai runs" on public.ai_runs;
create policy "members read ai runs" on public.ai_runs
for select to authenticated using (user_id = (select auth.uid()) or exists (
  select 1 from public.workspace_members m
  where m.workspace_id = ai_runs.workspace_id and m.user_id = (select auth.uid())
) or exists (
  select 1 from public.workspaces w
  where w.id = ai_runs.workspace_id and w.owner_id = (select auth.uid())
));

drop policy if exists "users create own ai runs" on public.ai_runs;
create policy "users create own ai runs" on public.ai_runs
for insert to authenticated with check (
  user_id = (select auth.uid()) and (
    exists (select 1 from public.workspace_members m where m.workspace_id = ai_runs.workspace_id and m.user_id = (select auth.uid()))
    or exists (select 1 from public.workspaces w where w.id = ai_runs.workspace_id and w.owner_id = (select auth.uid()))
  )
);

drop policy if exists "members read audit events" on public.audit_events;
create policy "members read audit events" on public.audit_events
for select to authenticated using (exists (
  select 1 from public.workspace_members m
  where m.workspace_id = audit_events.workspace_id and m.user_id = (select auth.uid())
) or exists (
  select 1 from public.workspaces w
  where w.id = audit_events.workspace_id and w.owner_id = (select auth.uid())
));

drop policy if exists "users append own audit events" on public.audit_events;
create policy "users append own audit events" on public.audit_events
for insert to authenticated with check (
  actor_id = (select auth.uid()) and (
    exists (select 1 from public.workspace_members m where m.workspace_id = audit_events.workspace_id and m.user_id = (select auth.uid()))
    or exists (select 1 from public.workspaces w where w.id = audit_events.workspace_id and w.owner_id = (select auth.uid()))
  )
);

drop policy if exists "workspace owners manage provider metadata" on public.provider_connections;
create policy "workspace owners manage provider metadata" on public.provider_connections
for all to authenticated
using (exists (
  select 1 from public.workspaces w
  where w.id = provider_connections.workspace_id and w.owner_id = (select auth.uid())
))
with check (exists (
  select 1 from public.workspaces w
  where w.id = provider_connections.workspace_id and w.owner_id = (select auth.uid())
));

grant select, insert, update on public.workspaces to authenticated;
grant select, insert, delete on public.workspace_members to authenticated;
grant select, insert, update, delete on public.agents to authenticated;
grant select, insert on public.ai_runs to authenticated;
grant select, insert on public.audit_events to authenticated;
grant select, insert, update, delete on public.provider_connections to authenticated;

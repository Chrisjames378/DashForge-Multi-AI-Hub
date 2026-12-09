"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type Health = { status: string; service: string; version: string; timestamp: string; accessControl?: boolean; integrations: Record<string, boolean> };
type Tab = "overview" | "studio" | "agents" | "integrations" | "activity";
const nav: { id: Tab; label: string; icon: string }[] = [
  { id: "overview", label: "Overview", icon: "◫" }, { id: "studio", label: "AI Studio", icon: "✳" },
  { id: "agents", label: "Agent lab", icon: "⌘" }, { id: "integrations", label: "Integrations", icon: "⌁" },
  { id: "activity", label: "Activity", icon: "◷" }
];

export default function Home() {
  const [tab, setTab] = useState<Tab>("overview");
  const [health, setHealth] = useState<Health | null>(null);
  const [provider, setProvider] = useState<"google" | "xai" | "gateway">("google");
  const [model, setModel] = useState("gemini-2.5-flash");
  const [models, setModels] = useState<{id:string;name:string}[]>([]);
  const [modelLoading, setModelLoading] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [access, setAccess] = useState<{configured:boolean;authenticated:boolean}>({configured:false,authenticated:false});
  const [accessPassword, setAccessPassword] = useState("");
  const [accessError, setAccessError] = useState("");
  const [accessBusy, setAccessBusy] = useState(false);
  const [events, setEvents] = useState<string[]>(["DashForge workspace initialized", "Provider control plane loaded", "Security headers enabled"]);
  const [agentName, setAgentName] = useState("Research analyst");
  const [agents, setAgents] = useState(["Research analyst", "Data quality monitor", "Growth strategist"]);
  const [browserDataLoaded, setBrowserDataLoaded] = useState(false);
  const backupInput = useRef<HTMLInputElement>(null);

  async function refreshHealth() {
    try { const r = await fetch("/api/health", { cache: "no-store" }); setHealth(await r.json()); }
    catch { setHealth(null); }
  }
  useEffect(() => {
    fetch("/api/access", { cache: "no-store" })
      .then(response => response.json())
      .then(data => setAccess({ configured: !!data.configured, authenticated: !!data.authenticated }))
      .catch(() => setAccess({ configured: false, authenticated: false }));
    refreshHealth();
    const id = setInterval(refreshHealth, 30000);
    try {
      const savedAgents = localStorage.getItem("dashforge.agents.v1");
      const savedEvents = localStorage.getItem("dashforge.events.v1");
      if (savedAgents) {
        const parsed = JSON.parse(savedAgents);
        if (Array.isArray(parsed) && parsed.every((item) => typeof item === "string")) setAgents(parsed.slice(0, 50));
      }
      if (savedEvents) {
        const parsed = JSON.parse(savedEvents);
        if (Array.isArray(parsed) && parsed.every((item) => typeof item === "string")) setEvents(parsed.slice(0, 50));
      }
    } catch { /* Browser storage may be disabled or contain invalid data. */ }
    setBrowserDataLoaded(true);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!browserDataLoaded) return;
    try {
      localStorage.setItem("dashforge.agents.v1", JSON.stringify(agents.slice(0, 50)));
      localStorage.setItem("dashforge.events.v1", JSON.stringify(events.slice(0, 50)));
    } catch { /* Storage is best-effort; database sync is a later integration. */ }
  }, [agents, events, browserDataLoaded]);
  useEffect(() => {
    let active = true;
    if (!access.authenticated) { setModels([]); setModelLoading(false); return () => { active = false; }; }
    const fallback = provider === "google" ? "gemini-2.5-flash" : provider === "xai" ? "grok-3-mini" : "";
    setModel(fallback);
    setModelLoading(true);
    fetch(`/api/ai/models?provider=${provider}`, { cache: "no-store" })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Model discovery unavailable");
        if (active) {
          const available = Array.isArray(data.models) ? data.models : [];
          setModels(available);
          if (available.some((item:{id:string}) => item.id === fallback)) setModel(fallback);
          else if (available[0]?.id) setModel(available[0].id);
        }
      })
      .catch(() => { if (active) setModels([]); })
      .finally(() => { if (active) setModelLoading(false); });
    return () => { active = false; };
  }, [provider, access.authenticated]);

  const configuredCount = useMemo(() => Object.values(health?.integrations || {}).filter(Boolean).length, [health]);
  async function unlockWorkspace(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAccessBusy(true); setAccessError("");
    try {
      const response = await fetch("/api/access", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: accessPassword }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not unlock workspace.");
      setAccess({ configured: true, authenticated: true });
      setAccessPassword("");
    } catch (e) { setAccessError(e instanceof Error ? e.message : "Access verification failed."); }
    finally { setAccessBusy(false); }
  }
  async function lockWorkspace() {
    await fetch("/api/access", { method: "DELETE" });
    setAccess(old => ({ ...old, authenticated: false }));
  }

  async function runPrompt() {
    if (!prompt.trim()) return;
    setBusy(true); setError(""); setAnswer("");
    try {
      const response = await fetch("/api/ai/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ provider, model, prompt }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "AI request failed");
      setAnswer(data.text);
      setEvents(old => [`${provider === "google" ? "Gemini" : provider === "xai" ? "Grok" : "AI Gateway"} completed a generation · ${new Date().toLocaleTimeString()}`, ...old].slice(0, 50));
    } catch (e) { setError(e instanceof Error ? e.message : "Unexpected error"); }
    finally { setBusy(false); }
  }
  function addAgent() {
    const name = agentName.trim();
    if (name && !agents.includes(name) && agents.length < 50) {
      setAgents(old => [...old, name]);
      setEvents(old => [`Agent template created: ${name}`, ...old].slice(0, 50));
    }
  }
  function openAgent(name: string) {
    setPrompt(`You are the ${name} agent. Work carefully, state assumptions, distinguish verified facts from estimates, and provide actionable results.\n\nTask:\n`);
    setTab("studio");
    setEvents(old => [`Opened agent template: ${name}`, ...old].slice(0, 50));
  }
  function removeAgent(name: string) {
    setAgents(old => old.filter(item => item !== name));
    setEvents(old => [`Agent template removed: ${name}`, ...old].slice(0, 50));
  }
  function exportWorkspaceBackup() {
    const payload = { schemaVersion: 1, exportedAt: new Date().toISOString(), agents, events };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `dashforge-workspace-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setEvents(old => ["Workspace backup exported", ...old].slice(0, 50));
  }
  async function importWorkspaceBackup(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > 1_000_000) throw new Error("Backup must be smaller than 1 MB.");
      const data = JSON.parse(await file.text());
      if (data?.schemaVersion !== 1 || !Array.isArray(data.agents) || !Array.isArray(data.events)) {
        throw new Error("This file is not a supported DashForge workspace backup.");
      }
      const nextAgents = (data.agents as unknown[]).reduce<string[]>((valid, item) => {
        if (typeof item === "string" && item.trim().length > 0) valid.push(item.trim());
        return valid;
      }, []).slice(0, 50);
      const nextEvents = (data.events as unknown[]).reduce<string[]>((valid, item) => {
        if (typeof item === "string") valid.push(item);
        return valid;
      }, []).slice(0, 50);
      setAgents([...new Set(nextAgents)]);
      setEvents(["Workspace backup imported", ...nextEvents].slice(0, 50));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not import workspace backup.");
    } finally {
      event.target.value = "";
    }
  }

  return <main className="shell">
    {access.configured && !access.authenticated && <div className="access-overlay"><section className="access-dialog"><div className="brand-mark">D</div><div className="section-kicker">PROTECTED WORKSPACE</div><h2>Unlock DashForge</h2><p>Enter the workspace access password to use connected AI providers.</p><form onSubmit={unlockWorkspace}><input type="password" autoComplete="current-password" value={accessPassword} onChange={e=>setAccessPassword(e.target.value)} placeholder="Workspace access password" required maxLength={256}/><button className="button primary" disabled={accessBusy||!accessPassword}>{accessBusy?"Verifying…":"Unlock workspace"}</button></form>{accessError&&<p className="error-text">{accessError}</p>}</section></div>}
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">D</div><div><strong>dashforge</strong><span>AI OPERATIONS</span></div></div>
      <div className="workspace"><span className="workspace-dot"/> Personal workspace <span className="chevron">⌄</span></div>
      <p className="nav-caption">WORKSPACE</p>
      <nav>{nav.map(item => <button key={item.id} className={tab === item.id ? "nav-item active" : "nav-item"} onClick={() => setTab(item.id)}><span className="nav-icon">{item.icon}</span>{item.label}{item.id === "studio" && <span className="nav-pill">LIVE</span>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="secure-label"><span className="pulse"/> Secure workspace</div><div className="user-row"><div className="avatar">C</div><div><b>Workspace owner</b><small>Administrator</small></div><span className="more">···</span></div></div>
    </aside>
    <section className="main">
      <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <b>{nav.find(n => n.id === tab)?.label}</b></div><div className="top-actions"><span className="live-status"><i/> System {health?.status === "ok" ? "operational" : "checking"}</span>{!access.configured&&<span className="access-warning">AI locked · access guard required</span>}{access.authenticated&&<button className="button secondary lock-button" onClick={lockWorkspace}>Lock workspace</button>}<button className="icon-button" onClick={refreshHealth} aria-label="Refresh status">↻</button><div className="avatar small">C</div></div></header>
      <div className="content">
        <div className="page-heading"><div><div className="eyebrow">COMMAND CENTER / 01</div><h1>{tab === "overview" ? "Your AI workspace" : nav.find(n => n.id === tab)?.label}</h1><p>{tab === "overview" ? "One place to orchestrate models, agents and business intelligence." : "Manage your connected AI capabilities from one secure workspace."}</p></div><div className="heading-actions"><button className="button secondary" onClick={refreshHealth}>↻ Refresh</button><button className="button primary" onClick={() => setTab("studio")}>＋ New AI run</button></div></div>
        {!access.configured && <div className="access-setup-banner"><b>AI execution is locked for safety.</b> Configure `DASHFORGE_ACCESS_PASSWORD` and `DASHFORGE_ACCESS_SECRET` in Vercel Preview before testing model calls. <a href="https://github.com/Chrisjames378/DashForge-Multi-AI-Hub/blob/feature/live-dashboard-foundation/docs/SECURITY.md" target="_blank" rel="noreferrer">Setup instructions ↗</a></div>}
        {tab === "overview" && <>
          <div className="metric-grid">
            <Metric label="Configured integrations" value={String(configuredCount)} detail="of 5 integrations with credentials" icon="◈" />
            <Metric label="Active agents" value={String(agents.length)} detail="Ready for configuration" icon="⌘" />
            <Metric label="Platform status" value={health?.status === "ok" ? "Healthy" : "Pending"} detail={health ? "Health endpoint responding" : "Waiting for health check"} icon="✳" />
            <Metric label="Workspace version" value={health?.version || "1.0.0"} detail="Build foundation" icon="⌁" />
          </div>
          <div className="overview-grid"><section className="panel hero-panel"><div className="panel-top"><div><span className="section-kicker">MODEL PLAYGROUND</span><h2>Put your models to work.</h2><p>Run prompts through Gemini, Grok or Vercel AI Gateway without exposing provider credentials in the browser.</p></div><span className="sparkle">✳</span></div><div className="quick-run"><select value={provider} onChange={e => setProvider(e.target.value as "google" | "xai" | "gateway")}><option value="google">Google AI Studio · Gemini</option><option value="xai">xAI · Grok</option><option value="gateway">Vercel AI Gateway · Multi-provider</option></select><input value={prompt} onChange={e => setPrompt(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) runPrompt(); }} placeholder="Ask your AI workspace anything…" /><button className="button primary" onClick={runPrompt} disabled={busy || !prompt.trim() || (provider==="gateway" && !model)}>{busy ? "Running…" : "Run prompt ↗"}</button></div>{error && <p className="error-text">{error}</p>}{answer && <div className="answer-box"><b>Model response</b><p>{answer}</p></div>}</section>
          <section className="panel readiness"><div className="panel-title"><h3>Integration readiness</h3><span className="subtle">Live configuration</span></div><IntegrationRow name="Google AI Studio" detail="Gemini API" ready={!!health?.integrations.googleAIStudio} /><IntegrationRow name="xAI Grok" detail="Grok API" ready={!!health?.integrations.xaiGrok} /><IntegrationRow name="Vercel AI Gateway" detail="Model routing" ready={!!health?.integrations.vercelAIGateway} /><IntegrationRow name="Supabase" detail="Database & auth" ready={!!health?.integrations.supabase} /><IntegrationRow name="PayPal" detail="Billing & subscriptions" ready={!!health?.integrations.paypal} /><button className="text-link" onClick={() => setTab("integrations")}>Configure integrations ↗</button></section></div>
          <div className="lower-grid"><section className="panel"><div className="panel-title"><h3>Agent fleet</h3><button className="text-link" onClick={() => setTab("agents")}>Manage agents ↗</button></div><div className="agent-list">{agents.slice(0,3).map((a,i)=><div className="agent-row" key={a}><div className="agent-symbol">{["⌘","◉","✳"][i%3]}</div><div><b>{a}</b><small>Workspace agent · Draft</small></div><span className="draft-tag">DRAFT</span></div>)}</div></section><section className="panel"><div className="panel-title"><h3>Recent activity</h3><button className="text-link" onClick={() => setTab("activity")}>View all ↗</button></div><div className="activity-list">{events.slice(0,4).map((e,i)=><div className="activity-row" key={e}><span className="activity-dot"/><span>{e}</span><small>{i===0?"Now":`${i*2}m`}</small></div>)}</div></section></div>
        </>}
        {tab === "studio" && <section className="panel studio-panel"><div className="section-kicker">MULTI-PROVIDER GENERATION</div><h2>AI Studio</h2><p className="muted">Connect Google AI Studio, xAI Grok and Vercel AI Gateway through secure server-side API routes. Add credentials in your deployment environment. <a href="https://aistudio.google.com/apps" target="_blank" rel="noreferrer">Open Google AI Studio ↗</a></p><div className="provider-toggle"><button className={provider==="google"?"selected":""} onClick={()=>setProvider("google")}>✳ Google AI Studio</button><button className={provider==="xai"?"selected":""} onClick={()=>setProvider("xai")}>✦ xAI Grok</button><button className={provider==="gateway"?"selected":""} onClick={()=>setProvider("gateway")}>◈ Vercel AI Gateway</button></div><label className="field-label">MODEL</label><select className="model-select" value={model} onChange={e=>setModel(e.target.value)}>{(models.length ? models : (provider==="google"?["gemini-2.5-flash","gemini-2.5-pro"].map(id=>({id,name:id})):provider==="xai"?["grok-3-mini","grok-3"].map(id=>({id,name:id})):[])).map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select><small className="model-hint">{modelLoading ? "Discovering available models…" : models.length ? `${models.length} models available from provider` : provider==="gateway" ? "Connect AI Gateway to load its live model catalogue" : "Using default models until provider credentials are configured"}</small><label className="field-label">PROMPT</label><textarea className="prompt-area" value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder="Describe the task, analysis or workflow you want the model to perform…"/><button className="button primary" onClick={runPrompt} disabled={busy||!prompt.trim()||(provider==="gateway"&&!model)}>{busy?"Generating…":"Run model ↗"}</button>{error&&<p className="error-text">{error}</p>}{answer&&<div className="answer-box"><b>Response · {model}</b><p>{answer}</p></div>}</section>}
        {tab === "agents" && <><section className="panel"><div className="section-kicker">AUTOMATION WORKSPACE</div><h2>Agent lab</h2><p className="muted">Create reusable agent templates and launch their tasks through Gemini or Grok. These are prompt-driven assistants, not autonomous background agents yet; tool permissions and durable job orchestration remain gated for the next phase.</p><div className="inline-form"><input value={agentName} onChange={e=>setAgentName(e.target.value)} maxLength={80} placeholder="New agent name"/><button className="button primary" onClick={addAgent} disabled={!agentName.trim()||agents.length>=50}>＋ Create agent</button></div><div className="backup-actions"><button className="button secondary" onClick={exportWorkspaceBackup}>Export workspace backup</button><button className="button secondary" onClick={()=>backupInput.current?.click()}>Import backup</button><input ref={backupInput} type="file" accept="application/json,.json" onChange={importWorkspaceBackup} hidden /></div>{error&&<p className="error-text">{error}</p>}<p className="storage-note">Agent templates and recent activity are saved locally in this browser. They are not yet synced across devices or users.</p></section><div className="agent-cards">{agents.map((a,i)=><div className="panel agent-card" key={a}><div className="agent-symbol large">{["⌘","◉","✳"][i%3]}</div><h3>{a}</h3><p className="muted">Reusable prompt template · Stored in this browser</p><div className="card-foot"><button className="text-link" onClick={()=>openAgent(a)}>Open in AI Studio ↗</button><button className="text-link danger-link" onClick={()=>removeAgent(a)} aria-label={`Remove ${a}`}>Remove</button></div></div>)}</div></>}
        {tab === "integrations" && <section className="panel"><div className="section-kicker">CONNECTION CONTROL PLANE</div><h2>Integrations</h2><p className="muted">Credentials are read only on the server. Add secrets through Vercel project environment variables, then refresh this status.</p><div className="integration-grid"><IntegrationCard name="Google AI Studio" keyName="GOOGLE_AI_STUDIO_API_KEY" ready={!!health?.integrations.googleAIStudio} description="Gemini models, generation and multimodal workflows."/><IntegrationCard name="xAI Grok" keyName="XAI_API_KEY" ready={!!health?.integrations.xaiGrok} description="Grok model access and reasoning workflows."/><IntegrationCard name="Vercel AI Gateway" keyName="AI_GATEWAY_API_KEY or Vercel OIDC" ready={!!health?.integrations.vercelAIGateway} description="Unified model routing, observability and provider flexibility."/><IntegrationCard name="Supabase" keyName="SUPABASE_URL + SUPABASE_ANON_KEY" ready={!!health?.integrations.supabase} description="Persistent Postgres data, authentication and realtime."/><IntegrationCard name="PayPal" keyName="PAYPAL_CLIENT_ID + PAYPAL_CLIENT_SECRET" ready={!!health?.integrations.paypal} description="Future subscription checkout and billing webhooks."/></div></section>}
        {tab === "activity" && <section className="panel"><div className="section-kicker">WORKSPACE EVENT LOG</div><h2>Activity</h2><p className="muted">Recent events recorded in this browser session.</p><div className="activity-list full">{events.map((e,i)=><div className="activity-row" key={e}><span className="activity-dot"/><span>{e}</span><small>{i===0?"Just now":`${i*2} minutes ago`}</small></div>)}</div></section>}
        <footer className="footer"><span>DashForge Multi-AI Hub</span><span>Protected by server-side credentials · <a href="/api/health" target="_blank" rel="noreferrer">Health API ↗</a></span></footer>
      </div>
    </section>
  </main>;
}

function Metric({label,value,detail,icon}:{label:string;value:string;detail:string;icon:string}){return <div className="panel metric"><div className="metric-top"><span>{label}</span><b>{icon}</b></div><strong>{value}</strong><small>{detail}</small></div>}
function IntegrationRow({name,detail,ready}:{name:string;detail:string;ready:boolean}){return <div className="integration-row"><div><b>{name}</b><small>{detail}</small></div><span className={ready?"status ready":"status pending"}>{ready?"Configured":"Needs setup"}</span></div>}
function IntegrationCard({name,keyName,ready,description}:{name:string;keyName:string;ready:boolean;description:string}){return <div className="integration-card"><div className="integration-card-head"><h3>{name}</h3><span className={ready?"status ready":"status pending"}>{ready?"Configured":"Not configured"}</span></div><p>{description}</p><code>{keyName}</code><small>Set in Vercel → Project → Settings → Environment Variables.</small></div>}

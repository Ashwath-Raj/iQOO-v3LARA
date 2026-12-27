import { useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import {
  Activity, AlertTriangle, ArrowDownToLine, ArrowUpRight, Bell, Brain, Camera,
  Check, CheckCircle2, ChevronRight, CircleDot, Clock3, Code2, Command,
  Copy, Cpu, Database, FileCode2, FileText, FlaskConical, FolderOpen, HardDrive,
  Inbox, Laptop, LayoutGrid, Link2, ListChecks, Mail, Menu, Mic, MicOff,
  MoreHorizontal, Network, Pause, Phone, Play, Plus, Power, RefreshCw, RotateCcw,
  Search, Send, Settings2, ShieldCheck, Smartphone, Square, Terminal,
  Video, Volume2, VolumeX, Wifi, WifiOff, X, Zap,
} from 'lucide-react';
import { type LucideIcon } from 'lucide-react';
import logoAsset from '@assets/image_1787655904124.png';

type Status = 'idle' | 'running' | 'waiting' | 'failed' | 'done' | 'queued' | 'cancelled';
type Tab = 'home' | 'tasks' | 'activity' | 'notifications' | 'memory' | 'devices';
type Task = { id: string; title: string; kind: string; status: Status; detail: string; progress?: number; time: string };
type ActivityItem = { id: number; label: string; detail: string; time: string; tone?: 'red' | 'yellow' | 'green' | 'muted' };
type NotificationItem = { id: number; title: string; detail: string; tone: 'red' | 'yellow' | 'green' | 'muted'; read?: boolean };
type State = {
  tab: Tab;
  command: string;
  micOn: boolean;
  camera: 'off' | 'preview' | 'captured' | 'workspace' | 'denied';
  meeting: { phase: 'idle' | 'live' | 'summary'; tick: number };
  research: { phase: 'idle' | 'running' | 'findings' | 'done'; tick: number };
  dsa: { phase: 'idle' | 'listening' | 'testing' | 'failed' | 'investigating' | 'prepared' | 'approved' | 'applied' | 'verified'; tick: number };
  email: { phase: 'idle' | 'draft' | 'waiting' | 'approved' | 'sent' | 'verified' };
  offline: boolean;
  queue: string[];
  toast: string;
  tasks: Task[];
  activities: ActivityItem[];
  notifications: NotificationItem[];
  memory: string[];
};

const seedTasks: Task[] = [
  { id: 'meeting', title: 'Product sync / customer signal', kind: 'MEETING', status: 'idle', detail: 'Observe, extract decisions, and prepare a follow-up.', time: '09:30' },
  { id: 'dsa', title: 'Run DSA test suite', kind: 'CODE', status: 'idle', detail: 'Voice-triggered test run in the active repository.', time: '09:38' },
  { id: 'research', title: 'Research: on-device agent patterns', kind: 'RESEARCH', status: 'idle', detail: 'Collect a short, source-linked brief for review.', time: '09:40' },
  { id: 'email', title: 'Follow up with Maya Chen', kind: 'EMAIL', status: 'idle', detail: 'Contextual draft from the product sync summary.', time: '09:42' },
];
const seedActivity: ActivityItem[] = [
  { id: 1, label: 'Session restored', detail: 'PC and iQOO 12 are paired', time: '09:42', tone: 'green' },
  { id: 2, label: 'Memory indexed', detail: '3 recent workspaces available', time: '09:41', tone: 'muted' },
  { id: 3, label: 'Home prepared', detail: '2 actions waiting for you', time: '09:40', tone: 'yellow' },
];

const initialState: State = {
  tab: 'home', command: '', micOn: false, camera: 'off',
  meeting: { phase: 'idle', tick: 0 }, research: { phase: 'idle', tick: 0 },
  dsa: { phase: 'idle', tick: 0 }, email: { phase: 'idle' }, offline: false, queue: [], toast: '',
  tasks: seedTasks, activities: seedActivity,
  notifications: [
    { id: 1, title: 'Two actions need your attention', detail: 'A code fix and an email draft are ready to review.', tone: 'yellow' },
    { id: 2, title: 'Devices are paired', detail: 'Remote actions will appear on your iQOO 12.', tone: 'green', read: true },
  ],
  memory: ['Maya Chen owns the customer signal thread.', 'The active repository is lara-labs / perception-core.', 'User prefers concise follow-ups with links to decisions.'],
};

const timeNow = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
const addActivity = (state: State, label: string, detail: string, tone: ActivityItem['tone'] = 'muted') => ({
  ...state,
  activities: [{ id: Date.now(), label, detail, time: timeNow(), tone }, ...state.activities].slice(0, 16),
  notifications: tone === 'muted' ? state.notifications : [{ id: Date.now() + 1, title: label, detail, tone: tone ?? 'muted' }, ...state.notifications].slice(0, 8),
});
const updateTask = (tasks: Task[], id: string, patch: Partial<Task>) => tasks.map((task) => task.id === id ? { ...task, ...patch } : task);
const tourSteps = [
  { title: 'Your workspace', description: 'Your PC keeps the execution context available while your phone keeps decisions close.' },
  { title: 'Your phone', description: 'The phone shows the active context and gives you a clear place to approve consequential actions.' },
  { title: 'Ask LARA', description: 'Use the command bar or your voice to start a deterministic workflow on the connected PC.' },
];

function reducer(state: State, action: { type: string; value?: string; tab?: Tab }): State {
  switch (action.type) {
    case 'TAB': return { ...state, tab: action.tab ?? 'home' };
    case 'COMMAND': return { ...state, command: action.value ?? '' };
    case 'TOAST': return { ...state, toast: action.value ?? '' };
    case 'MIC': return { ...state, micOn: !state.micOn, toast: state.micOn ? 'Voice input paused' : 'Listening for a command' };
    case 'CAMERA_PREVIEW': return { ...state, camera: 'preview', toast: 'Camera preview active on this browser' };
    case 'CAMERA_CAPTURE': return { ...state, camera: 'captured', toast: 'Frame captured locally — nothing was uploaded' };
    case 'CAMERA_CREATE_WORKSPACE': return addActivity({ ...state, camera: 'workspace', toast: 'Study workspace created on the PC' }, 'Study workspace created', '3 graph concepts captured from the phone', 'green');
    case 'CAMERA_DENIED': return { ...state, camera: 'denied', toast: 'Camera permission was not available; continuing without it' };
    case 'MEETING_START': {
      const next = { ...state, meeting: { phase: 'live' as const, tick: 0 }, tab: 'tasks' as Tab, toast: 'Meeting mode is live' };
      return addActivity({ ...next, tasks: updateTask(state.tasks, 'meeting', { status: 'running', detail: 'Listening for decisions and action owners.' }) }, 'Meeting mode started', 'Semantic capture is active', 'red');
    }
    case 'MEETING_TICK': {
      const tick = state.meeting.tick + 1;
      if (tick >= 3) {
        const next = { ...state, meeting: { phase: 'summary' as const, tick }, tasks: updateTask(state.tasks, 'meeting', { status: 'done', detail: 'Summary ready: pricing signal, owner, and next step.' }), toast: 'Meeting summary is ready' };
        return addActivity(next, 'Meeting summary ready', '3 semantic events extracted', 'green');
      }
      return { ...state, meeting: { phase: 'live', tick }, toast: tick === 1 ? 'Decision detected: simplify trial handoff' : 'Action owner detected: Maya Chen' };
    }
    case 'MEETING_RESET': return { ...state, meeting: { phase: 'idle', tick: 0 }, email: { phase: 'idle' } };
    case 'RESEARCH_START': {
      const next = { ...state, research: { phase: 'running' as const, tick: 0 }, tab: 'tasks' as Tab, toast: 'Research started — findings will surface on phone' };
      return addActivity({ ...next, tasks: updateTask(state.tasks, 'research', { status: 'running', detail: 'Scanning a fixed set of local source notes.' }) }, 'Research started', 'Agent is comparing 4 deterministic sources', 'red');
    }
    case 'RESEARCH_TICK': {
      const tick = state.research.tick + 1;
      if (tick >= 2) {
        const next = { ...state, research: { phase: 'findings' as const, tick }, tasks: updateTask(state.tasks, 'research', { status: 'done', detail: 'Brief ready with 4 cited findings.' }), toast: 'Research findings arrived on phone' };
        return addActivity(next, 'Research findings ready', '4 source-linked findings are available', 'green');
      }
      return { ...state, research: { phase: 'running', tick }, toast: 'Research found a useful pattern' };
    }
    case 'RESEARCH_DONE': return { ...state, research: { ...state.research, phase: 'done' }, toast: 'Research saved to memory' };
    case 'RESEARCH_CANCEL': return addActivity({ ...state, research: { phase: 'idle', tick: 0 }, tasks: updateTask(state.tasks, 'research', { status: 'cancelled', detail: 'Stopped by user. Can be restarted.' }) }, 'Research cancelled', 'No external work was performed', 'yellow');
    case 'DSA_START': {
      const next = { ...state, dsa: { phase: 'listening' as const, tick: 0 }, tab: 'tasks' as Tab, toast: 'Voice command understood: run DSA tests' };
      return addActivity({ ...next, tasks: updateTask(state.tasks, 'dsa', { status: 'running', detail: 'Preparing test environment…' }) }, 'DSA test run started', 'Triggered by voice command', 'red');
    }
    case 'DSA_FAIL': return addActivity({ ...state, dsa: { phase: 'failed', tick: 0 }, tasks: updateTask(state.tasks, 'dsa', { status: 'failed', detail: '2 controlled failures in graph traversal.test.ts' }), toast: 'Tests stopped with 2 controlled failures' }, 'Tests failed', 'graph traversal.test.ts · 2 failures', 'red');
    case 'DSA_INVESTIGATE': return addActivity({ ...state, dsa: { phase: 'investigating', tick: 0 }, toast: 'Investigating the failing assertions' }, 'Investigation started', 'Failure context attached to the task', 'yellow');
    case 'DSA_PREPARE': return addActivity({ ...state, dsa: { phase: 'prepared', tick: 0 }, toast: 'Code fix prepared — phone approval required' }, 'Code fix prepared', '1 file · 8 lines changed · approval required', 'yellow');
    case 'DSA_APPROVE': return addActivity({ ...state, dsa: { phase: 'approved', tick: 0 }, toast: 'Approval received from iQOO 12' }, 'Fix approved on phone', 'Applying the reviewed patch', 'green');
    case 'DSA_APPLY': return addActivity({ ...state, dsa: { phase: 'applied', tick: 0 }, toast: 'Patch applied; verification running' }, 'Patch applied', 'Working tree is clean', 'yellow');
    case 'DSA_VERIFY': return addActivity({ ...state, dsa: { phase: 'verified', tick: 0 }, tasks: updateTask(state.tasks, 'dsa', { status: 'done', detail: 'All 42 tests passed after verification.' }) }, 'Verification passed', '42 tests · 0 failures · 812ms', 'green');
    case 'EMAIL_DRAFT': return addActivity({ ...state, email: { phase: 'draft' }, tasks: updateTask(state.tasks, 'email', { status: 'waiting', detail: 'Draft ready for phone approval.' }), toast: 'Contextual follow-up drafted' }, 'Follow-up drafted', 'To Maya Chen · includes meeting decisions', 'yellow');
    case 'EMAIL_APPROVE': return addActivity({ ...state, email: { phase: 'approved' }, toast: 'Email approved on phone' }, 'Email approved', 'Ready to send from the paired PC', 'green');
    case 'EMAIL_SEND': return addActivity({ ...state, email: { phase: 'sent' }, toast: 'Email sent — verifying delivery' }, 'Email sent', 'Message handed to the deterministic mail simulator', 'yellow');
    case 'EMAIL_VERIFY': return addActivity({ ...state, email: { phase: 'verified' }, tasks: updateTask(state.tasks, 'email', { status: 'done', detail: 'Delivered to Maya Chen at 09:44.' }) }, 'Email verified', 'Delivered and linked to the meeting memory', 'green');
    case 'TOGGLE_OFFLINE': {
      const offline = !state.offline;
      const next = { ...state, offline, toast: offline ? 'PC offline — remote actions will queue' : 'PC reconnected — queued work resumed' };
      return addActivity(next, offline ? 'PC went offline' : 'PC reconnected', offline ? 'New actions will queue on iQOO 12' : 'Queue is being resumed', offline ? 'yellow' : 'green');
    }
    case 'QUEUE_ACTION': return addActivity({ ...state, queue: [...state.queue, action.value ?? 'Remote action'], toast: 'Action queued on iQOO 12' }, 'Action queued', action.value ?? 'Remote action waiting for reconnect', 'yellow');
    case 'RESUME_QUEUE': {
      const codeApproval = state.queue.some((item) => item.includes('code fix'));
      const emailApproval = state.queue.some((item) => item.includes('follow-up email'));
      const resumed = { ...state, queue: [], dsa: codeApproval ? { ...state.dsa, phase: 'approved' as const } : state.dsa, email: emailApproval ? { phase: 'approved' as const } : state.email, toast: 'Queued actions resumed' };
      return addActivity(resumed, 'Queue resumed', codeApproval ? 'Code fix approval returned to PC' : emailApproval ? 'Email approval returned to PC' : 'All safe actions returned to PC', 'green');
    }
    case 'RESET': return { ...initialState, toast: 'Session reset to the seeded state' };
    default: return state;
  }
}

function IconButton({ icon: Icon, label, onClick, active = false }: { icon: LucideIcon; label: string; onClick: () => void; active?: boolean }) {
  return <button aria-label={label} title={label} onClick={onClick} className={`grid h-8 w-8 place-items-center rounded-md border transition ${active ? 'border-[hsl(var(--border))] bg-[hsl(var(--secondary))] text-[hsl(var(--foreground))]' : 'border-transparent text-[hsl(var(--muted-foreground))] hover:border-[hsl(var(--border))] hover:text-[hsl(var(--foreground))]'}`}><Icon size={16} strokeWidth={1.8} /></button>;
}

function StatusPill({ status }: { status: Status }) {
  const labels: Record<Status, string> = { idle: 'Ready', running: 'Running', waiting: 'Waiting', failed: 'Needs attention', done: 'Verified', queued: 'Queued', cancelled: 'Cancelled' };
  const colors: Record<Status, string> = { idle: 'text-[hsl(var(--muted-foreground))] border-[hsl(var(--border))]', running: 'text-[hsl(var(--foreground))] border-[hsl(var(--border))]', waiting: 'text-[hsl(var(--accent-foreground))] border-[hsl(var(--accent)/.55)]', failed: 'text-[hsl(var(--foreground))] border-[hsl(var(--border))]', done: 'text-[hsl(160_84%_37%)] border-[hsl(160_84%_37%/.35)]', queued: 'text-[hsl(var(--accent-foreground))] border-[hsl(var(--accent)/.55)]', cancelled: 'text-[hsl(var(--muted-foreground))] border-[hsl(var(--border))]' };
  return <span className={`rounded-full border px-2 py-1 text-[10px] ${colors[status]}`}>{labels[status]}</span>;
}

function SectionTitle({ eyebrow, title, detail, action }: { eyebrow: string; title: string; detail?: string; action?: ReactNode }) {
  return <div className="mb-6 flex items-end justify-between gap-4"><div><div className="mb-2 text-[11px] font-medium text-[hsl(var(--muted-foreground))]">{eyebrow}</div><h2 className="display text-[24px] font-semibold tracking-[-.035em] text-[hsl(var(--foreground))]">{title}</h2>{detail && <p className="mt-2 text-[13px] text-[hsl(var(--muted-foreground))]">{detail}</p>}</div>{action}</div>;
}

function Timeline({ items }: { items: ActivityItem[] }) {
  return <div className="space-y-0">{items.map((item) => <div key={item.id} className="group flex gap-3 border-b border-[hsl(var(--border))] py-3 last:border-0"><div className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${item.tone === 'yellow' ? 'bg-[hsl(var(--accent))]' : item.tone === 'green' ? 'bg-[hsl(160_84%_37%)]' : 'bg-[hsl(var(--muted-foreground))]'}`} /><div className="min-w-0 flex-1"><div className="flex justify-between gap-2"><p className="text-xs font-medium">{item.label}</p><span className="mono text-[9px] text-[hsl(var(--muted-foreground))]">{item.time}</span></div><p className="mt-1 text-[11px] leading-relaxed text-[hsl(var(--muted-foreground))]">{item.detail}</p></div></div>)}</div>;
}

function HomeView({ state, dispatch }: { state: State; dispatch: React.Dispatch<any> }) {
  const active = state.tasks.filter((t) => t.status === 'running' || t.status === 'waiting' || t.status === 'failed');
  return <div className="appear">
    <SectionTitle eyebrow="Your workspace" title="Good morning, Alex." detail="Your PC handles the depth; your phone keeps every decision close." action={<span className="hidden text-[11px] text-[hsl(var(--muted-foreground))] sm:block">Wednesday, 18 June · 09:42</span>} />
    <div className="grid gap-3 md:grid-cols-[1.35fr_.65fr]">
      <div className="relative overflow-hidden rounded-[14px] border border-[hsl(var(--border))] bg-[#fafafa] p-6">
        <div className="absolute right-5 top-5 text-[#e9e9e9]"><Command size={68} strokeWidth={1} /></div>
        <div className="mb-4 text-[11px] font-medium text-[hsl(var(--muted-foreground))]">Context is ready</div>
        <h3 className="display max-w-lg text-2xl font-medium leading-tight">Ask for the work. Keep the decision yours.</h3>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-[hsl(var(--muted-foreground))]">The active session remembers the repository, the people, and the boundaries you set.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <button onClick={() => dispatch({ type: 'MEETING_START' })} className="inline-flex items-center gap-2 rounded-[9px] bg-[#171717] px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-[#333]"><Video size={14} /> Start meeting mode</button>
          <button onClick={() => dispatch({ type: 'RESEARCH_START' })} className="inline-flex items-center gap-2 rounded-[9px] border border-[hsl(var(--border))] bg-white px-3 py-2.5 text-xs text-[hsl(var(--foreground))] transition hover:bg-[hsl(var(--secondary))]"><Search size={14} /> Start research</button>
        </div>
      </div>
      <div className="panel-line rounded-lg p-4">
        <div className="mb-3 flex items-center justify-between"><span className="text-[11px] font-medium text-[hsl(var(--muted-foreground))]">Needs your attention</span><span className="rounded-full bg-[hsl(var(--accent)/.2)] px-2 py-1 text-[10px] text-[hsl(var(--accent-foreground))]">{active.length || 2}</span></div>
        <div className="space-y-3">{(active.length ? active : state.tasks.filter((t) => t.id === 'dsa' || t.id === 'email')).map((task) => <button key={task.id} onClick={() => dispatch({ type: 'TAB', tab: 'tasks' })} className="flex w-full items-start gap-3 border-t border-[hsl(var(--border))] pt-3 text-left"><div className={`mt-0.5 ${task.status === 'failed' ? 'text-[hsl(var(--primary))]' : 'text-[hsl(var(--accent))]'}`}><CircleDot size={14} /></div><div className="min-w-0"><p className="truncate text-xs font-medium">{task.title}</p><p className="mt-1 text-[10px] text-[hsl(var(--muted-foreground))]">{task.status === 'failed' ? 'Investigate failure' : task.status === 'waiting' ? 'Approval required' : 'Ready to begin'}</p></div><ChevronRight className="ml-auto shrink-0 text-[hsl(var(--muted-foreground))]" size={14} /></button>)}</div>
      </div>
    </div>
    <div className="mt-3 grid gap-3 md:grid-cols-3">
      <Metric label="Connected devices" value="02" detail="PC + iQOO 12" icon={Network} />
      <Metric label="Session memory" value="03" detail="facts available" icon={Brain} />
      <Metric label="Last handoff" value="09:41" detail="phone is synchronized" icon={Link2} />
    </div>
    <div className="mt-7 grid gap-8 lg:grid-cols-[1fr_1fr]"><div><SectionTitle eyebrow="What's happening" title="What just happened" /><Timeline items={state.activities.slice(0, 5)} /></div><div><SectionTitle eyebrow="How it works" title="Your session contract" /><div className="space-y-2">{['Nothing sends without your approval.', 'External work is simulated and deterministic.', 'Offline actions stay queued until reconnect.'].map((item, i) => <div key={item} className="flex items-center gap-3 border-b border-[hsl(var(--border))] p-3"><span className="text-[11px] font-medium text-[hsl(var(--muted-foreground))]">0{i + 1}</span><span className="text-xs text-[hsl(var(--muted-foreground))]">{item}</span></div>)}</div></div></div>
  </div>;
}

function Metric({ label, value, detail, icon: Icon }: { label: string; value: string; detail: string; icon: LucideIcon }) {
  return <div className="panel-line flex items-center gap-3 rounded-lg p-4"><div className="grid h-9 w-9 place-items-center rounded-md bg-[hsl(var(--secondary))] text-[hsl(var(--muted-foreground))]"><Icon size={16} /></div><div><div className="mono text-[9px] tracking-[.15em] text-[hsl(var(--muted-foreground))]">{label}</div><div className="mt-1 flex items-baseline gap-2"><span className="display text-lg font-semibold">{value}</span><span className="text-[10px] text-[hsl(var(--muted-foreground))]">{detail}</span></div></div></div>;
}

function TasksView({ state, dispatch }: { state: State; dispatch: React.Dispatch<any> }) {
  const runDsa = () => { dispatch({ type: 'DSA_START' }); window.setTimeout(() => dispatch({ type: 'DSA_FAIL' }), 1600); };
  const runResearch = () => { dispatch({ type: 'RESEARCH_START' }); window.setTimeout(() => dispatch({ type: 'RESEARCH_TICK' }), 1500); window.setTimeout(() => dispatch({ type: 'RESEARCH_TICK' }), 3100); };
  const actions: Record<string, ReactNode> = {
    meeting: state.meeting.phase === 'idle' ? <ActionButton onClick={() => dispatch({ type: 'MEETING_START' })} icon={Video}>Start mode</ActionButton> : state.meeting.phase === 'summary' ? <ActionButton onClick={() => dispatch({ type: 'EMAIL_DRAFT' })} icon={Mail}>Draft follow-up</ActionButton> : <ActionButton onClick={() => dispatch({ type: 'MEETING_RESET' })} icon={Square}>End mode</ActionButton>,
    dsa: state.dsa.phase === 'idle' || state.dsa.phase === 'verified' ? <ActionButton onClick={runDsa} icon={Mic}>Run by voice</ActionButton> : state.dsa.phase === 'failed' ? <ActionButton onClick={() => dispatch({ type: 'DSA_INVESTIGATE' })} icon={Search}>Investigate</ActionButton> : state.dsa.phase === 'investigating' ? <ActionButton onClick={() => dispatch({ type: 'DSA_PREPARE' })} icon={Code2}>Prepare fix</ActionButton> : state.dsa.phase === 'prepared' ? <ActionButton onClick={() => dispatch({ type: 'QUEUE_ACTION', value: 'Approve code fix' })} icon={Phone}>Approve on phone</ActionButton> : state.dsa.phase === 'approved' ? <ActionButton onClick={() => dispatch({ type: 'DSA_APPLY' })} icon={ArrowDownToLine}>Apply fix</ActionButton> : state.dsa.phase === 'applied' ? <ActionButton onClick={() => dispatch({ type: 'DSA_VERIFY' })} icon={ShieldCheck}>Verify</ActionButton> : <span className="text-[10px] text-[hsl(var(--muted-foreground))]">Working…</span>,
    research: state.research.phase === 'idle' || state.research.phase === 'done' ? <ActionButton onClick={runResearch} icon={Search}>Run research</ActionButton> : state.research.phase === 'findings' ? <ActionButton onClick={() => dispatch({ type: 'RESEARCH_DONE' })} icon={Check}>Save brief</ActionButton> : <ActionButton onClick={() => dispatch({ type: 'RESEARCH_CANCEL' })} icon={Pause}>Cancel</ActionButton>,
    email: state.email.phase === 'idle' ? <ActionButton onClick={() => dispatch({ type: 'EMAIL_DRAFT' })} icon={Mail}>Prepare draft</ActionButton> : state.email.phase === 'waiting' ? <ActionButton onClick={() => dispatch({ type: 'QUEUE_ACTION', value: 'Approve follow-up email' })} icon={Phone}>Review on phone</ActionButton> : state.email.phase === 'approved' ? <ActionButton onClick={() => dispatch({ type: 'EMAIL_SEND' })} icon={Send}>Send email</ActionButton> : state.email.phase === 'sent' ? <ActionButton onClick={() => dispatch({ type: 'EMAIL_VERIFY' })} icon={CheckCircle2}>Verify delivery</ActionButton> : state.email.phase === 'verified' ? <span className="text-[10px] text-[hsl(145_48%_57%)]">Delivered</span> : <span className="text-[10px] text-[hsl(var(--muted-foreground))]">Drafting…</span>,
  };
  return <div className="appear"><SectionTitle eyebrow="Your work" title="Tasks in this session" detail="Every workflow is local, repeatable, and visible on both devices." action={<button onClick={() => dispatch({ type: 'TOAST', value: 'New task creation is available through voice commands' })} className="inline-flex items-center gap-2 rounded-[9px] border border-[hsl(var(--border))] bg-white px-3 py-2.5 text-xs hover:bg-[hsl(var(--secondary))]"><Plus size={14} /> Add task</button>} />
    <div className="space-y-3">{state.tasks.map((task, index) => <div key={task.id} className="panel-line rounded-[14px] p-5 transition hover:border-[hsl(var(--muted-foreground)/.45)]"><div className="flex items-start gap-4"><div className="mt-1 text-[11px] text-[hsl(var(--muted-foreground))]">0{index + 1}</div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="text-[11px] text-[hsl(var(--muted-foreground))]">{task.kind === 'MEETING' ? 'Meeting' : task.kind === 'CODE' ? 'Code' : task.kind === 'RESEARCH' ? 'Research' : 'Email'}</span><StatusPill status={task.status} /></div><h3 className="mt-3 text-[14px] font-medium">{task.title}</h3><p className="mt-1 text-[13px] text-[hsl(var(--muted-foreground))]">{task.detail}</p>{task.status === 'running' && <div className="mt-4 h-1 overflow-hidden rounded-full bg-[hsl(var(--secondary))]"><div className="scan-line h-full w-2/5 bg-[#171717]" /></div>}</div><div className="shrink-0">{actions[task.id]}</div></div></div>)}</div>
    <div className="mt-4 rounded-lg border border-dashed border-[hsl(var(--border))] p-4"><div className="flex items-start gap-3"><Terminal size={16} className="mt-0.5 text-[hsl(var(--muted-foreground))]" /><div><p className="text-xs font-medium">Task details are shared, not mirrored</p><p className="mt-1 text-[11px] text-[hsl(var(--muted-foreground))]">Try a phone action while a PC task is active. LARA will keep the handoff in the activity log.</p></div></div></div>
  </div>;
}

function ActionButton({ onClick, icon: Icon, children }: { onClick: () => void; icon: LucideIcon; children: ReactNode }) {
  return <button onClick={onClick} className="inline-flex items-center gap-1.5 rounded-[9px] border border-[hsl(var(--border))] bg-white px-3 py-2.5 text-[11px] font-medium text-[hsl(var(--foreground))] transition hover:bg-[hsl(var(--secondary))]"><Icon size={13} />{children}</button>;
}

function ActivityView({ state }: { state: State }) {
  return <div className="appear"><SectionTitle eyebrow="What's happening" title="A legible activity trail" detail="Actions, approvals, and handoffs are recorded in order." /><div className="panel-line rounded-[14px] p-5"><Timeline items={state.activities} /></div></div>;
}

function NotificationsView({ state, dispatch }: { state: State; dispatch: React.Dispatch<any> }) {
  return <div className="appear"><SectionTitle eyebrow="For you" title="Attention, not noise" detail="Consequential moments also appear on the paired phone." action={<button onClick={() => dispatch({ type: 'TOAST', value: 'Notifications marked as read' })} className="text-[11px] text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]">Mark all read</button>} /><div className="space-y-3">{state.notifications.map((notice) => <div key={notice.id} className="panel-line flex gap-3 rounded-[14px] p-5"><div className={`mt-0.5 ${notice.tone === 'yellow' ? 'text-[hsl(var(--accent-foreground))]' : notice.tone === 'green' ? 'text-[hsl(160_84%_37%)]' : 'text-[hsl(var(--muted-foreground))]'}`}><Bell size={16} /></div><div className="flex-1"><div className="flex justify-between"><h3 className="text-[13px] font-medium">{notice.title}</h3><span className="text-[10px] text-[hsl(var(--muted-foreground))]">Now</span></div><p className="mt-1 text-[12px] text-[hsl(var(--muted-foreground))]">{notice.detail}</p></div>{!notice.read && <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[hsl(var(--accent))]" />}</div>)}</div></div>;
}

function MemoryView({ state, dispatch }: { state: State; dispatch: React.Dispatch<any> }) {
  return <div className="appear"><SectionTitle eyebrow="Things LARA remembers" title="Useful context, in plain sight" detail="Explicit, inspectable context — never hidden personalization." action={<button onClick={() => dispatch({ type: 'TOAST', value: 'Memory is already up to date' })} className="inline-flex items-center gap-2 rounded-[9px] border border-[hsl(var(--border))] bg-white px-3 py-2.5 text-xs hover:bg-[hsl(var(--secondary))]"><RefreshCw size={13} /> Refresh</button>} /><div className="grid gap-3 md:grid-cols-2">{state.memory.map((fact, i) => <div className="panel-line rounded-[14px] p-5" key={fact}><div className="mb-5 flex items-center justify-between"><span className="text-[11px] text-[hsl(var(--muted-foreground))]">Remembered fact {i + 1}</span><Brain size={15} className="text-[hsl(var(--muted-foreground))]" /></div><p className="text-[14px] leading-relaxed">{fact}</p><div className="mt-4 text-[11px] text-[hsl(var(--muted-foreground))]">confirmed in this session</div></div>)}<div className="rounded-[14px] border border-dashed border-[hsl(var(--border))] p-5"><p className="text-[13px] font-medium">A clear boundary</p><p className="mt-2 text-[12px] leading-relaxed text-[hsl(var(--muted-foreground))]">LARA can use these facts to draft and route work, but cannot infer approval from them.</p></div></div></div>;
}

function DevicesView({ state, dispatch }: { state: State; dispatch: React.Dispatch<any> }) {
  return <div className="appear"><SectionTitle eyebrow="Connected devices" title="The two surfaces" detail="A device is a role in the session, not a second account." /><div className="grid gap-3 md:grid-cols-2"><DeviceCard icon={Laptop} title="Workstation · PC" detail="Execution and deep-work surface" online={!state.offline} action={<button onClick={() => dispatch({ type: 'TOGGLE_OFFLINE' })} className="inline-flex items-center gap-2 rounded-[9px] border border-[hsl(var(--border))] bg-white px-3 py-2.5 text-xs hover:bg-[hsl(var(--secondary))]">{state.offline ? <Wifi size={14} /> : <WifiOff size={14} />}{state.offline ? 'Reconnect' : 'Simulate offline'}</button>} /><DeviceCard icon={Smartphone} title="iQOO 12" detail="Perception, approvals, and remote control" online action={<span className="text-[11px] text-[hsl(160_84%_37%)]">Paired</span>} /></div><div className="mt-4 panel-line rounded-[14px] p-5"><div className="flex items-center justify-between"><div><p className="text-[13px] font-medium">Handoff queue</p><p className="mt-1 text-[12px] text-[hsl(var(--muted-foreground))]">{state.queue.length ? `${state.queue.length} action waiting for reconnect` : 'No actions waiting'}</p></div><StatusPill status={state.queue.length ? 'queued' : 'done'} /></div>{state.queue.length > 0 && !state.offline && <button onClick={() => dispatch({ type: 'RESUME_QUEUE' })} className="mt-4 inline-flex items-center gap-2 rounded-[9px] bg-[#171717] px-3 py-2.5 text-xs font-semibold text-white"><Play size={13} /> Resume queue</button>}</div></div>;
}

function DeviceCard({ icon: Icon, title, detail, online, action }: { icon: LucideIcon; title: string; detail: string; online: boolean; action: ReactNode }) {
  return <div className="panel-line rounded-[14px] p-5"><div className="flex items-start justify-between"><div className="grid h-10 w-10 place-items-center rounded-full bg-[hsl(var(--secondary))] text-[hsl(var(--foreground))]"><Icon size={19} /></div><div className="flex items-center gap-2 text-[11px]"><span className={`h-1.5 w-1.5 rounded-full ${online ? 'bg-[hsl(160_84%_37%)]' : 'bg-[hsl(var(--accent))]'}`} />{online ? 'Connected' : 'Unavailable'}</div></div><h3 className="mt-5 text-[14px] font-medium">{title}</h3><p className="mt-1 text-[13px] text-[hsl(var(--muted-foreground))]">{detail}</p><div className="mt-5">{action}</div></div>;
}

function PcSurface({ state, dispatch, onToggleVoice }: { state: State; dispatch: React.Dispatch<any>; onToggleVoice: () => void }) {
  const executeCommand = () => {
    const command = state.command.toLowerCase();
    if (command.includes('meeting')) dispatch({ type: 'MEETING_START' });
    else if (command.includes('research')) dispatch({ type: 'RESEARCH_START' });
    else if (command.includes('email') || command.includes('follow')) dispatch({ type: 'EMAIL_DRAFT' });
    else dispatch({ type: 'DSA_START' });
  };
  return <div className="pc-window flex min-h-[700px] flex-col overflow-hidden rounded-[18px] border border-[hsl(var(--border))] bg-white">
    <div className="flex h-16 shrink-0 items-center justify-between border-b border-[hsl(var(--border))] bg-[#fafafa] px-5"><div className="flex items-center gap-3"><img src={logoAsset} alt="LARA" className="h-8 w-8 rounded-[9px] object-cover" /><div><span className="display text-[15px] font-semibold tracking-tight">LARA</span><span className="ml-2 text-xs text-[hsl(var(--muted-foreground))]">your workspace</span></div></div><div className="flex items-center gap-2"><IconButton icon={Search} label="Search session" onClick={() => dispatch({ type: 'TOAST', value: 'Search is scoped to this session' })} /><IconButton icon={Bell} label="Open notifications" onClick={() => dispatch({ type: 'TAB', tab: 'notifications' })} active={state.notifications.some((n) => !n.read)} /><div className={`ml-2 flex items-center gap-2 border-l border-[hsl(var(--border))] pl-4 text-[10px] ${state.offline ? 'text-[hsl(var(--accent))]' : 'text-[hsl(160_84%_37%)]'}`}><span className="h-1.5 w-1.5 rounded-full bg-current" />{state.offline ? 'PC unavailable' : 'PC connected'}</div></div></div>
    <div className="flex min-h-0 flex-1"><aside className="hidden w-52 shrink-0 border-r border-[hsl(var(--border))] bg-[#fafafa] p-4 md:block"><div className="mb-4 px-2 text-[11px] font-medium text-[hsl(var(--muted-foreground))]">Your workspace</div><nav className="space-y-1">{([['home', LayoutGrid, 'Home'], ['tasks', ListChecks, 'Tasks'], ['activity', Activity, 'Activity'], ['notifications', Bell, 'Notifications'], ['memory', Brain, 'Memory'], ['devices', Network, 'Devices']] as [Tab, LucideIcon, string][]).map(([tab, Icon, label]) => <button key={tab} onClick={() => dispatch({ type: 'TAB', tab })} className={`flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left text-xs transition ${state.tab === tab ? 'bg-white font-medium text-[hsl(var(--foreground))] shadow-sm' : 'text-[hsl(var(--muted-foreground))] hover:bg-white hover:text-[hsl(var(--foreground))]'}`}><Icon size={16} strokeWidth={1.8} /><span>{label}</span>{tab === 'notifications' && state.notifications.some((n) => !n.read) && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[hsl(var(--accent))]" />}</button>)}</nav><div className="mt-10 border-t border-[hsl(var(--border))] pt-5"><div className="mb-3 px-2 text-[11px] font-medium text-[hsl(var(--muted-foreground))]">Connected devices</div><div className="flex items-center gap-2 px-2 text-xs text-[hsl(160_84%_37%)]"><Laptop size={14} /> PC <span className="ml-auto h-1.5 w-1.5 rounded-full bg-current" /></div><div className="mt-3 flex items-center gap-2 px-2 text-xs text-[hsl(160_84%_37%)]"><Smartphone size={14} /> iQOO 12 <span className="ml-auto h-1.5 w-1.5 rounded-full bg-current" /></div></div></aside><main className="pc-scroll min-w-0 flex-1 overflow-y-auto p-5 sm:p-7"><div className="mb-5 flex items-center gap-1 overflow-x-auto md:hidden">{([['home', LayoutGrid, 'Home'], ['tasks', ListChecks, 'Tasks'], ['activity', Activity, 'Activity'], ['notifications', Bell, 'Alerts'], ['memory', Brain, 'Memory'], ['devices', Network, 'Devices']] as [Tab, LucideIcon, string][]).map(([tab, Icon, label]) => <button key={tab} onClick={() => dispatch({ type: 'TAB', tab })} className={`flex shrink-0 items-center gap-2 rounded-[10px] px-3 py-2 text-[10px] ${state.tab === tab ? 'bg-[hsl(var(--secondary))] text-[hsl(var(--foreground))]' : 'text-[hsl(var(--muted-foreground))]'}`}><Icon size={14} />{label}</button>)}</div>{state.camera !== 'off' && <div className="mb-5 flex items-center gap-3 rounded-[12px] border border-[hsl(var(--border))] bg-[#fafafa] px-4 py-3 text-xs"><div className="grid h-8 w-8 place-items-center rounded-full bg-white"><Camera size={15} /></div><div><p className="font-medium">{state.camera === 'captured' ? 'Visual context captured' : state.camera === 'denied' ? 'Camera access unavailable' : 'Receiving visual context'}</p><p className="mt-0.5 text-[11px] text-[hsl(var(--muted-foreground))]">{state.camera === 'captured' ? 'The phone captured a frame for this session.' : 'The phone is handling perception.'}</p></div><span className={`ml-auto h-2 w-2 rounded-full ${state.camera === 'denied' ? 'bg-[hsl(var(--accent))]' : state.camera === 'captured' ? 'bg-[hsl(160_84%_37%)]' : 'pulse-dot bg-[hsl(var(--accent))]'}`} /></div>}{state.tab === 'home' && <HomeView state={state} dispatch={dispatch} />}{state.tab === 'tasks' && <TasksView state={state} dispatch={dispatch} />}{state.tab === 'activity' && <ActivityView state={state} />}{state.tab === 'notifications' && <NotificationsView state={state} dispatch={dispatch} />}{state.tab === 'memory' && <MemoryView state={state} dispatch={dispatch} />}{state.tab === 'devices' && <DevicesView state={state} dispatch={dispatch} />}</main></div>
    <div className="flex shrink-0 items-center gap-3 border-t border-[hsl(var(--border))] bg-[#fafafa] px-5 py-4"><div className={`h-2 w-2 rounded-full ${state.micOn ? 'pulse-dot bg-[hsl(var(--accent))]' : 'bg-[hsl(var(--muted-foreground))]'}`} /><input value={state.command} onChange={(e) => dispatch({ type: 'COMMAND', value: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') executeCommand(); }} placeholder="Ask LARA to do something…" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[hsl(var(--muted-foreground))]" /><IconButton icon={state.micOn ? Mic : MicOff} label="Toggle microphone" onClick={onToggleVoice} active={state.micOn} /><button onClick={executeCommand} className="rounded-[9px] bg-[#171717] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#333]">Run</button></div>
  </div>;
}

function LaptopFrame({ children }: { children: ReactNode }) {
  return <div className="laptop-device"><div className="laptop-screen-shell"><div className="laptop-camera" />{children}</div><div className="laptop-base"><div className="laptop-hinge" /><div className="laptop-deck"><div className="laptop-trackpad" /></div></div></div>;
}

function FeatureTour({ step, muted, onToggleMute, onBack, onNext, onSkip }: { step: number; muted: boolean; onToggleMute: () => void; onBack: () => void; onNext: () => void; onSkip: () => void }) {
  const current = tourSteps[step];
  return <div className="tour-panel" role="dialog" aria-label="LARA guided tour"><div className="flex items-start gap-3"><img src={logoAsset} alt="" className="h-8 w-8 rounded-[9px]" /><div className="min-w-0 flex-1"><div className="flex items-center gap-2 text-[11px] font-semibold"><span className="tour-speaking-dot" />LARA <span className="font-normal text-[hsl(var(--muted-foreground))]">Guiding you</span></div><h3 className="mt-2 text-[16px] font-semibold">{current.title}</h3><p className="mt-1 text-[12px] leading-relaxed text-[hsl(var(--muted-foreground))]">{current.description}</p></div><button onClick={onToggleMute} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--secondary))]" aria-label={muted ? 'Unmute voice guide' : 'Mute voice guide'}>{muted ? <VolumeX size={16} /> : <Volume2 size={16} />}</button></div><div className="mt-4 flex items-center justify-between"><button onClick={onSkip} className="text-[11px] text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]">Skip tour</button><div className="flex items-center gap-2"><span className="text-[10px] text-[hsl(var(--muted-foreground))]">{step + 1} of {tourSteps.length}</span><button onClick={onBack} disabled={step === 0} className="rounded-[8px] border border-[hsl(var(--border))] px-3 py-2 text-[11px] disabled:opacity-40">Back</button><button onClick={onNext} className="rounded-[8px] bg-[hsl(var(--primary))] px-3 py-2 text-[11px] font-semibold text-white">{step === tourSteps.length - 1 ? 'Finish' : 'Next'}</button></div></div></div>;
}

function AboutModal({ onDemonstrate }: { onDemonstrate: () => void }) {
  return <div className="about-backdrop"><div className="about-modal" role="dialog" aria-modal="true" aria-labelledby="about-title"><img src={logoAsset} alt="LARA" className="h-16 w-16 rounded-[18px]" /><p className="mt-5 text-[11px] font-medium text-[hsl(var(--muted-foreground))]">One agent, two devices</p><h1 id="about-title" className="mt-2 text-[28px] font-semibold tracking-[-.04em]">Meet LARA.</h1><p className="mt-3 text-[14px] leading-relaxed text-[hsl(var(--muted-foreground))]">Your PC handles the depth. Your phone keeps perception, context, and approval close.</p><button onClick={onDemonstrate} className="mt-7 w-full rounded-[10px] bg-[hsl(var(--primary))] px-4 py-3 text-[13px] font-semibold text-white">Demonstrate</button></div></div>;
}

type PhoneTab = 'home' | 'tasks' | 'voice' | 'more';

function PhoneSurface({ state, dispatch, onToggleVoice }: { state: State; dispatch: React.Dispatch<any>; onToggleVoice: () => void }) {
  const [phoneTab, setPhoneTab] = useState<PhoneTab>('home');
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const pendingApproval = state.dsa.phase === 'prepared' || state.email.phase === 'draft' || state.email.phase === 'waiting';
  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) { dispatch({ type: 'CAMERA_DENIED' }); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      setCameraStream(stream);
      dispatch({ type: 'CAMERA_PREVIEW' });
    } catch { dispatch({ type: 'CAMERA_DENIED' }); }
  };
  useEffect(() => { if (videoRef.current && cameraStream) videoRef.current.srcObject = cameraStream; }, [cameraStream, state.camera]);
  useEffect(() => () => { cameraStream?.getTracks().forEach((track) => track.stop()); }, [cameraStream]);
  const homeContext = state.offline ? <OfflineView state={state} dispatch={dispatch} /> :
    pendingApproval ? <ApprovalCard state={state} dispatch={dispatch} /> :
    state.dsa.phase === 'listening' || state.dsa.phase === 'testing' ? <DsaRunningView state={state} dispatch={dispatch} /> :
    state.dsa.phase === 'investigating' ? <InvestigationView dispatch={dispatch} /> :
    state.dsa.phase === 'failed' ? <DeveloperFailureView state={state} dispatch={dispatch} /> :
    state.dsa.phase === 'verified' ? <VerifiedView state={state} /> :
    state.email.phase === 'approved' || state.email.phase === 'sent' || state.email.phase === 'verified' ? <EmailStatusView state={state} dispatch={dispatch} /> :
    state.meeting.phase === 'live' ? <MeetingCard state={state} dispatch={dispatch} /> :
    state.meeting.phase === 'summary' ? <SummaryCard state={state} dispatch={dispatch} /> :
    state.research.phase === 'running' ? <ResearchProgressView state={state} dispatch={dispatch} /> :
    state.research.phase === 'findings' || state.research.phase === 'done' ? <FindingsCard state={state} dispatch={dispatch} /> :
    <PhoneHome state={state} dispatch={dispatch} onCamera={startCamera} />;
  const contextualView = state.camera !== 'off' ? <CameraView state={state} dispatch={dispatch} videoRef={videoRef} onStart={startCamera} /> :
    phoneTab === 'voice' ? <VoiceView state={state} dispatch={dispatch} onToggleVoice={onToggleVoice} /> :
    phoneTab === 'tasks' ? <MobileTasksView state={state} dispatch={dispatch} /> :
    phoneTab === 'more' ? <MoreView state={state} dispatch={dispatch} onCamera={startCamera} /> : homeContext;
  return <div className="phone-frame relative">
    <div className="phone-inner phone-screen flex flex-col overflow-hidden">
      <PhoneStatusBar offline={state.offline} />
      <PhoneHeader phoneTab={phoneTab} onSettings={() => dispatch({ type: 'TOAST', value: 'Phone settings opened' })} />
      <div className="phone-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-4">{state.toast && <div className="appear mb-3 rounded-[12px] border border-[hsl(var(--border))] bg-white px-3 py-2 text-[10px] text-[hsl(var(--muted-foreground))]">{state.toast}</div>}{contextualView}</div>
      <PhoneBottomNav tab={phoneTab} onChange={setPhoneTab} />
      <div className="flex h-7 shrink-0 items-center justify-center bg-[#fafafa]"><div className="gesture-bar" /></div>
    </div>
    <div className="absolute left-1/2 top-[10px] h-5 w-[74px] -translate-x-1/2 rounded-full bg-[#090909]" />
  </div>;
}

function PhoneStatusBar({ offline }: { offline: boolean }) {
  return <div className="flex h-8 shrink-0 items-center justify-between bg-[#fafafa] px-5 pt-2 text-[10px]"><span className="font-medium">09:42</span><div className="flex items-center gap-1.5 text-[hsl(var(--muted-foreground))]"><span>{offline ? '—' : '5G'}</span><Wifi size={11} /><span className={`h-1.5 w-1.5 rounded-full ${offline ? 'bg-[hsl(var(--accent))]' : 'bg-[hsl(160_84%_37%)]'}`} /><span className="h-1.5 w-4 rounded-sm border border-current" /></div></div>;
}

function PhoneHeader({ phoneTab, onSettings }: { phoneTab: PhoneTab; onSettings: () => void }) {
  const titles: Record<PhoneTab, string> = { home: 'Good morning', tasks: 'Your tasks', voice: 'Talk to LARA', more: 'More' };
  return <div className="flex shrink-0 items-center justify-between bg-[#fafafa] px-5 pb-4 pt-3"><div className="flex items-center gap-2"><img src={logoAsset} alt="LARA" className="h-6 w-6 rounded-[7px] object-cover" /><h2 className="display mt-1 text-[19px] font-semibold tracking-tight">{titles[phoneTab]}</h2></div><button onClick={onSettings} className="grid h-11 w-11 place-items-center rounded-full text-[hsl(var(--muted-foreground))] transition hover:bg-[hsl(var(--secondary))]" aria-label="Open phone settings"><Settings2 size={17} /></button></div>;
}

function PhoneBottomNav({ tab, onChange }: { tab: PhoneTab; onChange: (tab: PhoneTab) => void }) {
  const items: [PhoneTab, LucideIcon, string][] = [['home', LayoutGrid, 'Home'], ['tasks', ListChecks, 'Tasks'], ['voice', Mic, 'Voice'], ['more', MoreHorizontal, 'More']];
  return <div className="grid shrink-0 grid-cols-4 border-t border-[hsl(var(--border))] bg-white py-1">{items.map(([item, Icon, label]) => <button key={item} onClick={() => onChange(item)} className={`phone-nav-button flex flex-col items-center justify-center gap-1 text-[10px] transition ${tab === item ? 'font-medium text-[hsl(var(--foreground))]' : 'text-[hsl(var(--muted-foreground))]'}`}><Icon size={17} strokeWidth={tab === item ? 2.2 : 1.8} /><span>{label}</span></button>)}</div>;
}

function PhoneHome({ state, dispatch, onCamera }: { state: State; dispatch: React.Dispatch<any>; onCamera: () => void }) {
  const failed = state.dsa.phase === 'failed';
  const activeResearch = state.research.phase === 'running';
  const attention = failed ? '2 tests need attention' : activeResearch ? 'Research is in progress' : state.email.phase === 'verified' ? 'Email delivered' : 'Your PC is ready';
  const detail = failed ? 'The DSA suite stopped with two controlled failures.' : activeResearch ? 'LARA is comparing four local source notes.' : state.email.phase === 'verified' ? 'Maya Chen received the follow-up.' : 'LARA will bring a consequential moment here before acting.';
  return <div className="appear space-y-5"><div className="flex items-center justify-between text-[11px]"><span className="text-[hsl(var(--muted-foreground))]">Your personal AI workspace</span><span className="flex items-center gap-1.5 text-[hsl(160_84%_37%)]"><span className="h-1.5 w-1.5 rounded-full bg-current" />PC connected</span></div><div><p className="text-[12px] font-medium text-[hsl(var(--muted-foreground))]">What needs your attention</p><h3 className="mt-2 text-[24px] font-semibold leading-tight tracking-[-.04em]">{attention}</h3><p className="mt-2 text-[13px] leading-relaxed text-[hsl(var(--muted-foreground))]">{detail}</p></div><div className="grid grid-cols-2 gap-2"><button onClick={() => dispatch({ type: 'TAB', tab: 'tasks' })} className="phone-surface-button flex items-center justify-center gap-2 rounded-[12px] border border-[hsl(var(--border))] bg-white px-3 text-[12px] font-medium"><ListChecks size={15} /> Tasks</button><button onClick={onCamera} className="phone-surface-button flex items-center justify-center gap-2 rounded-[12px] border border-[hsl(var(--border))] bg-white px-3 text-[12px] font-medium"><Camera size={15} /> Scan</button></div><div className="border-t border-[hsl(var(--border))] pt-4"><div className="flex items-center justify-between"><p className="text-[11px] font-medium text-[hsl(var(--muted-foreground))]">Active now</p><span className="text-[10px] text-[hsl(var(--muted-foreground))]">{failed ? 'Needs attention' : 'Synced'}</span></div><div className="mt-3 rounded-[14px] bg-white p-4 shadow-[0_8px_24px_rgba(17,17,17,.05)]"><div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-full bg-[#f2f2f2]"><Activity size={17} /></div><div className="min-w-0 flex-1"><p className="truncate text-[13px] font-medium">{failed ? 'DSA test suite' : activeResearch ? 'Research brief' : 'Session context'}</p><p className="mt-1 text-[11px] text-[hsl(var(--muted-foreground))]">{failed ? '184 passed · 2 failed' : activeResearch ? '72% complete' : 'PC and iQOO 12 are paired'}</p></div>{failed && <button onClick={() => dispatch({ type: 'DSA_INVESTIGATE' })} className="grid h-11 w-11 place-items-center rounded-full bg-[#f2f2f2]" aria-label="Investigate failed tests"><ChevronRight size={16} /></button>}</div></div></div><div className="flex items-center gap-2 text-[11px] text-[hsl(var(--muted-foreground))]"><ShieldCheck size={14} /> LARA asks before it sends, applies, or changes anything.</div></div>;
}

function DeveloperFailureView({ state, dispatch }: { state: State; dispatch: React.Dispatch<any> }) {
  return <div className="appear flex min-h-[430px] flex-col justify-center"><div className="flex items-center gap-2 text-[11px] font-medium text-[#d92d20]"><AlertTriangle size={15} /> Needs attention</div><h3 className="mt-5 text-[25px] font-semibold leading-tight tracking-[-.04em]">2 tests need attention</h3><p className="mt-3 text-[13px] leading-relaxed text-[hsl(var(--muted-foreground))]">184 passed and 2 failed in the graph traversal suite.</p><div className="mt-7 grid grid-cols-2 gap-2 text-center"><div className="rounded-[12px] bg-[#f7f7f7] p-3"><div className="text-[22px] font-semibold">184</div><div className="mt-1 text-[10px] text-[hsl(var(--muted-foreground))]">passed</div></div><div className="rounded-[12px] bg-[#fdf0ef] p-3"><div className="text-[22px] font-semibold text-[#d92d20]">2</div><div className="mt-1 text-[10px] text-[hsl(var(--muted-foreground))]">failed</div></div></div><button onClick={() => dispatch({ type: 'DSA_INVESTIGATE' })} className="phone-surface-button mt-7 w-full rounded-[12px] bg-[#f7f7f7] text-[13px] font-medium">Investigate on PC</button></div>;
}

function VerifiedView({ state }: { state: State }) {
  return <div className="appear flex min-h-[430px] flex-col justify-center"><div className="flex items-center gap-2 text-[11px] font-medium text-[hsl(160_84%_37%)]"><CheckCircle2 size={15} /> Verified</div><h3 className="mt-5 text-[25px] font-semibold leading-tight tracking-[-.04em]">Everything passed.</h3><p className="mt-3 text-[13px] leading-relaxed text-[hsl(var(--muted-foreground))]">The reviewed change is live on your PC. 42 tests passed with no failures.</p><div className="mt-7 border-t border-[hsl(var(--border))] pt-4 text-[12px] text-[hsl(var(--muted-foreground))]">The workspace is ready for the next request.</div></div>;
}

function DsaRunningView({ state, dispatch }: { state: State; dispatch: React.Dispatch<any> }) {
  return <div className="appear flex min-h-[430px] flex-col justify-center"><div className="flex items-center gap-2 text-[11px] font-medium"><span className="pulse-dot h-2 w-2 rounded-full bg-[hsl(var(--accent))]" />Running on your PC</div><h3 className="mt-5 text-[25px] font-semibold leading-tight tracking-[-.04em]">DSA tests are running.</h3><p className="mt-3 text-[13px] leading-relaxed text-[hsl(var(--muted-foreground))]">LARA is checking the active repository and will bring the result here.</p><div className="mt-8"><div className="flex items-end justify-between"><span className="text-[36px] font-semibold tracking-[-.06em]">184 <span className="text-[20px] text-[hsl(var(--muted-foreground))]">/ 186</span></span><span className="text-[11px] text-[hsl(var(--muted-foreground))]">tests</span></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-[#eeeeee]"><div className="scan-line h-full w-4/5 bg-[#f4c542]" /></div></div><button onClick={() => dispatch({ type: 'TOAST', value: 'Full test output is open on the PC' })} className="phone-surface-button mt-7 w-full rounded-[12px] border border-[hsl(var(--border))] bg-white text-[13px] font-medium">View details on PC</button></div>;
}

function InvestigationView({ dispatch }: { dispatch: React.Dispatch<any> }) {
  return <div className="appear flex min-h-[430px] flex-col justify-center"><div className="flex items-center gap-2 text-[11px] font-medium"><Search size={15} /> Investigation</div><h3 className="mt-5 text-[25px] font-semibold leading-tight tracking-[-.04em]">Here is what needs a closer look.</h3><div className="mt-7 space-y-3"><div className="border-b border-[hsl(var(--border))] pb-3"><p className="text-[12px] font-medium">graph traversal.test.ts</p><p className="mt-1 text-[11px] text-[hsl(var(--muted-foreground))]">Null start node is not handled.</p></div><div className="border-b border-[hsl(var(--border))] pb-3"><p className="text-[12px] font-medium">2 controlled failures</p><p className="mt-1 text-[11px] text-[hsl(var(--muted-foreground))]">The suggested patch is ready to review on the PC.</p></div></div><button onClick={() => dispatch({ type: 'DSA_PREPARE' })} className="phone-surface-button mt-7 w-full rounded-[12px] border border-[hsl(var(--border))] bg-white text-[13px] font-medium">Review fix</button></div>;
}

function EmailStatusView({ state, dispatch }: { state: State; dispatch: React.Dispatch<any> }) {
  const sent = state.email.phase === 'sent' || state.email.phase === 'verified';
  const verified = state.email.phase === 'verified';
  return <div className="appear flex min-h-[430px] flex-col justify-center"><div className={`flex items-center gap-2 text-[11px] font-medium ${verified ? 'text-[hsl(160_84%_37%)]' : sent ? 'text-[hsl(var(--muted-foreground))]' : 'text-[#d92d20]'}`}>{verified ? <CheckCircle2 size={15} /> : <Mail size={15} />}{verified ? 'Sent and verified' : sent ? 'Sending now' : 'Ready on your PC'}</div><h3 className="mt-5 text-[25px] font-semibold leading-tight tracking-[-.04em]">{verified ? 'Maya received your follow-up.' : sent ? 'Sending your follow-up.' : 'Your email is approved.'}</h3><div className="mt-6 border-t border-[hsl(var(--border))] pt-4"><p className="text-[12px] font-medium">To Maya Chen</p><p className="mt-2 text-[12px] leading-relaxed text-[hsl(var(--muted-foreground))]">Product sync follow-up with the three decisions from this morning.</p></div>{!sent && <button onClick={() => dispatch({ type: 'EMAIL_SEND' })} className="phone-surface-button mt-7 w-full rounded-[12px] bg-[hsl(var(--primary))] text-[13px] font-semibold text-white">Send email</button>}{verified && <div className="mt-7 text-[12px] text-[hsl(160_84%_37%)]">Delivery verified by LARA.</div>}</div>;
}

function VoiceView({ state, dispatch, onToggleVoice }: { state: State; dispatch: React.Dispatch<any>; onToggleVoice: () => void }) {
  const listening = state.micOn;
  const resolved = state.dsa.phase !== 'idle' && state.dsa.phase !== 'verified';
  const run = () => { dispatch({ type: 'COMMAND', value: 'Run my DSA tests' }); if (state.micOn) onToggleVoice(); dispatch({ type: 'DSA_START' }); };
  return <div className="appear flex min-h-[440px] flex-col items-center justify-center text-center"><div className={`grid h-28 w-28 place-items-center rounded-full border ${listening ? 'border-[hsl(var(--accent))] bg-[hsl(var(--accent)/.12)]' : 'border-[hsl(var(--border))] bg-white'} transition`}><Mic size={30} strokeWidth={1.5} /></div><h3 className="mt-7 text-[23px] font-semibold tracking-[-.04em]">{listening ? 'LARA is listening' : resolved ? 'I understood' : 'What should we do?'}</h3><p className="mt-3 max-w-[230px] text-[13px] leading-relaxed text-[hsl(var(--muted-foreground))]">{listening ? 'Try saying “Run my DSA tests”.' : resolved ? 'Run DSA tests on your PC' : 'Use your voice to start work on the paired PC.'}</p>{listening && <div className="mt-6 flex items-end gap-1.5"><span className="h-5 w-1 rounded-full bg-[#171717]" /><span className="h-9 w-1 rounded-full bg-[#171717]" /><span className="h-6 w-1 rounded-full bg-[#171717]" /><span className="h-12 w-1 rounded-full bg-[#171717]" /><span className="h-7 w-1 rounded-full bg-[#171717]" /></div>}{resolved ? <button onClick={run} className="phone-surface-button mt-7 w-full rounded-[12px] bg-[#171717] px-4 text-[13px] font-medium text-white">Run on PC</button> : <button onClick={onToggleVoice} className="phone-surface-button mt-7 w-full rounded-[12px] bg-[#171717] px-4 text-[13px] font-medium text-white">{listening ? 'Pause listening' : 'Start listening'}</button>}<button onClick={() => dispatch({ type: 'COMMAND', value: 'Run my DSA tests' })} className="mt-3 min-h-[44px] px-4 text-[12px] text-[hsl(var(--muted-foreground))]">Use text instead</button></div>;
}

function CameraView({ state, dispatch, videoRef, onStart }: { state: State; dispatch: React.Dispatch<any>; videoRef: React.RefObject<HTMLVideoElement | null>; onStart: () => void }) {
  const captured = state.camera === 'captured';
  const workspace = state.camera === 'workspace';
  const denied = state.camera === 'denied';
  return <div className="appear -mx-4 -mt-1 flex min-h-[540px] flex-col bg-[#171717] text-white"><div className="relative flex-1 overflow-hidden"><div className="absolute inset-0 subtle-grid opacity-20" />{denied ? <div className="relative flex h-full min-h-[400px] flex-col items-center justify-center px-8 text-center"><Camera size={30} className="mb-4 text-white/70" /><h3 className="text-[21px] font-semibold">Camera unavailable</h3><p className="mt-2 text-[12px] leading-relaxed text-white/65">Allow camera access in your browser, or continue with the rest of your session.</p><button onClick={onStart} className="phone-surface-button mt-6 rounded-[12px] bg-white px-5 text-[12px] font-medium text-[#171717]">Try again</button></div> : workspace ? <div className="relative flex h-full min-h-[400px] flex-col items-center justify-center px-7 text-center"><div className="grid h-20 w-20 place-items-center rounded-[20px] border border-white/25 bg-white/10"><Check size={31} /></div><h3 className="mt-5 text-[21px] font-semibold">Study workspace ready</h3><p className="mt-2 text-[12px] leading-relaxed text-white/65">Dijkstra, Bellman-Ford, and Floyd-Warshall are ready on the PC.</p></div> : captured ? <div className="relative flex h-full min-h-[400px] flex-col items-center justify-center px-7 text-center"><div className="grid h-20 w-20 place-items-center rounded-[20px] border border-white/25 bg-white/10"><Check size={31} /></div><h3 className="mt-5 text-[21px] font-semibold">Scan result</h3><p className="mt-2 text-[12px] leading-relaxed text-white/65">3 concepts found: Dijkstra, Bellman-Ford, and Floyd-Warshall.</p></div> : <video ref={videoRef} autoPlay muted playsInline className="phone-video relative h-full min-h-[400px] w-full object-cover" />}</div><div className="flex shrink-0 items-center justify-between border-t border-white/15 px-5 py-5"><div><p className="text-[13px] font-medium">{workspace ? 'Workspace created' : captured ? 'Ready to continue' : 'Scan your surroundings'}</p><p className="mt-1 text-[11px] text-white/55">{workspace ? 'The PC is showing the full study workspace.' : captured ? 'Review the concepts before sending them to the PC.' : 'Nothing leaves this session'}</p></div>{workspace ? <button onClick={() => dispatch({ type: 'TOAST', value: 'Study workspace is open on the PC' })} className="phone-surface-button rounded-full bg-white px-4 text-[12px] font-medium text-[#171717]">View on PC</button> : captured ? <button onClick={() => dispatch({ type: 'CAMERA_CREATE_WORKSPACE' })} className="phone-surface-button rounded-full bg-white px-4 text-[12px] font-medium text-[#171717]">Create workspace</button> : <button onClick={() => dispatch({ type: 'CAMERA_CAPTURE' })} className="grid h-16 w-16 place-items-center rounded-full border-[5px] border-white/80 bg-white text-[#171717]" aria-label="Capture frame"><CircleDot size={25} /></button>}</div></div>;
}

function MobileTasksView({ state, dispatch }: { state: State; dispatch: React.Dispatch<any> }) {
  const items = state.tasks.filter((task) => task.status !== 'idle' || ['dsa', 'email'].includes(task.id));
  return <div className="appear space-y-4"><div><p className="text-[12px] text-[hsl(var(--muted-foreground))]">A short view of work on your PC.</p><h3 className="mt-2 text-[22px] font-semibold tracking-[-.04em]">{items.filter((task) => task.status === 'running' || task.status === 'waiting' || task.status === 'failed').length} need your attention</h3></div><div className="space-y-2">{items.map((task) => <button key={task.id} onClick={() => dispatch({ type: 'TAB', tab: 'tasks' })} className="phone-surface-button flex w-full items-center gap-3 rounded-[13px] bg-white p-3 text-left shadow-[0_6px_20px_rgba(17,17,17,.045)]"><div className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${task.status === 'failed' ? 'bg-[#fdf0ef]' : task.status === 'waiting' ? 'bg-[#fff8df]' : 'bg-[#f2f2f2]'}`}>{task.id === 'email' ? <Mail size={15} /> : <Code2 size={15} />}</div><div className="min-w-0 flex-1"><p className="truncate text-[12px] font-medium">{task.title}</p><p className="mt-1 truncate text-[10px] text-[hsl(var(--muted-foreground))]">{task.status === 'failed' ? '2 failures' : task.status === 'waiting' ? 'Your approval is needed' : task.status === 'done' ? 'Completed' : 'Ready to start'}</p></div><ChevronRight size={15} className="text-[hsl(var(--muted-foreground))]" /></button>)}</div><p className="pt-3 text-center text-[11px] leading-relaxed text-[hsl(var(--muted-foreground))]">Open the PC workspace for full logs, files, and detailed context.</p></div>;
}

function MoreView({ state, dispatch, onCamera }: { state: State; dispatch: React.Dispatch<any>; onCamera: () => void }) {
  return <div className="appear space-y-2"><p className="mb-5 text-[12px] leading-relaxed text-[hsl(var(--muted-foreground))]">Perception, memory, and the devices that keep this session together.</p><button onClick={onCamera} className="phone-surface-button flex w-full items-center gap-3 rounded-[13px] bg-white p-3 text-left shadow-[0_6px_20px_rgba(17,17,17,.045)]"><div className="grid h-9 w-9 place-items-center rounded-full bg-[#f2f2f2]"><Camera size={16} /></div><span className="flex-1"><span className="block text-[13px] font-medium">Scan something</span><span className="mt-1 block text-[10px] text-[hsl(var(--muted-foreground))]">Use the camera on this phone</span></span><ChevronRight size={15} /></button><button onClick={() => dispatch({ type: 'TAB', tab: 'devices' })} className="phone-surface-button flex w-full items-center gap-3 rounded-[13px] bg-white p-3 text-left shadow-[0_6px_20px_rgba(17,17,17,.045)]"><div className="grid h-9 w-9 place-items-center rounded-full bg-[#f2f2f2]"><Smartphone size={16} /></div><span className="flex-1"><span className="block text-[13px] font-medium">Connected devices</span><span className="mt-1 block text-[10px] text-[hsl(var(--muted-foreground))]">{state.offline ? 'PC unavailable' : 'PC and iQOO 12 are paired'}</span></span><ChevronRight size={15} /></button><button onClick={() => dispatch({ type: 'TAB', tab: 'memory' })} className="phone-surface-button flex w-full items-center gap-3 rounded-[13px] bg-white p-3 text-left shadow-[0_6px_20px_rgba(17,17,17,.045)]"><div className="grid h-9 w-9 place-items-center rounded-full bg-[#f2f2f2]"><Brain size={16} /></div><span className="flex-1"><span className="block text-[13px] font-medium">Things LARA remembers</span><span className="mt-1 block text-[10px] text-[hsl(var(--muted-foreground))]">{state.memory.length} facts from this session</span></span><ChevronRight size={15} /></button></div>;
}

function OfflineView({ state, dispatch }: { state: State; dispatch: React.Dispatch<any> }) {
  const queued = state.queue.length;
  return <div className="appear flex min-h-[420px] flex-col justify-center"><div className="flex items-center gap-2 text-[11px] text-[hsl(var(--muted-foreground))]"><span className="h-2 w-2 rounded-full bg-[hsl(var(--accent))]" /> PC unavailable</div><h3 className="mt-4 text-[25px] font-semibold leading-tight tracking-[-.04em]">Your work is safe.</h3><p className="mt-3 text-[13px] leading-relaxed text-[hsl(var(--muted-foreground))]">The phone can hold an action until your PC reconnects.</p><div className="mt-7 rounded-[14px] bg-white p-4 shadow-[0_7px_22px_rgba(17,17,17,.05)]"><p className="text-[13px] font-medium">{queued ? `${queued} task${queued > 1 ? 's' : ''} waiting` : 'Nothing waiting yet'}</p><p className="mt-1 text-[11px] text-[hsl(var(--muted-foreground))]">Queued actions resume automatically after reconnect.</p></div><button onClick={() => dispatch({ type: 'QUEUE_ACTION', value: 'Pause active work' })} className="phone-surface-button mt-4 w-full rounded-[12px] border border-[hsl(var(--border))] bg-white text-[12px] font-medium">Queue a task</button></div>;
}

function ApprovalCard({ state, dispatch }: { state: State; dispatch: React.Dispatch<any> }) {
  const isCode = state.dsa.phase === 'prepared';
  const isApply = state.dsa.phase === 'approved';
  const approve = () => {
    if (state.offline) { dispatch({ type: 'QUEUE_ACTION', value: isCode ? 'Approve code fix' : 'Approve follow-up email' }); return; }
    dispatch({ type: isCode ? 'DSA_APPROVE' : 'EMAIL_APPROVE' });
  };
  if (isApply) return <div className="appear flex min-h-[430px] flex-col justify-center"><div className="text-[11px] font-medium text-[hsl(var(--muted-foreground))]">Ready for your decision</div><h3 className="mt-3 text-[25px] font-semibold leading-tight tracking-[-.04em]">Apply the reviewed change?</h3><p className="mt-3 text-[13px] leading-relaxed text-[hsl(var(--muted-foreground))]">The fix passed review and is ready for the active repository.</p><button onClick={() => dispatch({ type: 'DSA_APPLY' })} className="phone-surface-button mt-7 w-full rounded-[12px] bg-[hsl(var(--primary))] text-[13px] font-semibold text-white">Apply change</button></div>;
  return <div className="appear flex min-h-[430px] flex-col justify-center"><div className="grid h-11 w-11 place-items-center rounded-full bg-[#f2f2f2]">{isCode ? <Code2 size={18} /> : <Mail size={18} />}</div><p className="mt-6 text-[11px] font-medium text-[hsl(var(--muted-foreground))]">Your approval is needed</p><h3 className="mt-2 text-[25px] font-semibold leading-tight tracking-[-.04em]">{isCode ? 'Approve this code fix?' : 'Send this follow-up?'}</h3><p className="mt-3 text-[13px] leading-relaxed text-[hsl(var(--muted-foreground))]">{isCode ? 'graph traversal.test.ts · 8 lines · protects a null start node.' : 'To Maya Chen · three decisions from Product sync · concise tone.'}</p>{isCode && <div className="mt-5 rounded-[12px] bg-[#f7f7f7] p-3 text-[11px] text-[hsl(var(--muted-foreground))]"><span className="mono">if (node == null) return [];</span></div>}<button onClick={approve} className="phone-surface-button mt-6 w-full rounded-[12px] bg-[hsl(var(--primary))] text-[13px] font-semibold text-white">{state.offline ? 'Queue approval' : isCode ? 'Approve fix' : 'Approve email'}</button><button onClick={() => dispatch({ type: 'TOAST', value: 'Approval held — nothing changed' })} className="phone-surface-button mt-2 w-full rounded-[12px] text-[12px] text-[hsl(var(--muted-foreground))]">Not yet</button></div>;
}

function MeetingCard({ state, dispatch }: { state: State; dispatch: React.Dispatch<any> }) {
  const events = ['Meeting room connected', 'Decision: simplify trial handoff', 'Owner: Maya Chen · follow up Friday'];
  return <div className="appear flex min-h-[430px] flex-col"><div className="flex items-center gap-2 text-[11px] font-medium"><span className="pulse-dot h-2 w-2 rounded-full bg-[hsl(160_84%_37%)]" />Listening now <span className="ml-auto text-[hsl(var(--muted-foreground))]">{state.meeting.tick}/3</span></div><h3 className="mt-6 text-[25px] font-semibold tracking-[-.04em]">Customer signal review</h3><p className="mt-2 text-[13px] text-[hsl(var(--muted-foreground))]">LARA is listening for decisions and owners.</p><div className="mt-7 space-y-4">{events.map((event, i) => <div key={event} className={`flex gap-3 text-[12px] ${i < state.meeting.tick ? 'text-[hsl(var(--foreground))]' : 'text-[hsl(var(--muted-foreground))]'}`}><span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border ${i < state.meeting.tick ? 'border-[hsl(160_84%_37%)] bg-[hsl(160_84%_37%/.12)]' : 'border-[hsl(var(--border))]'}`}>{i < state.meeting.tick && <Check size={10} className="text-[hsl(160_84%_37%)]" />}</span>{event}</div>)}</div><button onClick={() => dispatch({ type: 'MEETING_RESET' })} className="phone-surface-button mt-auto w-full rounded-[12px] bg-[hsl(var(--primary))] text-[13px] font-semibold text-white">End meeting</button></div>;
}

function SummaryCard({ state, dispatch }: { state: State; dispatch: React.Dispatch<any> }) {
  return <div className="appear flex min-h-[430px] flex-col"><div className="flex items-center gap-2 text-[11px] font-medium text-[hsl(160_84%_37%)]"><CheckCircle2 size={15} />Meeting summary ready</div><h3 className="mt-6 text-[25px] font-semibold tracking-[-.04em]">Product sync, distilled.</h3><div className="mt-6 space-y-4 text-[12px] leading-relaxed text-[hsl(var(--muted-foreground))]"><p>Trial handoff is the highest-friction moment.</p><p>Maya Chen owns the customer follow-up.</p><p>Next check-in: Friday at 14:00.</p></div><button onClick={() => dispatch({ type: 'EMAIL_DRAFT' })} className="phone-surface-button mt-auto flex w-full items-center justify-center gap-2 rounded-[12px] bg-[#171717] text-[13px] font-medium text-white"><Mail size={15} /> Draft follow-up</button></div>;
}

function ResearchProgressView({ state, dispatch }: { state: State; dispatch: React.Dispatch<any> }) {
  const progress = state.research.tick > 0 ? 72 : 34;
  return <div className="appear flex min-h-[430px] flex-col"><div className="flex items-center gap-2 text-[11px] font-medium"><span className="pulse-dot h-2 w-2 rounded-full bg-[hsl(var(--accent))]" />Research in progress</div><h3 className="mt-6 text-[25px] font-semibold tracking-[-.04em]">Finding useful patterns.</h3><p className="mt-2 text-[13px] leading-relaxed text-[hsl(var(--muted-foreground))]">LARA is comparing four local source notes.</p><div className="mt-8"><div className="flex items-end justify-between"><span className="text-[38px] font-semibold tracking-[-.06em]">{progress}%</span><span className="text-[11px] text-[hsl(var(--muted-foreground))]">complete</span></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-[#eeeeee]"><div className="h-full rounded-full bg-[#171717] transition-all duration-300" style={{ width: `${progress}%` }} /></div></div><button onClick={() => dispatch({ type: 'RESEARCH_CANCEL' })} className="phone-surface-button mt-auto w-full rounded-[12px] bg-[hsl(var(--primary))] text-[13px] font-semibold text-white">Stop research</button></div>;
}

function FindingsCard({ state, dispatch }: { state: State; dispatch: React.Dispatch<any> }) {
  const items = ['Keep perception local to reduce approval latency.', 'Explicit handoff works better than full automation.', 'Show the next consequential action first.'];
  return <div className="appear flex min-h-[430px] flex-col"><div className="flex items-center gap-2 text-[11px] font-medium text-[hsl(160_84%_37%)]"><CheckCircle2 size={15} />Research findings</div><h3 className="mt-6 text-[25px] font-semibold tracking-[-.04em]">Patterns worth carrying forward.</h3><div className="mt-6 space-y-4">{items.map((item) => <p key={item} className="border-b border-[hsl(var(--border))] pb-3 text-[12px] leading-relaxed text-[hsl(var(--muted-foreground))]">{item}</p>)}</div>{state.research.phase === 'findings' && <button onClick={() => dispatch({ type: 'RESEARCH_DONE' })} className="phone-surface-button mt-auto w-full rounded-[12px] bg-[#171717] text-[13px] font-medium text-white">Save to memory</button>}</div>;
}

function App() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [audioStream, setAudioStream] = useState<MediaStream | null>(null);
  const [aboutOpen, setAboutOpen] = useState(() => { try { return localStorage.getItem('lara_about_seen') !== '1'; } catch { return false; } });
  const [tourStep, setTourStep] = useState(0);
  const [tourActive, setTourActive] = useState(false);
  const [tourMuted, setTourMuted] = useState(() => { try { return localStorage.getItem('lara_tour_muted') === '1'; } catch { return false; } });
  useEffect(() => {
    if (!tourActive || tourMuted || !('speechSynthesis' in window)) return undefined;
    const timer = window.setTimeout(() => {
      const voices = window.speechSynthesis.getVoices();
      const english = voices.filter((voice) => /^en(-|_)/i.test(voice.lang));
      const female = english.find((voice) => /female|samantha|victoria|karen|susan|google us english/i.test(voice.name));
      const utterance = new SpeechSynthesisUtterance(tourSteps[tourStep].description);
      utterance.voice = female ?? english.find((voice) => /en-US|en-GB/i.test(voice.lang)) ?? english[0] ?? null;
      utterance.rate = 0.96;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    }, 180);
    return () => { window.clearTimeout(timer); window.speechSynthesis.cancel(); };
  }, [tourActive, tourMuted, tourStep]);
  const startTour = () => {
    try { localStorage.setItem('lara_about_seen', '1'); } catch { /* storage is optional */ }
    setAboutOpen(false);
    setTourActive(true);
  };
  const toggleTourMute = () => {
    const next = !tourMuted;
    setTourMuted(next);
    try { localStorage.setItem('lara_tour_muted', next ? '1' : '0'); } catch { /* storage is optional */ }
    if (next && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  };
  const advanceTour = (direction: 1 | -1) => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    if (direction === 1 && tourStep === tourSteps.length - 1) { setTourActive(false); return; }
    setTourStep((step) => Math.max(0, Math.min(tourSteps.length - 1, step + direction)));
  };
  const toggleVoice = async () => {
    if (state.micOn) {
      audioStream?.getTracks().forEach((track) => track.stop());
      setAudioStream(null);
      dispatch({ type: 'MIC' });
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      dispatch({ type: 'TOAST', value: 'Browser mic unavailable — use the text command fallback' });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setAudioStream(stream);
      dispatch({ type: 'MIC' });
    } catch {
      dispatch({ type: 'TOAST', value: 'Mic permission was denied — use the text command fallback' });
    }
  };
  useEffect(() => () => { audioStream?.getTracks().forEach((track) => track.stop()); }, [audioStream]);
  useEffect(() => { if (state.meeting.phase !== 'live') return; const timer = window.setTimeout(() => dispatch({ type: 'MEETING_TICK' }), 1800); return () => window.clearTimeout(timer); }, [state.meeting.phase, state.meeting.tick]);
  useEffect(() => { if (state.dsa.phase !== 'listening') return; const timer = window.setTimeout(() => dispatch({ type: 'DSA_FAIL' }), 1600); return () => window.clearTimeout(timer); }, [state.dsa.phase]);
  useEffect(() => { if (state.research.phase !== 'running') return; const timer = window.setTimeout(() => dispatch({ type: 'RESEARCH_TICK' }), 1800); return () => window.clearTimeout(timer); }, [state.research.phase, state.research.tick]);
  useEffect(() => { if (state.email.phase !== 'sent') return; const timer = window.setTimeout(() => dispatch({ type: 'EMAIL_VERIFY' }), 1300); return () => window.clearTimeout(timer); }, [state.email.phase]);
  useEffect(() => { if (!state.offline && state.queue.length) { const timer = window.setTimeout(() => dispatch({ type: 'RESUME_QUEUE' }), 900); return () => window.clearTimeout(timer); } return undefined; }, [state.offline, state.queue.length]);
  const activeLabels: Record<Tab, string> = { home: 'Home', tasks: 'Tasks', activity: 'Activity', notifications: 'Notifications', memory: 'Memory', devices: 'Devices' };
  return <div className="presentation min-h-[100dvh]"><div className="outer-pad mx-auto max-w-[1600px] px-6 py-6"><header className="mb-7 flex items-center justify-between"><div className="flex items-center gap-3"><img src={logoAsset} alt="LARA" className="h-10 w-10 rounded-[12px] object-cover" /><div><div className="display text-[18px] font-semibold tracking-tight">LARA</div><div className="topbar-copy text-[11px] text-[hsl(var(--muted-foreground))]">One agent, shared context</div></div></div><div className="flex items-center gap-4"><div className="hidden items-center gap-2 text-[11px] text-[hsl(var(--muted-foreground))] sm:flex"><span className={`h-1.5 w-1.5 rounded-full ${state.offline ? 'bg-[hsl(var(--accent))]' : 'bg-[hsl(160_84%_37%)]'}`} />{activeLabels[state.tab]}</div><button onClick={() => dispatch({ type: 'RESET' })} className="inline-flex items-center gap-2 rounded-[9px] border border-[hsl(var(--border))] bg-white px-3 py-2 text-[11px] text-[hsl(var(--muted-foreground))] transition hover:text-[hsl(var(--foreground))]"><RotateCcw size={13} /> Reset</button></div></header><div className="device-grid grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_auto] xl:gap-12"><LaptopFrame><PcSurface state={state} dispatch={dispatch} onToggleVoice={toggleVoice} /></LaptopFrame><PhoneSurface state={state} dispatch={dispatch} onToggleVoice={toggleVoice} /></div><footer className="mt-7 flex flex-wrap items-center justify-between gap-2 px-1"><span className="text-[10px] text-[hsl(var(--muted-foreground))]">A local prototype with deterministic workflows</span><span className="text-[10px] text-[hsl(var(--muted-foreground))]">The PC executes. Your phone keeps you in control.</span></footer></div>{aboutOpen && <AboutModal onDemonstrate={startTour} />}{tourActive && <FeatureTour step={tourStep} muted={tourMuted} onToggleMute={toggleTourMute} onBack={() => advanceTour(-1)} onNext={() => advanceTour(1)} onSkip={() => { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); setTourActive(false); }} />}</div>;
}

export default App;
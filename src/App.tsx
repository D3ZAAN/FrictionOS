import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  CircleDot,
  Activity,
  Sparkles,
  Settings,
  X,
  Download,
  Upload,
  Trash2,
  Plus,
  HelpCircle,
  BatteryLow,
  Smartphone,
  CloudLightning,
  SlidersHorizontal,
  Volume2,
  Archive,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  ArrowRight,
  ThumbsUp,
  ThumbsDown,
  Database,
  MonitorSmartphone,
} from 'lucide-react';

// ---------------------------------------------------------------------------
// Types & Schema
// ---------------------------------------------------------------------------

type TabId = 'log' | 'report' | 'patches';

type GlitchSeverity = 'mild' | 'blocked' | 'derailed' | 'low' | 'medium' | 'high' | 'critical';

type ContextTag = 'Deep Work' | 'Admin' | 'Health & Fitness' | 'Evening Routine' | 'Learning';

interface GlitchLog {
  id: string;
  title: string;
  category: string;
  severity: GlitchSeverity;
  durationMinutes: number;
  createdAt: string;
  resolved: boolean;
  trigger?: string;
  context?: string;
  note?: string;
  severityLevel?: 1 | 2 | 3;
}

interface PatchRule {
  id: string;
  title: string;
  targetCategory: string;
  strategy: string;
  active: boolean;
  winsCount: number;
  stuckCount?: number;
  reason?: string;
  archivedAt?: string;
  createdAt: string;
}

interface AppSettings {
  dailyGlitchThreshold: number;
  use24HourTime: boolean;
  compactMode: boolean;
}

interface FrictionOSState {
  version: number;
  glitches: GlitchLog[];
  patches: PatchRule[];
  settings: AppSettings;
  lastSavedAt: string | null;
}

// ---------------------------------------------------------------------------
// Domain Data
// ---------------------------------------------------------------------------

const TRIGGERS: Array<{
  id: string;
  key: string;
  label: string;
  cue: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'task_too_vague',
    key: '1',
    label: 'Task Too Vague',
    cue: 'Unclear next step',
    icon: HelpCircle,
  },
  {
    id: 'energy_crash',
    key: '2',
    label: 'Energy Crash',
    cue: 'Low energy',
    icon: BatteryLow,
  },
  {
    id: 'phone_scrolling',
    key: '3',
    label: 'Phone / Scrolling',
    cue: 'Scroll loop',
    icon: Smartphone,
  },
  {
    id: 'overwhelm_anxiety',
    key: '4',
    label: 'Overwhelm / Anxiety',
    cue: 'Feels too big',
    icon: CloudLightning,
  },
  {
    id: 'perfectionism',
    key: '5',
    label: 'Perfectionism',
    cue: 'Overthinking details',
    icon: SlidersHorizontal,
  },
  {
    id: 'environment',
    key: '6',
    label: 'Environment',
    cue: 'Noisy space',
    icon: Volume2,
  },
];

const CONTEXT_OPTIONS: ContextTag[] = [
  'Deep Work',
  'Admin',
  'Health & Fitness',
  'Evening Routine',
  'Learning',
];

const SEVERITY_OPTIONS: Array<{
  level: 1 | 2 | 3;
  value: 'mild' | 'blocked' | 'derailed';
  label: string;
}> = [
  { level: 1, value: 'mild', label: 'Mild' },
  { level: 2, value: 'blocked', label: 'Blocked' },
  { level: 3, value: 'derailed', label: 'Derailed' },
];

const NAV_ITEMS: Array<{
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'log', label: 'Log', icon: CircleDot },
  { id: 'report', label: 'Patterns', icon: Activity },
  { id: 'patches', label: 'Fixes', icon: Sparkles },
];

const RULE_LIBRARY: Record<
  string,
  {
    defaultRule: string;
    contextRule?: Partial<Record<string, string>>;
    nightRule?: string;
  }
> = {
  'Task Too Vague': {
    defaultRule: "Write a 1-sentence 'first physical step' before starting",
    contextRule: {
      'Deep Work': "Write a 1-sentence 'first physical step' before starting",
      Admin: 'Turn vague admin tasks into a 3-line checklist first',
      Learning: 'Pick one concrete exercise before opening a lesson',
    },
  },
  'Phone / Scrolling': {
    defaultRule: 'Leave your phone in another room during focus blocks',
    nightRule: 'Charge your phone outside the bedroom after 21:00',
    contextRule: {
      'Evening Routine': 'Charge your phone outside the bedroom after 21:00',
      'Deep Work': 'Switch phone to Do Not Disturb, out of reach',
    },
  },
  'Energy Crash': {
    defaultRule: 'Take a 5-minute walk and water break before continuing',
    contextRule: {
      'Health & Fitness': 'Lay out workout gear earlier in the day',
    },
  },
  'Overwhelm / Anxiety': {
    defaultRule: 'Set a 5-minute timer for just the smallest rough draft',
  },
  Perfectionism: {
    defaultRule: 'Finish a messy first pass before polishing details',
  },
  Environment: {
    defaultRule: 'Put on headphones and close spare tabs before starting',
  },
};

// ---------------------------------------------------------------------------
// Storage Helpers
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'frictionos_state_v1';

const DEFAULT_STATE: FrictionOSState = {
  version: 1,
  glitches: [],
  patches: [],
  settings: {
    dailyGlitchThreshold: 5,
    use24HourTime: true,
    compactMode: false,
  },
  lastSavedAt: null,
};

function loadState(): FrictionOSState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<FrictionOSState>;
    return {
      version: 1,
      glitches: Array.isArray(parsed.glitches) ? parsed.glitches : [],
      patches: Array.isArray(parsed.patches) ? parsed.patches : [],
      settings: {
        dailyGlitchThreshold:
          typeof parsed.settings?.dailyGlitchThreshold === 'number'
            ? parsed.settings.dailyGlitchThreshold
            : DEFAULT_STATE.settings.dailyGlitchThreshold,
        use24HourTime:
          typeof parsed.settings?.use24HourTime === 'boolean'
            ? parsed.settings.use24HourTime
            : DEFAULT_STATE.settings.use24HourTime,
        compactMode:
          typeof parsed.settings?.compactMode === 'boolean'
            ? parsed.settings.compactMode
            : DEFAULT_STATE.settings.compactMode,
      },
      lastSavedAt: typeof parsed.lastSavedAt === 'string' ? parsed.lastSavedAt : null,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

function saveState(state: FrictionOSState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or sandbox restrictions silently
  }
}

function isSameLocalDay(isoA: string, dateB: Date): boolean {
  const a = new Date(isoA);
  return (
    a.getFullYear() === dateB.getFullYear() &&
    a.getMonth() === dateB.getMonth() &&
    a.getDate() === dateB.getDate()
  );
}

function formatTime(iso: string | null, use24Hour: boolean): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: !use24Hour,
  });
}

function getSmartDefaultContext(date = new Date()): ContextTag {
  const hour = date.getHours();
  if (hour >= 8 && hour < 18) return 'Deep Work';
  return 'Evening Routine';
}

function padHour(h: number): string {
  return `${String(h % 24).padStart(2, '0')}:00`;
}

function getSeverityInfo(glitch: GlitchLog): { label: string; color: string; bg: string; border: string } {
  const sev = glitch.severityLevel
    ? glitch.severityLevel === 1
      ? 'mild'
      : glitch.severityLevel === 2
      ? 'blocked'
      : 'derailed'
    : glitch.severity;

  if (sev === 'mild' || sev === 'low') {
    return {
      label: 'Mild',
      color: '#D4C5B0',
      bg: 'rgba(212,197,176,0.10)',
      border: 'rgba(212,197,176,0.22)',
    };
  }
  if (sev === 'derailed' || sev === 'high' || sev === 'critical') {
    return {
      label: 'Derailed',
      color: '#E67E66',
      bg: 'rgba(230,126,102,0.13)',
      border: 'rgba(230,126,102,0.28)',
    };
  }
  return {
    label: 'Blocked',
    color: '#E3B363',
    bg: 'rgba(227,179,99,0.12)',
    border: 'rgba(227,179,99,0.26)',
  };
}

// ---------------------------------------------------------------------------
// Demo Dataset & Analysis Engine
// ---------------------------------------------------------------------------

function generateDemoGlitches(referenceDate = new Date()): GlitchLog[] {
  const templates: Array<{
    daysAgo: number;
    hour: number;
    minute: number;
    trigger: string;
    context: ContextTag;
    severityLevel: 1 | 2 | 3;
    note: string;
  }> = [
    { daysAgo: 0, hour: 14, minute: 20, trigger: 'Task Too Vague', context: 'Deep Work', severityLevel: 2, note: 'Opened the draft without picking the first paragraph.' },
    { daysAgo: 0, hour: 15, minute: 10, trigger: 'Phone / Scrolling', context: 'Deep Work', severityLevel: 1, note: 'Checked one message and drifted into feeds.' },
    { daysAgo: 1, hour: 14, minute: 45, trigger: 'Task Too Vague', context: 'Deep Work', severityLevel: 3, note: 'Bounced between tabs without a checklist.' },
    { daysAgo: 1, hour: 21, minute: 35, trigger: 'Phone / Scrolling', context: 'Evening Routine', severityLevel: 2, note: 'Short videos instead of winding down.' },
    { daysAgo: 2, hour: 15, minute: 5, trigger: 'Task Too Vague', context: 'Admin', severityLevel: 2, note: 'Budget sheet felt open-ended so I stalled.' },
    { daysAgo: 2, hour: 22, minute: 5, trigger: 'Phone / Scrolling', context: 'Evening Routine', severityLevel: 2, note: 'Kept scrolling past lights out.' },
    { daysAgo: 3, hour: 10, minute: 30, trigger: 'Perfectionism', context: 'Deep Work', severityLevel: 2, note: 'Rewrote the same intro four times.' },
    { daysAgo: 3, hour: 14, minute: 15, trigger: 'Energy Crash', context: 'Learning', severityLevel: 2, note: 'Post-lunch dip before reading.' },
    { daysAgo: 4, hour: 15, minute: 40, trigger: 'Task Too Vague', context: 'Deep Work', severityLevel: 2, note: 'Unclear scope on the afternoon task.' },
    { daysAgo: 4, hour: 21, minute: 50, trigger: 'Phone / Scrolling', context: 'Evening Routine', severityLevel: 1, note: 'Replied to one thread and stayed on my phone.' },
    { daysAgo: 5, hour: 11, minute: 15, trigger: 'Environment', context: 'Deep Work', severityLevel: 1, note: 'Background chatter broke focus.' },
    { daysAgo: 5, hour: 14, minute: 55, trigger: 'Overwhelm / Anxiety', context: 'Admin', severityLevel: 3, note: 'Inbox felt too big, closed the laptop.' },
    { daysAgo: 6, hour: 18, minute: 20, trigger: 'Energy Crash', context: 'Health & Fitness', severityLevel: 1, note: 'Waited too long after work to start.' },
    { daysAgo: 7, hour: 14, minute: 30, trigger: 'Task Too Vague', context: 'Deep Work', severityLevel: 2, note: 'Started slides without a rough outline.' },
    { daysAgo: 7, hour: 22, minute: 10, trigger: 'Phone / Scrolling', context: 'Evening Routine', severityLevel: 2, note: 'Video rabbit hole past bedtime.' },
    { daysAgo: 8, hour: 15, minute: 25, trigger: 'Task Too Vague', context: 'Learning', severityLevel: 2, note: 'Opened a broad chapter with no goal.' },
    { daysAgo: 9, hour: 14, minute: 10, trigger: 'Perfectionism', context: 'Deep Work', severityLevel: 1, note: 'Tweaked tiny details before finishing the core.' },
    { daysAgo: 9, hour: 21, minute: 20, trigger: 'Overwhelm / Anxiety', context: 'Evening Routine', severityLevel: 2, note: 'Thinking about tomorrow slowed down rest.' },
  ];

  return templates
    .map((item, idx) => {
      const dt = new Date(referenceDate);
      dt.setDate(dt.getDate() - item.daysAgo);
      dt.setHours(item.hour, item.minute, 0, 0);
      const severityValue: 'mild' | 'blocked' | 'derailed' =
        item.severityLevel === 1 ? 'mild' : item.severityLevel === 2 ? 'blocked' : 'derailed';
      return {
        id: `DEMO-${String(idx + 1).padStart(2, '0')}`,
        title: item.trigger,
        category: item.context,
        severity: severityValue,
        severityLevel: item.severityLevel,
        durationMinutes: item.severityLevel === 1 ? 5 : item.severityLevel === 2 ? 15 : 30,
        createdAt: dt.toISOString(),
        resolved: false,
        trigger: item.trigger,
        context: item.context,
        note: item.note,
      };
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

interface BugReportAnalysis {
  totalGlitches: number;
  last7DaysCount: number;
  todayCount: number;
  hourlyCounts: number[];
  maxHourCount: number;
  dangerStartHour: number;
  dangerWindowLabel: string;
  dangerWindowCount: number;
  topTrigger: { label: string; count: number; pct: number } | null;
  triggerBreakdown: Array<{
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count: number;
    pct: number;
  }>;
  contextBreakdown: Array<{
    label: string;
    count: number;
    pct: number;
  }>;
}

function analyzeGlitches(glitches: GlitchLog[], now = new Date()): BugReportAnalysis {
  const totalGlitches = glitches.length;
  const sevenDaysAgoMs = now.getTime() - 7 * 24 * 60 * 60 * 1000;

  let last7DaysCount = 0;
  let todayCount = 0;
  const hourlyCounts = Array<number>(24).fill(0);
  const triggerCounts = new Map<string, number>();
  const contextCounts = new Map<string, number>();

  for (const g of glitches) {
    const dt = new Date(g.createdAt);
    if (!Number.isNaN(dt.getTime())) {
      if (dt.getTime() >= sevenDaysAgoMs) last7DaysCount += 1;
      if (isSameLocalDay(g.createdAt, now)) todayCount += 1;
      hourlyCounts[dt.getHours()] += 1;
    }
    const triggerLabel = g.trigger || g.title || 'Other';
    triggerCounts.set(triggerLabel, (triggerCounts.get(triggerLabel) || 0) + 1);

    const contextLabel = g.context || g.category || 'General';
    contextCounts.set(contextLabel, (contextCounts.get(contextLabel) || 0) + 1);
  }

  let dangerStartHour = 0;
  let dangerWindowCount = -1;
  for (let h = 0; h < 24; h += 1) {
    const sum = hourlyCounts[h] + hourlyCounts[(h + 1) % 24];
    if (sum > dangerWindowCount) {
      dangerWindowCount = sum;
      dangerStartHour = h;
    }
  }
  if (dangerWindowCount < 0) dangerWindowCount = 0;

  const maxHourCount = Math.max(1, ...hourlyCounts);

  const triggerBreakdown = TRIGGERS.map((t) => {
    const count = triggerCounts.get(t.label) || 0;
    const pct = totalGlitches > 0 ? Math.round((count / totalGlitches) * 100) : 0;
    return { id: t.id, label: t.label, icon: t.icon, count, pct };
  });

  for (const [label, count] of triggerCounts.entries()) {
    if (!TRIGGERS.some((t) => t.label === label)) {
      triggerBreakdown.push({
        id: `custom_${label}`,
        label,
        icon: CircleDot,
        count,
        pct: totalGlitches > 0 ? Math.round((count / totalGlitches) * 100) : 0,
      });
    }
  }
  triggerBreakdown.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

  const contextBreakdown = Array.from(contextCounts.entries())
    .map(([label, count]) => ({
      label,
      count,
      pct: totalGlitches > 0 ? Math.round((count / totalGlitches) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

  const top = triggerBreakdown[0];

  return {
    totalGlitches,
    last7DaysCount,
    todayCount,
    hourlyCounts,
    maxHourCount,
    dangerStartHour,
    dangerWindowLabel: `${padHour(dangerStartHour)} – ${padHour(dangerStartHour + 2)}`,
    dangerWindowCount,
    topTrigger: top && top.count > 0 ? { label: top.label, count: top.count, pct: top.pct } : null,
    triggerBreakdown,
    contextBreakdown,
  };
}

interface SuggestedPatch {
  key: string;
  title: string;
  targetTrigger: string;
  reason: string;
}

function generateSuggestedPatches(
  glitches: GlitchLog[],
  existingPatches: PatchRule[]
): SuggestedPatch[] {
  const existingTitles = new Set(existingPatches.map((p) => p.title.trim().toLowerCase()));

  if (glitches.length === 0) {
    const starters: SuggestedPatch[] = [
      {
        key: 'starter_vague',
        title: "Write a 1-sentence 'first physical step' before starting",
        targetTrigger: 'Task Too Vague',
        reason: 'A gentle starting habit for unclear tasks',
      },
      {
        key: 'starter_phone',
        title: 'Charge your phone outside the bedroom after 21:00',
        targetTrigger: 'Phone / Scrolling',
        reason: 'Protects quiet evenings from scrolling loops',
      },
    ];
    return starters.filter((s) => !existingTitles.has(s.title.toLowerCase()));
  }

  const analysis = analyzeGlitches(glitches);
  const pairCounts = new Map<string, { trigger: string; context: string; count: number }>();
  const nightTriggerCounts = new Map<string, number>();

  for (const g of glitches) {
    const trigger = g.trigger || g.title || 'Other';
    const context = g.context || g.category || 'General';
    const pairKey = `${trigger}::${context}`;
    const existing = pairCounts.get(pairKey);
    if (existing) {
      existing.count += 1;
    } else {
      pairCounts.set(pairKey, { trigger, context, count: 1 });
    }
    const dt = new Date(g.createdAt);
    if (!Number.isNaN(dt.getTime()) && (dt.getHours() >= 20 || dt.getHours() < 5)) {
      nightTriggerCounts.set(trigger, (nightTriggerCounts.get(trigger) || 0) + 1);
    }
  }

  const suggestions: SuggestedPatch[] = [];
  const addedTitles = new Set<string>();
  const pushSuggestion = (item: SuggestedPatch) => {
    const lower = item.title.trim().toLowerCase();
    if (existingTitles.has(lower) || addedTitles.has(lower)) return;
    addedTitles.add(lower);
    suggestions.push(item);
  };

  const sortedPairs = Array.from(pairCounts.values()).sort((a, b) => b.count - a.count);
  for (const pair of sortedPairs) {
    if (suggestions.length >= 3) break;
    const lib = RULE_LIBRARY[pair.trigger];
    if (!lib) continue;
    const isNightPhone =
      pair.trigger === 'Phone / Scrolling' &&
      (pair.context === 'Evening Routine' || (nightTriggerCounts.get(pair.trigger) || 0) >= 2);
    const title = isNightPhone
      ? lib.nightRule || lib.defaultRule
      : lib.contextRule?.[pair.context] || lib.defaultRule;
    const count = isNightPhone ? nightTriggerCounts.get(pair.trigger) || pair.count : pair.count;
    const reason = isNightPhone
      ? `${count} evening ${pair.trigger} moments`
      : `${pair.count} ${pair.trigger} moments in ${pair.context}`;
    pushSuggestion({ key: `pair_${pair.trigger}_${pair.context}`, title, targetTrigger: pair.trigger, reason });
  }

  if (suggestions.length < 3 && analysis.topTrigger) {
    const lib = RULE_LIBRARY[analysis.topTrigger.label];
    if (lib) {
      pushSuggestion({
        key: `window_${analysis.topTrigger.label}`,
        title: lib.defaultRule,
        targetTrigger: analysis.topTrigger.label,
        reason: `Most active around ${analysis.dangerWindowLabel}`,
      });
    }
  }

  for (const row of analysis.triggerBreakdown) {
    if (suggestions.length >= 3 || row.count === 0) break;
    const lib = RULE_LIBRARY[row.label];
    if (!lib) continue;
    pushSuggestion({
      key: `trig_${row.label}`,
      title: lib.defaultRule,
      targetTrigger: row.label,
      reason: `${row.count} moments (${row.pct}% of total)`,
    });
  }

  return suggestions.slice(0, 3);
}

// ---------------------------------------------------------------------------
// Shared Surface Style Helpers
// ---------------------------------------------------------------------------

const CARD_STYLE: React.CSSProperties = {
  backgroundColor: '#13151A',
  border: '1px solid rgba(255,255,255,0.06)',
  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.04)',
};

const SUBTLE_WELL_STYLE: React.CSSProperties = {
  backgroundColor: '#0E1014',
  border: '1px solid rgba(255,255,255,0.05)',
};

// ---------------------------------------------------------------------------
// Log Screen
// ---------------------------------------------------------------------------

interface LogViewProps {
  todaysGlitches: GlitchLog[];
  activePatches: PatchRule[];
  use24HourTime: boolean;
  isModalOpen: boolean;
  onLogGlitch: (entry: {
    triggerLabel: string;
    context: ContextTag;
    severityLevel: 1 | 2 | 3;
    severityValue: 'mild' | 'blocked' | 'derailed';
    note: string;
  }) => void;
  onDeleteGlitch: (id: string) => void;
  onVotePatch: (id: string, vote: 'helped' | 'stuck') => void;
  onGoToPatches: () => void;
  onNotify: (text: string, tone: 'coral' | 'sage') => void;
}

function LogView({
  todaysGlitches,
  activePatches,
  use24HourTime,
  isModalOpen,
  onLogGlitch,
  onDeleteGlitch,
  onVotePatch,
  onGoToPatches,
  onNotify,
}: LogViewProps) {
  const [selectedTriggerId, setSelectedTriggerId] = useState<string | null>(null);
  const [selectedContext, setSelectedContext] = useState<ContextTag>(() =>
    getSmartDefaultContext()
  );
  const [severityLevel, setSeverityLevel] = useState<1 | 2 | 3>(1);
  const [note, setNote] = useState('');

  const selectedTrigger = useMemo(
    () => TRIGGERS.find((t) => t.id === selectedTriggerId) ?? null,
    [selectedTriggerId]
  );

  const selectedSeverity = useMemo(
    () => SEVERITY_OPTIONS.find((s) => s.level === severityLevel) ?? SEVERITY_OPTIONS[0],
    [severityLevel]
  );

  const handleSubmit = useCallback(() => {
    if (!selectedTrigger) {
      onNotify('Pick what got in the way first.', 'coral');
      return;
    }
    onLogGlitch({
      triggerLabel: selectedTrigger.label,
      context: selectedContext,
      severityLevel: selectedSeverity.level,
      severityValue: selectedSeverity.value,
      note: note.trim().slice(0, 140),
    });
    setSelectedTriggerId(null);
    setSelectedContext(getSmartDefaultContext());
    setSeverityLevel(1);
    setNote('');
  }, [selectedTrigger, selectedContext, selectedSeverity, note, onLogGlitch, onNotify]);

  // Silent desktop keyboard shortcuts (1-6 selects trigger, Enter logs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isModalOpen || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.key >= '1' && e.key <= '6') {
        const trigger = TRIGGERS[Number(e.key) - 1];
        if (trigger) {
          e.preventDefault();
          setSelectedTriggerId(trigger.id);
        }
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        handleSubmit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen, handleSubmit]);

  const featuredPatch = activePatches[0] ?? null;

  return (
    <div className="studio-view-enter space-y-8">
      {/* Active Daily Fix Banner */}
      {featuredPatch && (
        <section
          className="rounded-2xl px-4 py-3.5 sm:px-5"
          style={{
            backgroundColor: 'rgba(99,199,149,0.08)',
            border: '1px solid rgba(99,199,149,0.18)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.04)',
          }}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <div className="relative mt-1.5 flex h-2.5 w-2.5 shrink-0">
                <span className="studio-breathe absolute inline-flex h-full w-full rounded-full bg-[#63C795]/50" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#63C795]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-medium text-[#63C795]">
                    Active fix
                  </span>
                  {activePatches.length > 1 && (
                    <button
                      type="button"
                      onClick={onGoToPatches}
                      className="text-[11px] text-[#8A8F98] transition-colors hover:text-[#F3F1EC]"
                    >
                      +{activePatches.length - 1} more
                    </button>
                  )}
                </div>
                <p className="mt-0.5 text-sm font-medium leading-snug text-[#F3F1EC]">
                  {featuredPatch.title}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => onVotePatch(featuredPatch.id, 'helped')}
                className="studio-press inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-medium text-[#63C795] transition-colors sm:flex-none"
                style={{
                  backgroundColor: 'rgba(99,199,149,0.12)',
                  border: '1px solid rgba(99,199,149,0.24)',
                }}
              >
                <ThumbsUp className="h-3.5 w-3.5" />
                Helped
              </button>
              <button
                type="button"
                onClick={() => onVotePatch(featuredPatch.id, 'stuck')}
                className="studio-press inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-medium text-[#E67E66] transition-colors sm:flex-none"
                style={{
                  backgroundColor: 'rgba(230,126,102,0.10)',
                  border: '1px solid rgba(230,126,102,0.22)',
                }}
              >
                <ThumbsDown className="h-3.5 w-3.5" />
                Stuck
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Heading */}
      <header>
        <h1 className="text-3xl font-semibold tracking-tight text-[#F3F1EC] sm:text-4xl">
          What pulled you away?
        </h1>
      </header>

      {/* Capture Surface */}
      <section className="space-y-6 rounded-3xl p-5 sm:p-7" style={CARD_STYLE}>
        {/* Triggers */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {TRIGGERS.map((trigger) => {
            const Icon = trigger.icon;
            const active = selectedTriggerId === trigger.id;
            return (
              <button
                key={trigger.id}
                type="button"
                onClick={() => setSelectedTriggerId(trigger.id)}
                aria-pressed={active}
                className="studio-press group flex min-h-[68px] w-full items-center gap-3.5 rounded-2xl px-4 py-3 text-left transition-all duration-200"
                style={
                  active
                    ? {
                        background:
                          'linear-gradient(135deg, rgba(230,126,102,0.14) 0%, rgba(227,179,99,0.10) 100%)',
                        border: '1px solid rgba(230,126,102,0.40)',
                        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)',
                      }
                    : {
                        backgroundColor: 'rgba(255,255,255,0.02)',
                        border: '1px solid rgba(255,255,255,0.055)',
                      }
                }
              >
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors"
                  style={
                    active
                      ? {
                          backgroundColor: 'rgba(230,126,102,0.18)',
                          color: '#E67E66',
                        }
                      : {
                          backgroundColor: 'rgba(255,255,255,0.04)',
                          color: '#8A8F98',
                        }
                  }
                >
                  <Icon className="h-[18px] w-[18px]" />
                </div>
                <div className="min-w-0 flex-1">
                  <div
                    className={`truncate text-sm font-medium transition-colors ${
                      active ? 'text-[#F3F1EC]' : 'text-[#E3E1DC]'
                    }`}
                  >
                    {trigger.label}
                  </div>
                  <div
                    className={`mt-0.5 truncate text-xs transition-colors ${
                      active ? 'text-[#D4C5B0]' : 'text-[#8A8F98]'
                    }`}
                  >
                    {trigger.cue}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Context Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {CONTEXT_OPTIONS.map((ctx) => {
            const active = selectedContext === ctx;
            return (
              <button
                key={ctx}
                type="button"
                onClick={() => setSelectedContext(ctx)}
                aria-pressed={active}
                className="studio-press inline-flex min-h-[40px] items-center rounded-full px-4 text-xs font-medium transition-all duration-200 sm:text-sm"
                style={
                  active
                    ? {
                        backgroundColor: 'rgba(140,158,255,0.14)',
                        border: '1px solid rgba(140,158,255,0.34)',
                        color: '#F3F1EC',
                      }
                    : {
                        backgroundColor: 'rgba(255,255,255,0.025)',
                        border: '1px solid rgba(255,255,255,0.06)',
                        color: '#8A8F98',
                      }
                }
              >
                {ctx}
              </button>
            );
          })}
        </div>

        {/* Severity & Quick Note */}
        <div className="grid gap-3 md:grid-cols-12">
          <div className="flex rounded-2xl p-1 md:col-span-5" style={SUBTLE_WELL_STYLE}>
            {SEVERITY_OPTIONS.map((opt) => {
              const active = severityLevel === opt.level;
              const activeBg =
                opt.level === 3
                  ? 'rgba(230,126,102,0.18)'
                  : opt.level === 2
                  ? 'rgba(227,179,99,0.16)'
                  : 'rgba(212,197,176,0.14)';
              const activeColor =
                opt.level === 3 ? '#E67E66' : opt.level === 2 ? '#E3B363' : '#D4C5B0';
              return (
                <button
                  key={opt.level}
                  type="button"
                  onClick={() => setSeverityLevel(opt.level)}
                  aria-pressed={active}
                  className="studio-press min-h-[42px] flex-1 rounded-xl text-xs font-medium transition-all duration-200 sm:text-sm"
                  style={
                    active
                      ? { backgroundColor: activeBg, color: activeColor }
                      : { color: '#8A8F98' }
                  }
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="relative md:col-span-7">
            <input
              type="text"
              maxLength={140}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && selectedTrigger) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder="What happened right before? (optional)"
              className="min-h-[50px] w-full rounded-2xl px-4 pr-14 text-sm text-[#F3F1EC] placeholder:text-[#8A8F98]/70 focus:outline-none focus:ring-1 focus:ring-[#E3B363]/40"
              style={SUBTLE_WELL_STYLE}
            />
            {note.length > 0 && (
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[11px] tabular-nums text-[#8A8F98]">
                {note.length}/140
              </span>
            )}
          </div>
        </div>

        {/* Submit */}
        <button
          type="button"
          onClick={handleSubmit}
          disabled={!selectedTrigger}
          className={`studio-press flex min-h-[52px] w-full items-center justify-center rounded-2xl text-sm font-medium transition-all duration-200 ${
            selectedTrigger ? 'cursor-pointer text-[#F3F1EC]' : 'cursor-not-allowed text-[#8A8F98]/60'
          }`}
          style={
            selectedTrigger
              ? {
                  background:
                    'linear-gradient(135deg, rgba(230,126,102,0.22) 0%, rgba(227,179,99,0.16) 100%)',
                  border: '1px solid rgba(230,126,102,0.42)',
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08)',
                }
              : {
                  backgroundColor: 'rgba(255,255,255,0.025)',
                  border: '1px solid rgba(255,255,255,0.05)',
                }
          }
        >
          Log moment
        </button>
      </section>

      {/* Today's Entries */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between px-1">
          <h2 className="text-sm font-medium text-[#8A8F98]">Today</h2>
          <span className="text-xs tabular-nums text-[#8A8F98]">
            {todaysGlitches.length}
          </span>
        </div>

        {todaysGlitches.length === 0 ? (
          <div
            className="rounded-3xl px-6 py-10 text-center"
            style={CARD_STYLE}
          >
            <p className="text-sm text-[#8A8F98]">
              Quiet day so far. Pick a card above whenever focus slips.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {todaysGlitches.map((glitch, idx) => {
              const sev = getSeverityInfo(glitch);
              const triggerLabel = glitch.trigger || glitch.title;
              const contextLabel = glitch.context || glitch.category;

              return (
                <li
                  key={glitch.id}
                  className="studio-stagger-in flex items-start justify-between gap-3 rounded-2xl px-4 py-3.5 transition-colors sm:px-5"
                  style={{
                    ...CARD_STYLE,
                    animationDelay: `${Math.min(idx * 45, 270)}ms`,
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs tabular-nums text-[#8A8F98]">
                        {formatTime(glitch.createdAt, use24HourTime)}
                      </span>
                      <span className="text-sm font-medium text-[#F3F1EC]">
                        {triggerLabel}
                      </span>
                      <span
                        className="rounded-full px-2 py-0.5 text-[11px]"
                        style={{
                          backgroundColor: 'rgba(140,158,255,0.10)',
                          color: '#B5C0FF',
                        }}
                      >
                        {contextLabel}
                      </span>
                      <span
                        className="rounded-full px-2 py-0.5 text-[11px]"
                        style={{
                          backgroundColor: sev.bg,
                          border: `1px solid ${sev.border}`,
                          color: sev.color,
                        }}
                      >
                        {sev.label}
                      </span>
                    </div>
                    {glitch.note && (
                      <p className="mt-1.5 break-words text-sm leading-relaxed text-[#8A8F98]">
                        {glitch.note}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteGlitch(glitch.id)}
                    aria-label={`Remove ${triggerLabel}`}
                    className="studio-press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#8A8F98]/70 transition-colors hover:bg-white/5 hover:text-[#E67E66]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Patterns Screen
// ---------------------------------------------------------------------------

interface PatternsViewProps {
  glitches: GlitchLog[];
  onGoToLog: () => void;
  onLoadDemoData: () => void;
}

function PatternsView({ glitches, onGoToLog, onLoadDemoData }: PatternsViewProps) {
  const analysis = useMemo(() => analyzeGlitches(glitches), [glitches]);
  const [selectedHour, setSelectedHour] = useState<number | null>(null);
  const [chartMounted, setChartMounted] = useState(false);

  useEffect(() => {
    setChartMounted(false);
    const id = window.requestAnimationFrame(() => setChartMounted(true));
    return () => window.cancelAnimationFrame(id);
  }, [glitches.length]);

  if (glitches.length < 3) {
    return (
      <div className="studio-view-enter space-y-8">
        <h1 className="text-3xl font-semibold tracking-tight text-[#F3F1EC] sm:text-4xl">
          Patterns
        </h1>
        <section
          className="rounded-3xl px-6 py-16 text-center"
          style={CARD_STYLE}
        >
          <p className="mx-auto max-w-sm text-base text-[#F3F1EC]">
            Log a few more moments to reveal your daily rhythm.
          </p>
          <p className="mt-2 text-xs tabular-nums text-[#8A8F98]">
            {glitches.length} of 3 logged
          </p>
          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={onGoToLog}
              className="studio-press inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl px-5 text-sm font-medium text-[#F3F1EC] sm:w-auto"
              style={{
                background:
                  'linear-gradient(135deg, rgba(230,126,102,0.22) 0%, rgba(227,179,99,0.16) 100%)',
                border: '1px solid rgba(230,126,102,0.38)',
              }}
            >
              Log a moment
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onLoadDemoData}
              className="studio-press inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl px-5 text-sm font-medium text-[#8A8F98] transition-colors hover:text-[#F3F1EC] sm:w-auto"
              style={SUBTLE_WELL_STYLE}
            >
              Try sample week
            </button>
          </div>
        </section>
      </div>
    );
  }

  const dangerSecondHour = (analysis.dangerStartHour + 1) % 24;
  const activeHour = selectedHour ?? analysis.dangerStartHour;
  const activeHourCount = analysis.hourlyCounts[activeHour] || 0;
  const activeIsPeak = activeHour === analysis.dangerStartHour || activeHour === dangerSecondHour;

  const svgW = 720;
  const svgH = 190;
  const padTop = 22;
  const padBottom = 26;
  const plotH = svgH - padTop - padBottom;
  const slotW = svgW / 24;
  const barW = slotW - 8;

  return (
    <div className="studio-view-enter space-y-8">
      <div className="flex items-end justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight text-[#F3F1EC] sm:text-4xl">
          Patterns
        </h1>
        <button
          type="button"
          onClick={onGoToLog}
          className="studio-press inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-xs font-medium text-[#F3F1EC] transition-colors hover:bg-white/10"
          style={SUBTLE_WELL_STYLE}
        >
          <Plus className="h-3.5 w-3.5 text-[#E67E66]" />
          Log
        </button>
      </div>

      {/* 3 Calm Summary Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div className="rounded-3xl p-5" style={CARD_STYLE}>
          <div className="text-xs font-medium text-[#8A8F98]">Last 7 days</div>
          <div className="mt-2.5 flex items-baseline gap-2.5">
            <span className="text-3xl font-semibold tabular-nums tracking-tight text-[#F3F1EC]">
              {analysis.last7DaysCount}
            </span>
            <span className="text-xs tabular-nums text-[#E3B363]">
              +{analysis.todayCount} today
            </span>
          </div>
        </div>

        <div className="rounded-3xl p-5" style={CARD_STYLE}>
          <div className="text-xs font-medium text-[#8A8F98]">Main trigger</div>
          <div className="mt-2.5 flex items-baseline justify-between gap-2">
            <span className="truncate text-lg font-semibold tracking-tight text-[#F3F1EC]">
              {analysis.topTrigger?.label ?? '—'}
            </span>
            <span className="shrink-0 text-lg font-semibold tabular-nums text-[#E67E66]">
              {analysis.topTrigger ? `${analysis.topTrigger.pct}%` : '0%'}
            </span>
          </div>
        </div>

        <div
          className="rounded-3xl p-5"
          style={{
            background:
              'linear-gradient(145deg, rgba(230,126,102,0.10) 0%, rgba(19,21,26,1) 62%)',
            border: '1px solid rgba(230,126,102,0.22)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
          }}
        >
          <div className="text-xs font-medium text-[#E3B363]">Peak window</div>
          <div className="mt-2.5 text-2xl font-semibold tabular-nums tracking-tight text-[#F3F1EC]">
            {analysis.dangerWindowLabel}
          </div>
        </div>
      </div>

      {/* 24-Hour Animated Gradient Timeline */}
      <section className="rounded-3xl p-5 sm:p-7" style={CARD_STYLE}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-medium text-[#F3F1EC]">Time of day</h2>
          <div
            className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs tabular-nums"
            style={
              activeIsPeak
                ? {
                    backgroundColor: 'rgba(230,126,102,0.12)',
                    border: '1px solid rgba(230,126,102,0.24)',
                    color: '#F3F1EC',
                  }
                : {
                    ...SUBTLE_WELL_STYLE,
                    color: '#8A8F98',
                  }
            }
          >
            <span>
              {padHour(activeHour)}–{padHour(activeHour + 1)}
            </span>
            <span className="opacity-40">·</span>
            <span className={activeIsPeak ? 'text-[#E3B363]' : 'text-[#F3F1EC]'}>
              {activeHourCount}
            </span>
          </div>
        </div>

        <div className="mt-6 w-full overflow-x-auto">
          <div className="min-w-[480px]">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="h-auto w-full select-none"
              role="img"
              aria-label="24-hour friction chart"
            >
              <defs>
                <linearGradient id="peakBarGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#E67E66" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#E3B363" stopOpacity="0.45" />
                </linearGradient>
                <linearGradient id="calmBarGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8C9EFF" stopOpacity="0.48" />
                  <stop offset="100%" stopColor="#8C9EFF" stopOpacity="0.12" />
                </linearGradient>
              </defs>

              <line
                x1="0"
                y1={padTop + plotH}
                x2={svgW}
                y2={padTop + plotH}
                stroke="rgba(255,255,255,0.06)"
                strokeWidth="1"
              />

              {analysis.hourlyCounts.map((count, hour) => {
                const isPeak = hour === analysis.dangerStartHour || hour === dangerSecondHour;
                const isSelected = selectedHour === hour;
                const ratio = count / analysis.maxHourCount;
                const targetH = count > 0 ? Math.max(10, Math.round(ratio * plotH)) : 4;
                const h = chartMounted ? targetH : 0;
                const x = hour * slotW + 4;
                const y = padTop + plotH - h;

                return (
                  <g
                    key={hour}
                    className="cursor-pointer"
                    onMouseEnter={() => setSelectedHour(hour)}
                    onClick={() => setSelectedHour(hour)}
                  >
                    <rect x={hour * slotW} y={0} width={slotW} height={svgH} fill="transparent" />
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={h}
                      rx={5}
                      fill={
                        isPeak
                          ? 'url(#peakBarGrad)'
                          : count > 0
                          ? 'url(#calmBarGrad)'
                          : 'rgba(255,255,255,0.05)'
                      }
                      style={{
                        transition: `height 620ms cubic-bezier(0.22, 1, 0.36, 1) ${hour * 18}ms, y 620ms cubic-bezier(0.22, 1, 0.36, 1) ${hour * 18}ms, opacity 200ms ease`,
                        opacity: isSelected ? 1 : isPeak ? 0.96 : 0.78,
                      }}
                    />
                    {count > 0 && (isSelected || isPeak) && chartMounted && (
                      <text
                        x={x + barW / 2}
                        y={y - 6}
                        textAnchor="middle"
                        fontSize="10"
                        fill={isPeak ? '#E3B363' : '#F3F1EC'}
                      >
                        {count}
                      </text>
                    )}
                    {(hour % 3 === 0 || isPeak || isSelected) && (
                      <text
                        x={x + barW / 2}
                        y={svgH - 7}
                        textAnchor="middle"
                        fontSize="10"
                        fill={isPeak ? '#E67E66' : isSelected ? '#F3F1EC' : '#8A8F98'}
                      >
                        {String(hour).padStart(2, '0')}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </section>

      {/* Breakdowns */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <section className="rounded-3xl p-5 sm:p-7 lg:col-span-3" style={CARD_STYLE}>
          <h2 className="text-sm font-medium text-[#F3F1EC]">By trigger</h2>
          <div className="mt-5 space-y-4">
            {analysis.triggerBreakdown.map((item, idx) => {
              const Icon = item.icon;
              const isTop = idx === 0 && item.count > 0;
              return (
                <div key={item.id} className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        className="h-4 w-4 shrink-0"
                        style={{ color: isTop ? '#E67E66' : '#8A8F98' } as React.CSSProperties}
                      />
                      <span className={isTop ? 'truncate font-medium text-[#F3F1EC]' : 'truncate text-[#C9C6BF]'}>
                        {item.label}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 text-xs tabular-nums">
                      <span className="text-[#8A8F98]">{item.count}</span>
                      <span className={`w-9 text-right font-medium ${isTop ? 'text-[#E3B363]' : 'text-[#8A8F98]'}`}>
                        {item.pct}%
                      </span>
                    </div>
                  </div>
                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: 'rgba(255,255,255,0.05)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-500 ease-out"
                      style={{
                        width: chartMounted && item.count > 0 ? `${Math.max(4, item.pct)}%` : '0%',
                        background: isTop
                          ? 'linear-gradient(90deg, #E67E66, #E3B363)'
                          : 'rgba(140,158,255,0.5)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-3xl p-5 sm:p-7 lg:col-span-2" style={CARD_STYLE}>
          <h2 className="text-sm font-medium text-[#F3F1EC]">By context</h2>
          <div className="mt-5 space-y-2.5">
            {analysis.contextBreakdown.map((ctx, idx) => {
              const isTop = idx === 0;
              return (
                <div
                  key={ctx.label}
                  className="flex items-center justify-between rounded-2xl px-4 py-3"
                  style={
                    isTop
                      ? {
                          backgroundColor: 'rgba(140,158,255,0.10)',
                          border: '1px solid rgba(140,158,255,0.22)',
                        }
                      : SUBTLE_WELL_STYLE
                  }
                >
                  <span className={`truncate text-sm ${isTop ? 'font-medium text-[#F3F1EC]' : 'text-[#C9C6BF]'}`}>
                    {ctx.label}
                  </span>
                  <div className="flex shrink-0 items-center gap-2.5 text-xs tabular-nums">
                    <span className="text-[#8A8F98]">{ctx.count}</span>
                    <span className={isTop ? 'font-medium text-[#8C9EFF]' : 'text-[#8A8F98]'}>
                      {ctx.pct}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Fixes Screen
// ---------------------------------------------------------------------------

interface FixesViewProps {
  glitches: GlitchLog[];
  patches: PatchRule[];
  onActivatePatch: (patch: { title: string; targetCategory: string; reason?: string }) => void;
  onVotePatch: (id: string, vote: 'helped' | 'stuck') => void;
  onArchivePatch: (id: string) => void;
  onNotify: (text: string, tone: 'coral' | 'sage') => void;
}

function FixesView({
  glitches,
  patches,
  onActivatePatch,
  onVotePatch,
  onArchivePatch,
  onNotify,
}: FixesViewProps) {
  const [customRule, setCustomRule] = useState('');
  const [customTrigger, setCustomTrigger] = useState<string>(TRIGGERS[0].label);
  const [archiveOpen, setArchiveOpen] = useState(false);

  const activePatches = useMemo(() => patches.filter((p) => p.active), [patches]);
  const archivedPatches = useMemo(() => patches.filter((p) => !p.active), [patches]);
  const suggestions = useMemo(() => generateSuggestedPatches(glitches, patches), [glitches, patches]);

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customRule.trim();
    if (!trimmed) {
      onNotify('Write a short habit rule first.', 'coral');
      return;
    }
    onActivatePatch({
      title: trimmed,
      targetCategory: customTrigger,
      reason: 'Custom rule',
    });
    setCustomRule('');
  };

  return (
    <div className="studio-view-enter space-y-8">
      <div className="flex items-end justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight text-[#F3F1EC] sm:text-4xl">
          Fixes
        </h1>
        <span className="text-xs tabular-nums text-[#63C795]">
          {activePatches.length} active
        </span>
      </div>

      {/* Active Fixes */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-medium text-[#8A8F98]">Running now</h2>
          {activePatches.length > 2 && (
            <span className="text-xs text-[#E3B363]">
              Try 1–2 at a time
            </span>
          )}
        </div>

        {activePatches.length === 0 ? (
          <div className="rounded-3xl px-6 py-10 text-center" style={CARD_STYLE}>
            <p className="text-sm text-[#8A8F98]">
              No active fix yet. Try one of the ideas below.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {activePatches.map((patch) => {
              const helped = patch.winsCount || 0;
              const stuck = patch.stuckCount || 0;
              const total = helped + stuck;
              const pct = total > 0 ? Math.round((helped / total) * 100) : 0;

              return (
                <div
                  key={patch.id}
                  className="rounded-3xl p-5 sm:p-6"
                  style={CARD_STYLE}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <span
                        className="inline-flex rounded-full px-2.5 py-0.5 text-[11px]"
                        style={{
                          backgroundColor: 'rgba(212,197,176,0.10)',
                          color: '#D4C5B0',
                        }}
                      >
                        {patch.targetCategory}
                      </span>
                      <p className="text-base font-medium leading-snug text-[#F3F1EC]">
                        {patch.title}
                      </p>
                    </div>
                    <div className="shrink-0 text-xs tabular-nums text-[#8A8F98]">
                      {total > 0 ? (
                        <span className="text-[#63C795]">{pct}% helped</span>
                      ) : (
                        <span>Not tested yet</span>
                      )}
                    </div>
                  </div>

                  {/* Smooth animated Helped vs Stuck progress bar */}
                  <div className="mt-4 space-y-2">
                    <div
                      className="flex h-1.5 w-full overflow-hidden rounded-full"
                      style={{ backgroundColor: 'rgba(255,255,255,0.05)' }}
                    >
                      <div
                        className="h-full bg-[#63C795] transition-all duration-500 ease-out"
                        style={{ width: total > 0 ? `${(helped / total) * 100}%` : '0%' }}
                      />
                      <div
                        className="h-full bg-[#E67E66] transition-all duration-500 ease-out"
                        style={{ width: total > 0 ? `${(stuck / total) * 100}%` : '0%' }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] tabular-nums text-[#8A8F98]">
                      <span>{helped} helped</span>
                      <span>{stuck} stuck</span>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onVotePatch(patch.id, 'helped')}
                      className="studio-press inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-medium text-[#63C795] sm:flex-none"
                      style={{
                        backgroundColor: 'rgba(99,199,149,0.12)',
                        border: '1px solid rgba(99,199,149,0.24)',
                      }}
                    >
                      <ThumbsUp className="h-3.5 w-3.5" />
                      Helped
                    </button>
                    <button
                      type="button"
                      onClick={() => onVotePatch(patch.id, 'stuck')}
                      className="studio-press inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-medium text-[#E67E66] sm:flex-none"
                      style={{
                        backgroundColor: 'rgba(230,126,102,0.10)',
                        border: '1px solid rgba(230,126,102,0.22)',
                      }}
                    >
                      <ThumbsDown className="h-3.5 w-3.5" />
                      Stuck
                    </button>
                    <button
                      type="button"
                      onClick={() => onArchivePatch(patch.id)}
                      className="studio-press inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-medium text-[#8A8F98] transition-colors hover:text-[#F3F1EC]"
                      style={SUBTLE_WELL_STYLE}
                    >
                      <Archive className="h-3.5 w-3.5" />
                      Archive
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Suggestions */}
      {suggestions.length > 0 && (
        <section className="space-y-3">
          <h2 className="px-1 text-sm font-medium text-[#8A8F98]">Suggested for you</h2>
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
            {suggestions.map((sug) => (
              <div
                key={sug.key}
                className="flex flex-col justify-between gap-5 rounded-3xl p-5"
                style={CARD_STYLE}
              >
                <div className="space-y-2">
                  <span
                    className="inline-flex rounded-full px-2.5 py-0.5 text-[11px]"
                    style={{
                      backgroundColor: 'rgba(227,179,99,0.12)',
                      color: '#E3B363',
                    }}
                  >
                    {sug.targetTrigger}
                  </span>
                  <p className="text-sm font-medium leading-relaxed text-[#F3F1EC]">
                    {sug.title}
                  </p>
                  <p className="text-xs text-[#8A8F98]">{sug.reason}</p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onActivatePatch({
                      title: sug.title,
                      targetCategory: sug.targetTrigger,
                      reason: sug.reason,
                    })
                  }
                  className="studio-press inline-flex min-h-[42px] w-full items-center justify-center rounded-xl text-xs font-medium text-[#63C795]"
                  style={{
                    backgroundColor: 'rgba(99,199,149,0.10)',
                    border: '1px solid rgba(99,199,149,0.24)',
                  }}
                >
                  Start testing
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Custom Rule */}
      <section className="rounded-3xl p-5 sm:p-6" style={CARD_STYLE}>
        <h2 className="mb-3.5 text-sm font-medium text-[#F3F1EC]">Write your own</h2>
        <form onSubmit={handleCustomSubmit} className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
          <input
            type="text"
            maxLength={140}
            value={customRule}
            onChange={(e) => setCustomRule(e.target.value)}
            placeholder="e.g. Close chat until lunch"
            className="min-h-[46px] w-full rounded-2xl px-4 text-sm text-[#F3F1EC] placeholder:text-[#8A8F98]/70 focus:outline-none focus:ring-1 focus:ring-[#63C795]/40 md:col-span-6"
            style={SUBTLE_WELL_STYLE}
          />
          <select
            aria-label="Trigger"
            value={customTrigger}
            onChange={(e) => setCustomTrigger(e.target.value)}
            className="min-h-[46px] w-full rounded-2xl px-3.5 text-sm text-[#E3E1DC] focus:outline-none focus:ring-1 focus:ring-[#63C795]/40 md:col-span-3"
            style={SUBTLE_WELL_STYLE}
          >
            {TRIGGERS.map((t) => (
              <option key={t.id} value={t.label} className="bg-[#13151A]">
                {t.label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="studio-press inline-flex min-h-[46px] w-full items-center justify-center rounded-2xl px-4 text-sm font-medium text-[#63C795] md:col-span-3"
            style={{
              backgroundColor: 'rgba(99,199,149,0.14)',
              border: '1px solid rgba(99,199,149,0.28)',
            }}
          >
            Add fix
          </button>
        </form>
      </section>

      {/* Archived History */}
      {archivedPatches.length > 0 && (
        <section className="rounded-3xl" style={CARD_STYLE}>
          <button
            type="button"
            onClick={() => setArchiveOpen((prev) => !prev)}
            aria-expanded={archiveOpen}
            className="flex min-h-[54px] w-full items-center justify-between px-5 py-3 text-left sm:px-6"
          >
            <span className="text-sm font-medium text-[#8A8F98]">
              Past fixes <span className="ml-1.5 tabular-nums opacity-70">{archivedPatches.length}</span>
            </span>
            {archiveOpen ? (
              <ChevronUp className="h-4 w-4 text-[#8A8F98]" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[#8A8F98]" />
            )}
          </button>

          {archiveOpen && (
            <ul
              className="divide-y px-5 pb-4 sm:px-6"
              style={{ borderTop: '1px solid rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.05)' }}
            >
              {archivedPatches.map((patch) => {
                const helped = patch.winsCount || 0;
                const stuck = patch.stuckCount || 0;
                const total = helped + stuck;
                const pct = total > 0 ? Math.round((helped / total) * 100) : null;
                return (
                  <li
                    key={patch.id}
                    className="flex flex-col gap-1.5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <p className="text-sm text-[#C9C6BF]">{patch.title}</p>
                    <span className="shrink-0 text-xs tabular-nums text-[#8A8F98]">
                      {pct === null ? 'No check-ins' : `${pct}% helped`}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Quiet Settings Sheet
// ---------------------------------------------------------------------------

interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
  state: FrictionOSState;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onLoadDemoData: () => void;
  onExportJson: () => void;
  onImportJson: (raw: string) => boolean;
  onResetAll: () => void;
  canInstall: boolean;
  onInstallApp: () => void;
}

function SettingsSheet({
  open,
  onClose,
  state,
  onUpdateSettings,
  onLoadDemoData,
  onExportJson,
  onImportJson,
  onResetAll,
  canInstall,
  onInstallApp,
}: SettingsSheetProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) setConfirmReset(false);
  }, [open]);

  if (!open) return null;

  const activeCount = state.patches.filter((p) => p.active).length;
  const archivedCount = state.patches.length - activeCount;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && onImportJson(reader.result)) {
        onClose();
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-3 backdrop-blur-md sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      onClick={onClose}
    >
      <div
        className="studio-view-enter w-full max-w-md rounded-3xl p-5 sm:p-6"
        style={{
          ...CARD_STYLE,
          boxShadow: '0 24px 80px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,255,255,0.06)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4">
          <h2 className="text-lg font-semibold tracking-tight text-[#F3F1EC]">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="studio-press inline-flex h-10 w-10 items-center justify-center rounded-full text-[#8A8F98] transition-colors hover:bg-white/5 hover:text-[#F3F1EC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Quiet counts */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl p-3 text-center" style={SUBTLE_WELL_STYLE}>
              <div className="text-[11px] text-[#8A8F98]">Logs</div>
              <div className="mt-1 text-lg font-semibold tabular-nums text-[#F3F1EC]">
                {state.glitches.length}
              </div>
            </div>
            <div className="rounded-2xl p-3 text-center" style={SUBTLE_WELL_STYLE}>
              <div className="text-[11px] text-[#8A8F98]">Active</div>
              <div className="mt-1 text-lg font-semibold tabular-nums text-[#63C795]">
                {activeCount}
              </div>
            </div>
            <div className="rounded-2xl p-3 text-center" style={SUBTLE_WELL_STYLE}>
              <div className="text-[11px] text-[#8A8F98]">Past</div>
              <div className="mt-1 text-lg font-semibold tabular-nums text-[#D4C5B0]">
                {archivedCount}
              </div>
            </div>
          </div>

          {/* 24h time toggle */}
          <div
            className="flex items-center justify-between rounded-2xl px-4 py-3"
            style={SUBTLE_WELL_STYLE}
          >
            <span className="text-sm text-[#F3F1EC]">24-hour clock</span>
            <button
              type="button"
              role="switch"
              aria-checked={state.settings.use24HourTime}
              onClick={() =>
                onUpdateSettings({ use24HourTime: !state.settings.use24HourTime })
              }
              className="relative inline-flex h-7 w-12 items-center rounded-full transition-colors"
              style={{
                backgroundColor: state.settings.use24HourTime
                  ? 'rgba(99,199,149,0.28)'
                  : 'rgba(255,255,255,0.08)',
              }}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full transition-transform duration-200 ${
                  state.settings.use24HourTime
                    ? 'translate-x-6 bg-[#63C795]'
                    : 'translate-x-1 bg-[#8A8F98]'
                }`}
              />
            </button>
          </div>

          {/* Install button when PWA prompt available */}
          {canInstall && (
            <button
              type="button"
              onClick={onInstallApp}
              className="studio-press flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-medium text-[#63C795]"
              style={{
                backgroundColor: 'rgba(99,199,149,0.12)',
                border: '1px solid rgba(99,199,149,0.26)',
              }}
            >
              <MonitorSmartphone className="h-4 w-4" />
              Install app
            </button>
          )}

          {/* Sample Data */}
          <button
            type="button"
            onClick={() => {
              onLoadDemoData();
              onClose();
            }}
            className="studio-press flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-medium text-[#F3F1EC] transition-colors hover:bg-white/5"
            style={SUBTLE_WELL_STYLE}
          >
            <Database className="h-4 w-4 text-[#8C9EFF]" />
            Load sample week
          </button>

          {/* Export / Import */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onExportJson}
              className="studio-press inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl text-xs font-medium text-[#C9C6BF] transition-colors hover:text-[#F3F1EC]"
              style={SUBTLE_WELL_STYLE}
            >
              <Download className="h-3.5 w-3.5" />
              Export backup
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="studio-press inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl text-xs font-medium text-[#C9C6BF] transition-colors hover:text-[#F3F1EC]"
              style={SUBTLE_WELL_STYLE}
            >
              <Upload className="h-3.5 w-3.5" />
              Import backup
            </button>
          </div>

          {/* 2-step Clear All Data */}
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="studio-press flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl text-xs font-medium text-[#E67E66] transition-colors hover:bg-[#E67E66]/10"
              style={{ border: '1px solid rgba(230,126,102,0.20)' }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear all data
            </button>
          ) : (
            <div
              className="rounded-2xl p-3.5"
              style={{
                backgroundColor: 'rgba(230,126,102,0.10)',
                border: '1px solid rgba(230,126,102,0.32)',
              }}
            >
              <p className="mb-3 text-center text-xs text-[#F3F1EC]">
                Remove everything from this device?
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetAll();
                    setConfirmReset(false);
                    onClose();
                  }}
                  className="studio-press inline-flex min-h-[42px] flex-1 items-center justify-center rounded-xl text-xs font-medium text-[#0B0C0F]"
                  style={{ backgroundColor: '#E67E66' }}
                >
                  Clear everything
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="studio-press inline-flex min-h-[42px] items-center justify-center gap-1 rounded-xl px-4 text-xs text-[#C9C6BF]"
                  style={SUBTLE_WELL_STYLE}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main App Shell
// ---------------------------------------------------------------------------

export default function App() {
  const [state, setState] = useState<FrictionOSState>(() => loadState());
  const [activeTab, setActiveTab] = useState<TabId>('log');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  } | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'coral' | 'sage' } | null>(null);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(
        e as unknown as {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
        }
      );
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = useCallback((text: string, tone: 'coral' | 'sage') => {
    setToast({ text, tone });
  }, []);

  const todaysGlitches = useMemo(() => {
    const now = new Date();
    return state.glitches.filter((g) => isSameLocalDay(g.createdAt, now));
  }, [state.glitches]);

  const activePatches = useMemo(() => state.patches.filter((p) => p.active), [state.patches]);
  const activeTabIndex = Math.max(0, NAV_ITEMS.findIndex((item) => item.id === activeTab));

  const handleUpdateSettings = useCallback((partial: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
      lastSavedAt: new Date().toISOString(),
    }));
  }, []);

  const handleLogGlitch = useCallback(
    ({
      triggerLabel,
      context,
      severityLevel,
      severityValue,
      note,
    }: {
      triggerLabel: string;
      context: ContextTag;
      severityLevel: 1 | 2 | 3;
      severityValue: 'mild' | 'blocked' | 'derailed';
      note: string;
    }) => {
      const now = new Date().toISOString();
      const entry: GlitchLog = {
        id: `GL-${String(Date.now()).slice(-5)}`,
        title: triggerLabel,
        category: context,
        severity: severityValue,
        severityLevel,
        durationMinutes: severityLevel === 1 ? 5 : severityLevel === 2 ? 15 : 30,
        createdAt: now,
        resolved: false,
        trigger: triggerLabel,
        context,
        note: note || undefined,
      };
      setState((prev) => ({
        ...prev,
        glitches: [entry, ...prev.glitches],
        lastSavedAt: now,
      }));
      showToast('Logged. Reset and continue.', 'coral');
    },
    [showToast]
  );

  const handleDeleteGlitch = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        glitches: prev.glitches.filter((g) => g.id !== id),
        lastSavedAt: new Date().toISOString(),
      }));
      showToast('Removed.', 'coral');
    },
    [showToast]
  );

  const handleActivatePatch = useCallback(
    ({
      title,
      targetCategory,
      reason,
    }: {
      title: string;
      targetCategory: string;
      reason?: string;
    }) => {
      const now = new Date().toISOString();
      const patch: PatchRule = {
        id: `FX-${String(Date.now()).slice(-5)}`,
        title,
        targetCategory,
        strategy: reason || '',
        reason,
        active: true,
        winsCount: 0,
        stuckCount: 0,
        createdAt: now,
      };
      setState((prev) => ({
        ...prev,
        patches: [patch, ...prev.patches],
        lastSavedAt: now,
      }));
      showToast('Fix started.', 'sage');
    },
    [showToast]
  );

  const handleVotePatch = useCallback(
    (id: string, vote: 'helped' | 'stuck') => {
      setState((prev) => ({
        ...prev,
        patches: prev.patches.map((p) => {
          if (p.id !== id) return p;
          return vote === 'helped'
            ? { ...p, winsCount: (p.winsCount || 0) + 1 }
            : { ...p, stuckCount: (p.stuckCount || 0) + 1 };
        }),
        lastSavedAt: new Date().toISOString(),
      }));
      showToast(vote === 'helped' ? 'Marked helped.' : 'Marked stuck.', vote === 'helped' ? 'sage' : 'coral');
    },
    [showToast]
  );

  const handleArchivePatch = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        patches: prev.patches.map((p) => (p.id === id ? { ...p, active: false, archivedAt: now } : p)),
        lastSavedAt: now,
      }));
      showToast('Archived.', 'coral');
    },
    [showToast]
  );

  const handleLoadDemoData = useCallback(() => {
    setState((prev) => ({
      ...prev,
      glitches: generateDemoGlitches(new Date()),
      lastSavedAt: new Date().toISOString(),
    }));
    showToast('Sample week loaded.', 'sage');
  }, [showToast]);

  const handleExportJson = useCallback(() => {
    try {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `frictionos-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Backup saved.', 'sage');
    } catch {
      showToast('Export unavailable.', 'coral');
    }
  }, [state, showToast]);

  const handleImportJson = useCallback(
    (raw: string): boolean => {
      try {
        const parsed = JSON.parse(raw) as Partial<FrictionOSState>;
        if (!parsed || (!Array.isArray(parsed.glitches) && !Array.isArray(parsed.patches))) {
          showToast('Invalid backup file.', 'coral');
          return false;
        }
        setState({
          version: 1,
          glitches: Array.isArray(parsed.glitches) ? parsed.glitches : [],
          patches: Array.isArray(parsed.patches) ? parsed.patches : [],
          settings: {
            dailyGlitchThreshold:
              typeof parsed.settings?.dailyGlitchThreshold === 'number'
                ? parsed.settings.dailyGlitchThreshold
                : DEFAULT_STATE.settings.dailyGlitchThreshold,
            use24HourTime:
              typeof parsed.settings?.use24HourTime === 'boolean'
                ? parsed.settings.use24HourTime
                : DEFAULT_STATE.settings.use24HourTime,
            compactMode:
              typeof parsed.settings?.compactMode === 'boolean'
                ? parsed.settings.compactMode
                : DEFAULT_STATE.settings.compactMode,
          },
          lastSavedAt: new Date().toISOString(),
        });
        showToast('Backup restored.', 'sage');
        return true;
      } catch {
        showToast('Could not read file.', 'coral');
        return false;
      }
    },
    [showToast]
  );

  const handleResetAll = useCallback(() => {
    setState({ ...DEFAULT_STATE, lastSavedAt: new Date().toISOString() });
    showToast('All data cleared.', 'coral');
  }, [showToast]);

  return (
    <div
      className="relative min-h-screen overflow-x-hidden antialiased"
      style={{
        backgroundColor: '#0B0C0F',
        color: '#F3F1EC',
        fontFamily:
          'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      }}
    >
      <style>{`
        @keyframes studioViewEnter {
          0% { opacity: 0; transform: translateY(8px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        @keyframes studioStaggerIn {
          0% { opacity: 0; transform: translateY(6px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        @keyframes studioToastIn {
          0% { opacity: 0; transform: translate(-50%, 14px) scale(0.96); }
          100% { opacity: 1; transform: translate(-50%, 0) scale(1); }
        }
        @keyframes studioBreathe {
          0%, 100% { transform: scale(1); opacity: 0.55; }
          50% { transform: scale(2.1); opacity: 0; }
        }
        .studio-view-enter {
          animation: studioViewEnter 280ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .studio-stagger-in {
          animation: studioStaggerIn 320ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .studio-toast-in {
          animation: studioToastIn 260ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .studio-breathe {
          animation: studioBreathe 2.6s ease-in-out infinite;
        }
        .studio-press {
          transition: transform 140ms cubic-bezier(0.22, 1, 0.36, 1), background-color 180ms ease, border-color 180ms ease, color 180ms ease;
        }
        .studio-press:active {
          transform: scale(0.97);
        }
        button, a {
          -webkit-tap-highlight-color: transparent;
        }
      `}</style>

      {/* Diffused Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div
          className="absolute -top-40 left-1/2 h-[520px] w-[760px] -translate-x-1/2 rounded-full blur-[120px]"
          style={{
            background:
              'radial-gradient(circle, rgba(230,126,102,0.08) 0%, rgba(140,158,255,0.05) 48%, rgba(11,12,15,0) 75%)',
          }}
        />
      </div>

      {/* Ultra-light SVG Film Grain Overlay */}
      <svg
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1] h-full w-full"
        style={{ opacity: 0.025 }}
      >
        <filter id="friction-grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.82"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
        <rect width="100%" height="100%" filter="url(#friction-grain)" />
      </svg>

      {/* Desktop Minimal Sidebar */}
      <aside className="hidden md:fixed md:inset-y-4 md:left-4 md:z-20 md:flex md:w-52 md:flex-col md:justify-between md:rounded-3xl md:p-3.5"
        style={{
          backgroundColor: 'rgba(19,21,26,0.72)',
          border: '1px solid rgba(255,255,255,0.06)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.04)',
          backdropFilter: 'blur(20px)',
        }}
      >
        <div className="space-y-8">
          <div className="flex items-center gap-2.5 px-2.5 pt-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{
                background: 'linear-gradient(135deg, #E67E66, #E3B363)',
              }}
            />
            <span className="text-[15px] font-semibold tracking-tight text-[#F3F1EC]">
              FrictionOS
            </span>
          </div>

          <nav className="relative space-y-1" aria-label="Navigation">
            {/* Sliding active pill indicator */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 h-[42px] rounded-2xl transition-transform duration-300"
              style={{
                transform: `translateY(${activeTabIndex * 46}px)`,
                transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                backgroundColor: 'rgba(255,255,255,0.07)',
                border: '1px solid rgba(255,255,255,0.06)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
              }}
            />
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`studio-press relative z-10 flex h-[42px] w-full items-center gap-3 rounded-2xl px-3.5 text-sm font-medium transition-colors ${
                    active ? 'text-[#F3F1EC]' : 'text-[#8A8F98] hover:text-[#D9D7D2]'
                  }`}
                >
                  <Icon
                    className="h-4 w-4 shrink-0"
                    style={
                      {
                        color: active
                          ? item.id === 'patches'
                            ? '#63C795'
                            : '#E67E66'
                          : '#8A8F98',
                      } as React.CSSProperties
                    }
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="studio-press flex min-h-[42px] w-full items-center gap-3 rounded-2xl px-3.5 text-sm text-[#8A8F98] transition-colors hover:bg-white/[0.04] hover:text-[#F3F1EC]"
        >
          <Settings className="h-4 w-4" />
          <span>Settings</span>
        </button>
      </aside>

      {/* Mobile Top Bar (Ultra Minimal) */}
      <header className="relative z-20 flex items-center justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] md:hidden">
        <div className="flex items-center gap-2.5">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{
              background: 'linear-gradient(135deg, #E67E66, #E3B363)',
            }}
          />
          <span className="text-[15px] font-semibold tracking-tight text-[#F3F1EC]">
            FrictionOS
          </span>
        </div>
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          aria-label="Settings"
          className="studio-press inline-flex h-11 w-11 items-center justify-center rounded-full text-[#8A8F98] transition-colors hover:text-[#F3F1EC]"
          style={{
            backgroundColor: 'rgba(19,21,26,0.72)',
            border: '1px solid rgba(255,255,255,0.06)',
          }}
        >
          <Settings className="h-[18px] w-[18px]" />
        </button>
      </header>

      {/* Main Content */}
      <main className="relative z-10 md:pl-60">
        <div className="mx-auto max-w-4xl px-5 pb-32 pt-6 sm:px-8 md:px-10 md:pb-16 md:pt-12">
          {activeTab === 'log' && (
            <LogView
              todaysGlitches={todaysGlitches}
              activePatches={activePatches}
              use24HourTime={state.settings.use24HourTime}
              isModalOpen={settingsOpen}
              onLogGlitch={handleLogGlitch}
              onDeleteGlitch={handleDeleteGlitch}
              onVotePatch={handleVotePatch}
              onGoToPatches={() => setActiveTab('patches')}
              onNotify={showToast}
            />
          )}

          {activeTab === 'report' && (
            <PatternsView
              glitches={state.glitches}
              onGoToLog={() => setActiveTab('log')}
              onLoadDemoData={handleLoadDemoData}
            />
          )}

          {activeTab === 'patches' && (
            <FixesView
              glitches={state.glitches}
              patches={state.patches}
              onActivatePatch={handleActivatePatch}
              onVotePatch={handleVotePatch}
              onArchivePatch={handleArchivePatch}
              onNotify={showToast}
            />
          )}
        </div>
      </main>

      {/* Mobile Frosted-Glass Floating Bottom Dock */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 flex justify-center px-5 md:hidden"
      >
        <div
          className="relative grid w-full max-w-sm grid-cols-3 rounded-full p-1.5 backdrop-blur-xl"
          style={{
            backgroundColor: 'rgba(19,21,26,0.78)',
            border: '1px solid rgba(255,255,255,0.09)',
            boxShadow: '0 16px 40px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.06)',
          }}
        >
          {/* Sliding pill */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1.5 top-1.5 rounded-full transition-transform duration-300"
            style={{
              width: 'calc((100% - 12px) / 3)',
              left: '6px',
              transform: `translateX(${activeTabIndex * 100}%)`,
              transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
              backgroundColor: 'rgba(255,255,255,0.09)',
              border: '1px solid rgba(255,255,255,0.07)',
            }}
          />
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`studio-press relative z-10 flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-medium transition-colors ${
                  active ? 'text-[#F3F1EC]' : 'text-[#8A8F98]'
                }`}
              >
                <Icon
                  className="h-[18px] w-[18px]"
                  style={
                    {
                      color: active
                        ? item.id === 'patches'
                          ? '#63C795'
                          : '#E67E66'
                        : '#8A8F98',
                    } as React.CSSProperties
                  }
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Quiet Settings Sheet */}
      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        state={state}
        onUpdateSettings={handleUpdateSettings}
        onLoadDemoData={handleLoadDemoData}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        onResetAll={handleResetAll}
        canInstall={Boolean(installPrompt)}
        onInstallApp={async () => {
          if (!installPrompt) return;
          try {
            await installPrompt.prompt();
            const choice = await installPrompt.userChoice;
            if (choice.outcome === 'accepted') showToast('App installed.', 'sage');
            setInstallPrompt(null);
          } catch {
            showToast('Install unavailable.', 'coral');
          }
        }}
      />

      {/* Floating Glass Confirmation Toast */}
      {toast && (
        <div
          role="status"
          className="studio-toast-in fixed bottom-24 left-1/2 z-50 max-w-[calc(100vw-2.5rem)] -translate-x-1/2 rounded-full px-4 py-2.5 text-center text-xs font-medium backdrop-blur-xl md:bottom-8"
          style={{
            backgroundColor: 'rgba(20,22,28,0.86)',
            border:
              toast.tone === 'sage'
                ? '1px solid rgba(99,199,149,0.32)'
                : '1px solid rgba(230,126,102,0.32)',
            color: toast.tone === 'sage' ? '#63C795' : '#F3F1EC',
            boxShadow: '0 12px 32px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.06)',
          }}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
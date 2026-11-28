import {
  Course,
  EventCategory,
  MorrowState,
  Priority,
  TimerState,
  TopicStatus,
} from '../types';

export const STATUSES: TopicStatus[] = [
  'Not Started',
  'In Progress',
  'Completed',
  'Needs Review',
];

export const PRIORITIES: Priority[] = ['Low', 'Medium', 'High'];

export const MOODS = ['😊', '😌', '🥳', '😐', '😔', '😤'];

export const CATEGORY_COLORS: Record<EventCategory, string> = {
  Exam: '#c9726a',
  Quiz: '#d99a55',
  Assignment: '#6f97b5',
  Project: '#9484bd',
  Presentation: '#c98bad',
  Study: '#7d9a68',
  Personal: '#b59a70',
  Other: '#9a9a8a',
};

export const CATEGORIES = Object.keys(CATEGORY_COLORS) as EventCategory[];

export const COURSE_COLORS = [
  '#9db38a',
  '#e59aac',
  '#8fb0c9',
  '#c9a97d',
  '#b49ad1',
  '#d98b78',
];

export const COURSE_ICONS = ['📚', '🌿', '🧪', '🎨', '💻', '📐', '📝', '🌍'];

export const pad = (n: number): string => String(n).padStart(2, '0');

export const iso = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const td = (): string => iso(new Date());

export const pd = (s: string): Date => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

export const dAgo = (n: number): string => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return iso(d);
};

export const uid = (): string => Math.random().toString(36).slice(2, 9);

export const fm = (secs: number): string => {
  const m = Math.round(secs / 60);
  return m >= 60 ? `${Math.floor(m / 60)}h ${pad(m % 60)}m` : `${m}m`;
};

export const clk = (secs: number): string =>
  `${pad(Math.floor(secs / 3600))}:${pad(Math.floor(secs / 60) % 60)}:${pad(Math.floor(secs % 60))}`;

export const stripHtml = (html: string): string => {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return (doc.body.textContent || '').trim();
};

export const coursePct = (c: Course): number => {
  if (!c.topics.length) return 0;
  const done = c.topics.filter((t) => t.s === 'Completed').length;
  return Math.round((done / c.topics.length) * 100);
};

export const extractYouTubeId = (url: string): string | null => {
  const match = url.match(
    /(?:v=|youtu\.be\/|embed\/|live\/|shorts\/)([\w-]{11})/
  );
  return match ? match[1] : null;
};

export const DEFAULT_STATE: MorrowState = {
  courses: [],
  events: [],
  tasks: [],
  sessions: [],
  journal: [],
  period: [],
  set: { name: '', dg: 120, wg: 600 },
  music: '',
  layout: null,
};

export const DEFAULT_TIMER: TimerState = {
  run: false,
  acc: 0,
  st: 0,
  course: '',
  desc: '',
};

/**
 * Safely loads existing `cozy` & `cozyT` localStorage keys and normalizes
 * missing fields without overwriting or losing user data.
 */
export function loadMorrowState(): MorrowState {
  try {
    const raw = localStorage.getItem('cozy');
    if (!raw) return { ...DEFAULT_STATE, set: { ...DEFAULT_STATE.set } };
    const parsed = JSON.parse(raw) as Partial<MorrowState>;
    return {
      courses: Array.isArray(parsed.courses) ? parsed.courses : [],
      events: Array.isArray(parsed.events) ? parsed.events : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      journal: Array.isArray(parsed.journal) ? parsed.journal : [],
      period: Array.isArray(parsed.period) ? parsed.period : [],
      set: {
        name: parsed.set?.name ?? '',
        dg: Number(parsed.set?.dg) > 0 ? Number(parsed.set?.dg) : 120,
        wg: Number(parsed.set?.wg) > 0 ? Number(parsed.set?.wg) : 600,
      },
      music: typeof parsed.music === 'string' ? parsed.music : '',
      layout: parsed.layout ?? null,
    };
  } catch {
    return { ...DEFAULT_STATE, set: { ...DEFAULT_STATE.set } };
  }
}

export function loadTimerState(): TimerState {
  try {
    const raw = localStorage.getItem('cozyT');
    if (!raw) return { ...DEFAULT_TIMER };
    const parsed = JSON.parse(raw) as Partial<TimerState>;
    return {
      run: Boolean(parsed.run),
      acc: Number(parsed.acc) || 0,
      st: Number(parsed.st) || 0,
      course: typeof parsed.course === 'string' ? parsed.course : '',
      desc: typeof parsed.desc === 'string' ? parsed.desc : '',
    };
  } catch {
    return { ...DEFAULT_TIMER };
  }
}

export function saveMorrowState(state: MorrowState): boolean {
  try {
    localStorage.setItem('cozy', JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function saveTimerState(timer: TimerState): boolean {
  try {
    localStorage.setItem('cozyT', JSON.stringify(timer));
    return true;
  } catch {
    return false;
  }
}

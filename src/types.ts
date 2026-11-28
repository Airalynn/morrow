export type TopicStatus = 'Not Started' | 'In Progress' | 'Completed' | 'Needs Review';

export type Priority = 'Low' | 'Medium' | 'High';

export type EventCategory =
  | 'Exam'
  | 'Quiz'
  | 'Assignment'
  | 'Project'
  | 'Presentation'
  | 'Study'
  | 'Personal'
  | 'Other';

export interface CourseTopic {
  id: string;
  ch?: string;
  title: string;
  notes?: string;
  s: TopicStatus;
}

export interface Course {
  id: string;
  name: string;
  desc?: string;
  color: string;
  icon?: string;
  cover?: string;
  u?: number;
  topics: CourseTopic[];
}

export interface CalendarEvent {
  id: string;
  title: string;
  desc?: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:MM
  cat: EventCategory;
  course?: string;
  pri?: Priority;
  done: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  due?: string; // YYYY-MM-DD
  time?: string; // HH:MM
  pri?: Priority;
  cat?: EventCategory;
  course?: string;
  done: boolean;
}

export interface StudySession {
  id: string;
  course?: string;
  desc?: string;
  date: string; // YYYY-MM-DD
  secs: number;
}

export interface JournalAttachment {
  n: string;
  d: string; // data URL
}

export interface JournalEntry {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  html: string;
  tags?: string[];
  imgs?: string[];
  files?: JournalAttachment[];
  mood?: string;
  course?: string;
  draft?: boolean;
  u?: number;
}

export interface PeriodEntry {
  id: string;
  start: string; // YYYY-MM-DD
  end?: string; // YYYY-MM-DD
}

export interface UserSettings {
  name: string;
  dg: number; // daily study goal in minutes
  wg: number; // weekly study goal in minutes
}

export type WidgetKey = 'timer' | 'today' | 'diary';

export interface WidgetPosition {
  x: number;
  y: number;
}

export type LayoutMap = Partial<Record<WidgetKey, WidgetPosition>> | null;

export interface MorrowState {
  courses: Course[];
  events: CalendarEvent[];
  tasks: TaskItem[];
  sessions: StudySession[];
  journal: JournalEntry[];
  period: PeriodEntry[];
  set: UserSettings;
  music: string;
  layout: LayoutMap;
}

export interface TimerState {
  run: boolean;
  acc: number; // accumulated seconds
  st: number; // start timestamp ms
  course: string;
  desc: string;
}

export type ActivePanel =
  | null
  | 'calendar'
  | 'journal'
  | 'personal'
  | 'study'
  | 'settings';

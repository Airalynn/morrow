import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  GraduationCap,
  Home,
  BarChart3,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  CalendarEvent,
  Course,
  CourseTopic,
  StudySession,
  TaskItem,
  TopicStatus,
} from '../types';
import {
  COURSE_COLORS,
  COURSE_ICONS,
  STATUSES,
  coursePct,
  dAgo,
  fm,
  iso,
  pd,
  td,
  uid,
} from '../utils/storage';

interface StudyHubDrawerProps {
  courses: Course[];
  events: CalendarEvent[];
  tasks: TaskItem[];
  sessions: StudySession[];
  dailyGoalMins: number;
  weeklyGoalMins: number;
  onAddDeadline: (title: string, date: string) => void;
  onToggleTask: (id: string) => void;
  onToggleEvent: (id: string) => void;
  onCreateCourse: (course: Course) => void;
  onUpdateCourse: (course: Course) => void;
  onDeleteCourse: (id: string) => void;
  onAddManualSession: () => void;
  onEditSession: (session: StudySession) => void;
  onDeleteSession: (id: string) => void;
  onClose: () => void;
  cloudUserLabel?: string | null;
}

type HubTab = 'today' | 'courses' | 'insights';

export const StudyHubDrawer: React.FC<StudyHubDrawerProps> = ({
  courses,
  events,
  tasks,
  sessions,
  dailyGoalMins,
  weeklyGoalMins,
  onAddDeadline,
  onToggleTask,
  onToggleEvent,
  onCreateCourse,
  onUpdateCourse,
  onDeleteCourse,
  onAddManualSession,
  onEditSession,
  onDeleteSession,
  onClose,
  cloudUserLabel,
}) => {
  const [tab, setTab] = useState<HubTab>('today');
  const [activeCourseId, setActiveCourseId] = useState<string | null>(null);

  // Today tab deadline quick-add
  const [dlTitle, setDlTitle] = useState('');
  const [dlDate, setDlDate] = useState(td());
  const [dlErr, setDlErr] = useState('');

  // Courses tab create form
  const [newCourseName, setNewCourseName] = useState('');
  const [newCourseDesc, setNewCourseDesc] = useState('');
  const [newCourseUnits, setNewCourseUnits] = useState(6);
  const [newCourseColor, setNewCourseColor] = useState(
    COURSE_COLORS[courses.length % COURSE_COLORS.length]
  );
  const [newCourseIcon, setNewCourseIcon] = useState('📚');
  const [courseErr, setCourseErr] = useState('');

  // Course detail edit / add topic
  const [editingCourse, setEditingCourse] = useState(false);
  const [ecName, setEcName] = useState('');
  const [ecDesc, setEcDesc] = useState('');
  const [ecColor, setEcColor] = useState('#9db38a');
  const [ecIcon, setEcIcon] = useState('📚');

  const [newTopicCh, setNewTopicCh] = useState('Unit 1');
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicNotes, setNewTopicNotes] = useState('');
  const [editingTopic, setEditingTopic] = useState<CourseTopic | null>(null);

  // Insights tab interactive states
  const [focusRange, setFocusRange] = useState<'week' | 'month'>('week');
  const [activeFocusBar, setActiveFocusBar] = useState<{
    date: string;
    secs: number;
    label: string;
  } | null>(null);
  const [selectedHeatCell, setSelectedHeatCell] = useState<{
    date: string;
    secs: number;
  } | null>(null);
  const [showMoreInsights, setShowMoreInsights] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const todayStr = td();
  const secsOn = (dateStr: string) =>
    sessions.filter((s) => s.date === dateStr).reduce((a, s) => a + s.secs, 0);
  const secsRange = (a: string, b: string) =>
    sessions
      .filter((s) => s.date >= a && s.date <= b)
      .reduce((sum, s) => sum + s.secs, 0);

  const todaySecs = secsOn(todayStr);
  const dueLimit = dAgo(-14);

  // Upcoming deadlines
  const dueSoon = [
    ...events
      .filter((e) => !e.done && e.date >= todayStr && e.date <= dueLimit)
      .map((e) => ({
        kind: 'event' as const,
        date: e.date,
        id: e.id,
        title: e.title,
        cat: e.cat,
        done: e.done,
      })),
    ...tasks
      .filter(
        (k) => !k.done && k.due && k.due >= todayStr && k.due <= dueLimit
      )
      .map((k) => ({
        kind: 'task' as const,
        date: k.due || todayStr,
        id: k.id,
        title: k.title,
        cat: k.cat || 'Task',
        done: k.done,
      })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  const activeTasks = tasks.filter(
    (k) => !k.done && (!k.due || k.due <= todayStr)
  );
  const todaySessions = sessions.filter((s) => s.date === todayStr);

  // ---- Course helpers ----
  const activeCourse = courses.find((c) => c.id === activeCourseId) || null;

  const handleCreateCourse = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newCourseName.trim();
    if (!name) {
      setCourseErr('Please enter a course name.');
      return;
    }
    const unitCount = Math.max(0, Math.min(60, Number(newCourseUnits) || 0));
    const created: Course = {
      id: uid(),
      name,
      desc: newCourseDesc.trim(),
      color: newCourseColor,
      icon: newCourseIcon,
      u: Date.now(),
      topics: Array.from({ length: unitCount }).map((_, i) => ({
        id: uid(),
        ch: 'Units',
        title: `Unit ${i + 1}`,
        notes: '',
        s: 'Not Started',
      })),
    };
    onCreateCourse(created);
    setNewCourseName('');
    setNewCourseDesc('');
    setCourseErr('');
    setNewCourseColor(COURSE_COLORS[(courses.length + 1) % COURSE_COLORS.length]);
  };

  const handleAddTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCourse || !newTopicTitle.trim()) return;
    const nextCourse: Course = {
      ...activeCourse,
      u: Date.now(),
      topics: [
        ...activeCourse.topics,
        {
          id: uid(),
          ch: newTopicCh.trim() || 'General',
          title: newTopicTitle.trim(),
          notes: newTopicNotes.trim(),
          s: 'Not Started',
        },
      ],
    };
    onUpdateCourse(nextCourse);
    setNewTopicTitle('');
    setNewTopicNotes('');
  };

  const handleTopicStatusChange = (topicId: string, status: TopicStatus) => {
    if (!activeCourse) return;
    onUpdateCourse({
      ...activeCourse,
      u: Date.now(),
      topics: activeCourse.topics.map((t) =>
        t.id === topicId ? { ...t, s: status } : t
      ),
    });
  };

  const handleDeleteTopic = (topicId: string) => {
    if (!activeCourse) return;
    onUpdateCourse({
      ...activeCourse,
      u: Date.now(),
      topics: activeCourse.topics.filter((t) => t.id !== topicId),
    });
  };

  const handleSaveTopicEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCourse || !editingTopic || !editingTopic.title.trim()) return;
    onUpdateCourse({
      ...activeCourse,
      u: Date.now(),
      topics: activeCourse.topics.map((t) =>
        t.id === editingTopic.id ? editingTopic : t
      ),
    });
    setEditingTopic(null);
  };

  // ---- Insights Tab calculations ----
  const weekSecs = secsRange(dAgo(6), todayStr);
  const lastWeekSecs = secsRange(dAgo(13), dAgo(7));
  const totalAllSecs = sessions.reduce((a, s) => a + s.secs, 0);
  const activeStudyDaysCount = new Set(sessions.map((s) => s.date)).size;
  const dailyAvgSecs = activeStudyDaysCount
    ? Math.round(totalAllSecs / activeStudyDaysCount)
    : 0;

  let streak = 0;
  for (let i = secsOn(todayStr) > 0 ? 0 : 1; secsOn(dAgo(i)) > 0; i++) {
    streak += 1;
  }

  const totalTopicsCompleted = courses.reduce(
    (sum, c) => sum + c.topics.filter((t) => t.s === 'Completed').length,
    0
  );
  const totalTopicsAll = courses.reduce((sum, c) => sum + c.topics.length, 0);

  // Topics/units finished in courses updated this week (approx real count)
  const unitsFinished = totalTopicsCompleted;

  // 12-week heatmap (84 days, aligned Monday -> Sunday across 12 columns!)
  const todayD = pd(todayStr);
  const todayMonIdx = (todayD.getDay() + 6) % 7; // Mon=0 .. Sun=6
  const totalHeatCols = 12;
  const mondayStart = new Date(todayD);
  mondayStart.setDate(
    todayD.getDate() - todayMonIdx - (totalHeatCols - 1) * 7
  );

  const heatColor = (secs: number) => {
    if (secs <= 0) return '#ebe5d8';
    const ratio = secs / (dailyGoalMins * 60);
    if (ratio < 0.3) return '#dce8c6';
    if (ratio < 0.65) return '#b6cf8e';
    if (ratio < 1.0) return '#82a653';
    return '#567532';
  };

  // Course breakdown
  const secsByCourse: Record<string, number> = {};
  sessions.forEach((s) => {
    const key = s.course || '';
    secsByCourse[key] = (secsByCourse[key] || 0) + s.secs;
  });
  const topCourseEntry = Object.entries(secsByCourse)
    .filter(([k]) => k !== '')
    .sort((a, b) => b[1] - a[1])[0];
  const topCourseObj = topCourseEntry
    ? courses.find((c) => c.id === topCourseEntry[0])
    : null;

  const weekDiffPct =
    lastWeekSecs > 0
      ? Math.round(((weekSecs - lastWeekSecs) / lastWeekSecs) * 100)
      : null;

  // Focus time bar graph data (7 days or 30 days)
  const focusDayCount = focusRange === 'week' ? 7 : 30;
  const focusDays = Array.from({ length: focusDayCount }).map((_, idx) => {
    const offset = focusDayCount - 1 - idx;
    const date = dAgo(offset);
    const dObj = pd(date);
    return {
      date,
      secs: secsOn(date),
      shortDay: dObj.toLocaleDateString('en-US', { weekday: 'short' }),
      dayNum: String(dObj.getDate()),
      fullLabel: dObj.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }),
    };
  });
  const focusRangeTotalSecs = focusDays.reduce((sum, x) => sum + x.secs, 0);
  const maxFocusSecs = Math.max(...focusDays.map((x) => x.secs), 1800);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#783246]/35 backdrop-blur-[5px]"
      role="dialog"
      aria-modal="true"
      aria-label="Study Hub"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[490px] h-full bg-[#fffcf4] border-l border-[#e6dcc0] shadow-2xl flex flex-col overflow-hidden text-[#4a3a36]"
      >
        {/* Drawer Header */}
        <div className="px-5 pt-4 pb-3 shrink-0">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <GraduationCap className="w-6 h-6 text-[#6f8a56] mt-1" />
              <h1 className="font-script text-[2.4rem] leading-none text-[#6f8a56] m-0">
                Study Hub
              </h1>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Study Hub"
              className="w-8 h-8 rounded-full bg-[#f3ead6] hover:bg-[#ffe1e7] text-[#4a3a36] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 text-[12.5px] text-[#8c746c] mt-1.5">
            {cloudUserLabel ? (
              <>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#e5f0d8] text-[#4c6738] font-bold">
                  ● Synced
                </span>
                <span className="truncate">Cloud synced · {cloudUserLabel}</span>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#f3ead6] text-[#4a3a36] font-bold">
                  ○ Local
                </span>
                <span>Saved on this browser</span>
              </>
            )}
          </div>

          {/* Horizontal Pill Tabs */}
          <div className="flex items-center gap-1 bg-[#f5ede0] border border-[#f0e2cc] rounded-full p-1 mt-3">
            {(
              [
                { id: 'today', label: 'Today', Icon: Home },
                { id: 'courses', label: 'Courses', Icon: BookOpen },
                { id: 'insights', label: 'Insights', Icon: BarChart3 },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id);
                  if (id !== 'courses') setActiveCourseId(null);
                }}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-full text-[13.5px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  tab === id
                    ? 'bg-[#ffc6d1] text-[#3d2b28] shadow-2xs'
                    : 'text-[#6d5953] hover:text-[#3d2b28]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 min-h-0 overflow-y-auto cozy-scroll px-5 pb-5 space-y-3.5">
          {/* ==================== TODAY TAB ==================== */}
          {tab === 'today' && (
            <>
              {/* Daily Study Overview */}
              <div className="rounded-2xl border border-[#f6cfd6] bg-[#fffdf7] p-4">
                <div className="flex items-center justify-between mb-1.5">
                  <h3 className="font-serif-italic text-[16px] font-bold text-[#4a3a36]">
                    Today&apos;s study
                  </h3>
                  <span className="text-[13.5px] font-bold text-[#6f8a56] tabular-nums">
                    {fm(todaySecs)} / {dailyGoalMins}m
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-[#f6e6ea] overflow-hidden my-2">
                  <div
                    className="h-full bg-[#7e9a68] rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(
                        100,
                        (todaySecs / (dailyGoalMins * 60)) * 100
                      )}%`,
                    }}
                  />
                </div>
                <div className="text-[12.5px] text-[#8c746c]">
                  {activeTasks.length} task
                  {activeTasks.length === 1 ? '' : 's'} remaining today ·{' '}
                  {todaySessions.length} session
                  {todaySessions.length === 1 ? '' : 's'} logged
                </div>
              </div>

              {/* Upcoming Deadlines */}
              <div className="rounded-2xl border border-[#f6cfd6] bg-[#fffdf7] p-4">
                <h3 className="font-serif-italic text-[16px] font-bold text-[#4a3a36] mb-2.5">
                  Due soon
                </h3>
                {dueSoon.length === 0 ? (
                  <p className="text-[13.5px] text-[#8c746c] mb-3">
                    Nothing due in the next 2 weeks.
                  </p>
                ) : (
                  <div className="space-y-2 mb-3">
                    {dueSoon.slice(0, 6).map((item) => (
                      <div
                        key={`${item.kind}-${item.id}`}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#fff3ea]/70 border border-[#f6cfd6] text-[13.5px]"
                      >
                        <input
                          type="checkbox"
                          checked={item.done}
                          onChange={() =>
                            item.kind === 'event'
                              ? onToggleEvent(item.id)
                              : onToggleTask(item.id)
                          }
                          className="w-4 h-4 accent-[#7e9a68] cursor-pointer"
                        />
                        <span className="flex-1 truncate font-semibold">
                          {item.title}
                        </span>
                        <span className="text-[12px] text-[#8c746c] tabular-nums shrink-0">
                          {item.date}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!dlTitle.trim() || !dlDate) {
                      setDlErr('Enter a deadline title and date.');
                      return;
                    }
                    onAddDeadline(dlTitle.trim(), dlDate);
                    setDlTitle('');
                    setDlErr('');
                  }}
                  className="space-y-2.5"
                >
                  <input
                    type="text"
                    value={dlTitle}
                    onChange={(e) => {
                      setDlTitle(e.target.value);
                      setDlErr('');
                    }}
                    placeholder="Add a deadline…"
                    className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-[13.5px] focus:outline-none focus:border-[#9db38a]"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'Today', offset: 0 },
                      { label: 'Tomorrow', offset: 1 },
                      { label: '+3 days', offset: 3 },
                      { label: '+1 week', offset: 7 },
                    ].map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => {
                          const d = new Date();
                          d.setDate(d.getDate() + chip.offset);
                          setDlDate(iso(d));
                        }}
                        className="px-3 py-1 rounded-full border border-[#f6cfd6] bg-white hover:bg-[#ffe1e7] text-[12px] font-semibold cursor-pointer"
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      value={dlDate}
                      onChange={(e) => setDlDate(e.target.value)}
                      className="flex-1 rounded-xl border border-[#f6cfd6] bg-white px-3 py-1.5 text-[13.5px] focus:outline-none focus:border-[#9db38a]"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-full bg-[#a9bf72] hover:bg-[#97ae60] text-[#2f3e1b] text-[13.5px] font-extrabold cursor-pointer"
                    >
                      + Add
                    </button>
                  </div>
                  {dlErr && (
                    <p className="text-[12.5px] text-[#c0564b] font-semibold">
                      {dlErr}
                    </p>
                  )}
                </form>
              </div>

              {/* Tasks & Reminders */}
              <div className="rounded-2xl border border-[#f6cfd6] bg-[#fffdf7] p-4">
                <h3 className="font-serif-italic text-[16px] font-bold text-[#4a3a36] mb-2.5">
                  Tasks &amp; reminders
                </h3>
                {activeTasks.length === 0 ? (
                  <p className="text-[13.5px] text-[#8c746c]">All clear ♡</p>
                ) : (
                  <div className="space-y-2">
                    {activeTasks.slice(0, 6).map((tk) => (
                      <label
                        key={tk.id}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#fff3ea]/60 text-[13.5px] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={tk.done}
                          onChange={() => onToggleTask(tk.id)}
                          className="w-4 h-4 accent-[#7e9a68]"
                        />
                        <span className="flex-1 truncate font-semibold">
                          {tk.title}
                        </span>
                        {tk.time && (
                          <span className="text-[12px] text-[#8c746c] tabular-nums">
                            {tk.time}
                          </span>
                        )}
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* Course Progress Snapshot */}
              {courses.length > 0 && (
                <div className="rounded-2xl border border-[#f6cfd6] bg-[#fffdf7] p-4">
                  <h3 className="font-serif-italic text-[16px] font-bold text-[#4a3a36] mb-2.5">
                    Course progress
                  </h3>
                  <div className="space-y-2.5">
                    {courses.slice(0, 4).map((c) => {
                      const p = coursePct(c);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setTab('courses');
                            setActiveCourseId(c.id);
                          }}
                          className="w-full text-left cursor-pointer group"
                        >
                          <div className="flex items-center justify-between text-[13.5px] mb-1">
                            <span className="font-bold group-hover:text-[#6f8a56] truncate">
                              {c.icon} {c.name}
                            </span>
                            <span className="text-[12.5px] text-[#8c746c] tabular-nums">
                              {p}%
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-[#f6e6ea] overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${p}%`,
                                backgroundColor: c.color,
                              }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {/* ==================== COURSES TAB ==================== */}
          {tab === 'courses' && !activeCourse && (
            <>
              <form
                onSubmit={handleCreateCourse}
                className="rounded-2xl border border-[#f6cfd6] bg-[#fffdf7] p-4 space-y-3"
              >
                <h3 className="font-serif-italic text-[16px] font-bold text-[#4a3a36]">
                  ✦ {courses.length ? 'New course' : 'Add your first course'}
                </h3>

                <div>
                  <label className="block text-[12.5px] font-bold text-[#8c746c] mb-1">
                    Course name
                  </label>
                  <input
                    type="text"
                    value={newCourseName}
                    onChange={(e) => {
                      setNewCourseName(e.target.value);
                      setCourseErr('');
                    }}
                    placeholder="e.g. Biology 101"
                    className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-[13.5px] focus:outline-none focus:border-[#9db38a]"
                  />
                </div>

                <div>
                  <label className="block text-[12.5px] font-bold text-[#8c746c] mb-1">
                    Description (optional)
                  </label>
                  <input
                    type="text"
                    value={newCourseDesc}
                    onChange={(e) => setNewCourseDesc(e.target.value)}
                    placeholder="Instructor, schedule, or focus..."
                    className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-[13.5px] focus:outline-none focus:border-[#9db38a]"
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="block text-[12.5px] font-bold text-[#8c746c] mb-1">
                      Color
                    </span>
                    <div className="flex gap-1.5">
                      {COURSE_COLORS.map((col) => (
                        <button
                          key={col}
                          type="button"
                          onClick={() => setNewCourseColor(col)}
                          style={{ backgroundColor: col }}
                          aria-label={`Color ${col}`}
                          className={`w-5 h-5 rounded-full cursor-pointer ${
                            newCourseColor === col
                              ? 'ring-2 ring-offset-1 ring-[#4a3a36]'
                              : ''
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block text-[12.5px] font-bold text-[#8c746c] mb-1">
                      Icon
                    </span>
                    <select
                      value={newCourseIcon}
                      onChange={(e) => setNewCourseIcon(e.target.value)}
                      className="rounded-xl border border-[#f6cfd6] bg-white px-2.5 py-1.5 text-[13.5px]"
                    >
                      {COURSE_ICONS.map((ic) => (
                        <option key={ic} value={ic}>
                          {ic}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <span className="block text-[12.5px] font-bold text-[#8c746c] mb-1">
                    Initial units
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setNewCourseUnits((u) => Math.max(0, u - 1))
                      }
                      className="w-8 h-8 rounded-full border border-[#f6cfd6] bg-white text-[14px] font-bold cursor-pointer"
                    >
                      –
                    </button>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={newCourseUnits}
                      onChange={(e) =>
                        setNewCourseUnits(
                          Math.max(0, Math.min(60, Number(e.target.value) || 0))
                        )
                      }
                      className="w-16 text-center rounded-xl border border-[#f6cfd6] bg-white py-1.5 text-[13.5px] tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setNewCourseUnits((u) => Math.min(60, u + 1))
                      }
                      className="w-8 h-8 rounded-full border border-[#f6cfd6] bg-white text-[14px] font-bold cursor-pointer"
                    >
                      +
                    </button>
                    <span className="text-[12.5px] text-[#8c746c]">
                      units with notes &amp; status
                    </span>
                  </div>
                </div>

                {courseErr && (
                  <p className="text-[12.5px] text-[#c0564b] font-semibold">
                    {courseErr}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full rounded-full bg-[#a9bf72] hover:bg-[#97ae60] text-[#2f3e1b] py-2 text-[13.5px] font-extrabold cursor-pointer"
                >
                  + Create course
                </button>
              </form>

              {/* Course List */}
              <div className="space-y-2.5">
                {courses.map((c) => {
                  const p = coursePct(c);
                  return (
                    <div
                      key={c.id}
                      onClick={() => {
                        setActiveCourseId(c.id);
                        setEditingCourse(false);
                      }}
                      style={{ borderLeft: `6px solid ${c.color}` }}
                      className="rounded-2xl border border-[#f6cfd6] bg-[#fffdf7] hover:bg-[#fff6f8] p-4 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-extrabold text-[15.5px] text-[#3d2b28] truncate">
                          {c.icon} {c.name}
                        </span>
                        <span className="text-[12.5px] font-bold text-[#8c746c] tabular-nums shrink-0">
                          {p}% · {c.topics.length} units
                        </span>
                      </div>
                      {c.desc && (
                        <p className="text-[13px] text-[#8c746c] truncate mb-2">
                          {c.desc}
                        </p>
                      )}
                      <div className="h-2 rounded-full bg-[#f6e6ea] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${p}%`, backgroundColor: c.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* ==================== COURSE DETAIL VIEW ==================== */}
          {tab === 'courses' && activeCourse && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setActiveCourseId(null)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#f6cfd6] bg-white text-[13px] font-bold cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Courses
                </button>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEcName(activeCourse.name);
                      setEcDesc(activeCourse.desc || '');
                      setEcColor(activeCourse.color);
                      setEcIcon(activeCourse.icon || '📚');
                      setEditingCourse((v) => !v);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#f6cfd6] bg-white text-[12.5px] font-bold cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteCourse(activeCourse.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#fde0e6] text-[#b8415f] text-[12.5px] font-bold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>

              {editingCourse && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!ecName.trim()) return;
                    onUpdateCourse({
                      ...activeCourse,
                      name: ecName.trim(),
                      desc: ecDesc.trim(),
                      color: ecColor,
                      icon: ecIcon,
                      u: Date.now(),
                    });
                    setEditingCourse(false);
                  }}
                  className="rounded-2xl border border-[#f4a9b8] bg-[#fffdf7] p-3.5 space-y-2.5"
                >
                  <input
                    type="text"
                    value={ecName}
                    onChange={(e) => setEcName(e.target.value)}
                    placeholder="Course name"
                    className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-[13.5px] font-bold"
                  />
                  <input
                    type="text"
                    value={ecDesc}
                    onChange={(e) => setEcDesc(e.target.value)}
                    placeholder="Description"
                    className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-[13.5px]"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex gap-1.5">
                      {COURSE_COLORS.map((col) => (
                        <button
                          key={col}
                          type="button"
                          onClick={() => setEcColor(col)}
                          style={{ backgroundColor: col }}
                          className={`w-5 h-5 rounded-full cursor-pointer ${
                            ecColor === col
                              ? 'ring-2 ring-offset-1 ring-[#4a3a36]'
                              : ''
                          }`}
                        />
                      ))}
                    </div>
                    <select
                      value={ecIcon}
                      onChange={(e) => setEcIcon(e.target.value)}
                      className="rounded-lg border border-[#f6cfd6] bg-white px-2.5 py-1.5 text-[13.5px]"
                    >
                      {COURSE_ICONS.map((ic) => (
                        <option key={ic} value={ic}>
                          {ic}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 rounded-full bg-[#7e9a68] text-white text-[13px] font-bold cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                </form>
              )}

              {/* Course Summary Card */}
              <div
                style={{ borderLeft: `6px solid ${activeCourse.color}` }}
                className="rounded-2xl border border-[#f6cfd6] bg-[#fffdf7] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[18px] font-extrabold text-[#3d2b28]">
                    {activeCourse.icon} {activeCourse.name}
                  </h2>
                  <span className="text-[14px] font-extrabold text-[#6f8a56] tabular-nums">
                    {coursePct(activeCourse)}%
                  </span>
                </div>
                {activeCourse.desc && (
                  <p className="text-[13.5px] text-[#8c746c] mt-1">
                    {activeCourse.desc}
                  </p>
                )}
                <div className="h-2.5 rounded-full bg-[#f6e6ea] overflow-hidden mt-2.5">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${coursePct(activeCourse)}%`,
                      backgroundColor: activeCourse.color,
                    }}
                  />
                </div>
              </div>

              {/* Add Topic / Chapter Form */}
              <form
                onSubmit={handleAddTopic}
                className="rounded-2xl border border-[#f6cfd6] bg-[#fffdf7] p-3.5 space-y-2.5"
              >
                <div className="text-[13.5px] font-extrabold text-[#4a3a36]">
                  + Add unit / topic
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={newTopicCh}
                    onChange={(e) => setNewTopicCh(e.target.value)}
                    placeholder="Unit / Ch."
                    className="rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-[13.5px]"
                  />
                  <input
                    type="text"
                    value={newTopicTitle}
                    onChange={(e) => setNewTopicTitle(e.target.value)}
                    placeholder="Topic title..."
                    className="col-span-2 rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-[13.5px]"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newTopicNotes}
                    onChange={(e) => setNewTopicNotes(e.target.value)}
                    placeholder="Notes (optional)"
                    className="flex-1 rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-[13.5px]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-full bg-[#a9bf72] text-[#2f3e1b] text-[13.5px] font-extrabold cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </form>

              {/* Topics List */}
              <div className="space-y-2">
                {activeCourse.topics.length === 0 ? (
                  <p className="text-[13.5px] text-[#8c746c] text-center py-6">
                    No units or topics yet. Add one above.
                  </p>
                ) : (
                  activeCourse.topics.map((topic) => (
                    <div
                      key={topic.id}
                      className="rounded-xl border border-[#f6cfd6] bg-[#fffdf7] p-3 text-[13.5px]"
                    >
                      {editingTopic?.id === topic.id ? (
                        <form onSubmit={handleSaveTopicEdit} className="space-y-2">
                          <div className="grid grid-cols-3 gap-1.5">
                            <input
                              type="text"
                              value={editingTopic.ch || ''}
                              onChange={(e) =>
                                setEditingTopic({
                                  ...editingTopic,
                                  ch: e.target.value,
                                })
                              }
                              placeholder="Chapter"
                              className="rounded-lg border border-[#f6cfd6] bg-white px-2.5 py-1.5 text-[13px]"
                            />
                            <input
                              type="text"
                              value={editingTopic.title}
                              onChange={(e) =>
                                setEditingTopic({
                                  ...editingTopic,
                                  title: e.target.value,
                                })
                              }
                              className="col-span-2 rounded-lg border border-[#f6cfd6] bg-white px-2.5 py-1.5 text-[13px] font-bold"
                            />
                          </div>
                          <input
                            type="text"
                            value={editingTopic.notes || ''}
                            onChange={(e) =>
                              setEditingTopic({
                                ...editingTopic,
                                notes: e.target.value,
                              })
                            }
                            placeholder="Notes"
                            className="w-full rounded-lg border border-[#f6cfd6] bg-white px-2.5 py-1.5 text-[13px]"
                          />
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingTopic(null)}
                              className="px-3 py-1 rounded-full border border-[#f6cfd6] text-[12.5px] cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              className="px-3.5 py-1 rounded-full bg-[#7e9a68] text-white text-[12.5px] font-bold cursor-pointer"
                            >
                              Save
                            </button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              {topic.ch && (
                                <span className="text-[12px] font-bold text-[#8c746c] mr-1.5">
                                  {topic.ch} ·
                                </span>
                              )}
                              <span className="text-[14px] font-bold text-[#3d2b28]">
                                {topic.title}
                              </span>
                              {topic.notes && (
                                <p className="text-[12.5px] text-[#8c746c] mt-0.5">
                                  {topic.notes}
                                </p>
                              )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => setEditingTopic(topic)}
                                aria-label="Edit topic"
                                className="p-1 text-[#8c746c] hover:text-[#3d2b28] cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTopic(topic.id)}
                                aria-label="Delete topic"
                                className="p-1 text-[#8c746c] hover:text-[#c0564b] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="mt-2">
                            <select
                              value={topic.s}
                              onChange={(e) =>
                                handleTopicStatusChange(
                                  topic.id,
                                  e.target.value as TopicStatus
                                )
                              }
                              aria-label="Topic status"
                              className={`rounded-full border px-3 py-1 text-[12.5px] font-bold cursor-pointer focus:outline-none ${
                                topic.s === 'Completed'
                                  ? 'bg-[#e9efdc] border-[#9bb07c] text-[#3d4f22]'
                                  : topic.s === 'Needs Review'
                                  ? 'bg-[#fde0e6] border-[#f4a9b8] text-[#b03358]'
                                  : topic.s === 'In Progress'
                                  ? 'bg-[#fff4d6] border-[#e6cfa0] text-[#7a5b21]'
                                  : 'bg-white border-[#f6cfd6] text-[#8c746c]'
                              }`}
                            >
                              {STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </div>
                        </>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ==================== INSIGHTS TAB (Compact Reference Layout) ==================== */}
          {tab === 'insights' && (
            <div className="space-y-3">
              {/* A. Weekly Summary Card */}
              <div className="rounded-2xl border border-[#f6cfd6] bg-[#fffdf7] px-4 py-3">
                <div className="flex items-center gap-1.5 text-[14px] font-serif-italic font-bold text-[#b03358] mb-0.5">
                  <span>✦</span>
                  <span>Weekly summary</span>
                </div>
                <p className="text-[14px] text-[#4a3a36] m-0">
                  This week:{' '}
                  <strong className="tabular-nums">{fm(weekSecs)}</strong> of
                  focus,{' '}
                  <strong className="tabular-nums">{unitsFinished}</strong>{' '}
                  {unitsFinished === 1 ? 'unit' : 'units'} finished.
                </p>
              </div>

              {/* B. Three Compact Statistics Cards (Horizontal Row) */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-2xl border border-[#f6cfd6] bg-[#fffdf7] p-3">
                  <div className="flex items-center gap-1 text-[12px] font-semibold text-[#8c746c]">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Today</span>
                  </div>
                  <div className="font-serif-display text-[22px] font-bold text-[#3d2b28] mt-1 tabular-nums leading-tight">
                    {fm(todaySecs)}
                  </div>
                  <div className="text-[11.5px] text-[#9a8279] mt-0.5 tabular-nums">
                    goal {dailyGoalMins}m
                  </div>
                </div>

                <div className="rounded-2xl border border-[#f6cfd6] bg-[#fffdf7] p-3">
                  <div className="flex items-center gap-1 text-[12px] font-semibold text-[#8c746c]">
                    <CalendarIcon className="w-3.5 h-3.5" />
                    <span>This week</span>
                  </div>
                  <div className="font-serif-display text-[22px] font-bold text-[#3d2b28] mt-1 tabular-nums leading-tight">
                    {fm(weekSecs)}
                  </div>
                  <div className="text-[11.5px] text-[#9a8279] mt-0.5 truncate">
                    {weekDiffPct !== null
                      ? `${weekDiffPct >= 0 ? '+' : ''}${weekDiffPct}% vs last wk`
                      : 'No data last week'}
                  </div>
                </div>

                <div className="rounded-2xl border border-[#f6cfd6] bg-[#fffdf7] p-3">
                  <div className="flex items-center gap-1 text-[12px] font-semibold text-[#8c746c]">
                    <Flame className="w-3.5 h-3.5" />
                    <span>Streak</span>
                  </div>
                  <div className="font-serif-display text-[22px] font-bold text-[#3d2b28] mt-1 tabular-nums leading-tight">
                    {streak}{' '}
                    <span className="text-[13px] font-clean font-semibold">
                      {streak === 1 ? 'day' : 'days'}
                    </span>
                  </div>
                  <div className="text-[11.5px] text-[#9a8279] mt-0.5">
                    consecutive days
                  </div>
                </div>
              </div>

              {/* B2. Focus Time Bar Graph (Weekly / Monthly) */}
              <div className="rounded-2xl border border-[#f6cfd6] bg-[#fffdf7] p-3.5">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <BarChart3 className="w-4 h-4 text-[#6f8a56]" />
                    <h3 className="font-serif-italic text-[16px] font-bold text-[#3d2b28] m-0">
                      Focus time
                    </h3>
                  </div>

                  <div className="inline-flex items-center bg-[#f5ede0] border border-[#f0e2cc] rounded-full p-0.5">
                    {(['week', 'month'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          setFocusRange(r);
                          setActiveFocusBar(null);
                        }}
                        className={`px-3 py-1 rounded-full text-[12px] font-bold capitalize transition-colors cursor-pointer ${
                          focusRange === r
                            ? 'bg-[#ffc6d1] text-[#3d2b28]'
                            : 'text-[#6d5953] hover:text-[#3d2b28]'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between text-[12.5px] text-[#8c746c] mb-2">
                  <span className="tabular-nums font-semibold text-[#4a3a36]">
                    {activeFocusBar
                      ? `${activeFocusBar.label}: ${fm(activeFocusBar.secs)}`
                      : `${focusRange === 'week' ? 'Last 7 days' : 'Last 30 days'}: ${fm(
                          focusRangeTotalSecs
                        )}`}
                  </span>
                  <span className="text-[12px] text-[#9a8279] tabular-nums">
                    peak {fm(Math.max(...focusDays.map((x) => x.secs), 0))}
                  </span>
                </div>

                {/* Compact Bar Chart */}
                <div
                  className="relative h-[96px] flex items-end pt-2 border-b border-[#f1dde2]"
                  onMouseLeave={() => setActiveFocusBar(null)}
                >
                  {/* Subtle horizontal reference lines */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 top-1/2 border-t border-dashed border-[#f5e3e7] pointer-events-none"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 top-2 border-t border-dashed border-[#f5e3e7] pointer-events-none"
                  />

                  <div
                    className={`relative z-10 w-full h-full flex items-end ${
                      focusRange === 'week' ? 'gap-2' : 'gap-[3px]'
                    }`}
                  >
                    {focusDays.map((day) => {
                      const ratio = day.secs > 0 ? day.secs / maxFocusSecs : 0;
                      const heightPct =
                        day.secs > 0 ? Math.max(8, Math.round(ratio * 100)) : 0;
                      const isSelected = activeFocusBar?.date === day.date;
                      const isToday = day.date === todayStr;

                      return (
                        <button
                          key={day.date}
                          type="button"
                          onMouseEnter={() =>
                            setActiveFocusBar({
                              date: day.date,
                              secs: day.secs,
                              label: day.fullLabel,
                            })
                          }
                          onFocus={() =>
                            setActiveFocusBar({
                              date: day.date,
                              secs: day.secs,
                              label: day.fullLabel,
                            })
                          }
                          onClick={() =>
                            setActiveFocusBar({
                              date: day.date,
                              secs: day.secs,
                              label: day.fullLabel,
                            })
                          }
                          title={`${day.fullLabel}: ${fm(day.secs)}`}
                          aria-label={`${day.fullLabel}: ${fm(day.secs)}`}
                          className="flex-1 h-full flex items-end justify-center group cursor-pointer bg-transparent border-0 p-0 focus:outline-none"
                        >
                          <span
                            style={{
                              height: day.secs > 0 ? `${heightPct}%` : '4px',
                            }}
                            className={`w-full transition-all duration-200 ${
                              focusRange === 'week'
                                ? 'rounded-t-[6px]'
                                : 'rounded-t-[3px]'
                            } ${
                              day.secs <= 0
                                ? 'bg-[#f4e4e8] group-hover:bg-[#f4c6d0]'
                                : isSelected
                                ? 'bg-[#5f8049] ring-1 ring-[#f4a9b8]'
                                : isToday
                                ? 'bg-[#7e9a68] group-hover:bg-[#5f8049]'
                                : 'bg-[#a6c18f] group-hover:bg-[#7e9a68]'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* X-axis Day Labels */}
                {focusRange === 'week' ? (
                  <div className="grid grid-cols-7 gap-2 mt-1.5 text-center">
                    {focusDays.map((day) => (
                      <span
                        key={day.date}
                        className={`text-[12px] tabular-nums ${
                          day.date === todayStr
                            ? 'font-extrabold text-[#b03358]'
                            : 'text-[#8c746c]'
                        }`}
                      >
                        {day.shortDay}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center justify-between mt-1.5 text-[12px] text-[#8c746c] tabular-nums">
                    <span>{focusDays[0]?.fullLabel.replace(/^[A-Za-z]+,\s*/, '')}</span>
                    <span>{focusDays[14]?.fullLabel.replace(/^[A-Za-z]+,\s*/, '')}</span>
                    <span className="font-bold text-[#b03358]">Today</span>
                  </div>
                )}
              </div>

              {/* C. Study Activity Heatmap (Last 12 weeks, compact) */}
              <div className="rounded-2xl border border-[#f6cfd6] bg-[#fffdf7] p-3.5">
                <div className="flex items-baseline justify-between mb-2.5">
                  <div className="flex items-center gap-2">
                    <CalendarIcon className="w-4 h-4 text-[#6f8a56]" />
                    <h3 className="font-serif-italic text-[16px] font-bold text-[#3d2b28] m-0">
                      Study heatmap
                    </h3>
                    <span className="text-[12.5px] text-[#8c746c]">
                      last 12 weeks
                    </span>
                  </div>
                </div>

                <div className="flex items-stretch gap-2">
                  {/* Weekday labels */}
                  <div className="grid grid-rows-7 gap-[4px] text-[12px] font-semibold text-[#8c746c] shrink-0">
                    <span className="flex items-center leading-none">Mon</span>
                    <span />
                    <span className="flex items-center leading-none">Wed</span>
                    <span />
                    <span className="flex items-center leading-none">Fri</span>
                    <span />
                    <span className="flex items-center leading-none">Sun</span>
                  </div>

                  {/* 12x7 square grid */}
                  <div className="flex-1 grid grid-cols-12 gap-[4px]">
                    {Array.from({ length: 7 }).map((_, row) =>
                      Array.from({ length: totalHeatCols }).map((__, col) => {
                        const cellDate = new Date(mondayStart);
                        cellDate.setDate(mondayStart.getDate() + col * 7 + row);
                        const k = iso(cellDate);
                        const isFuture = k > todayStr;
                        if (isFuture) {
                          return (
                            <div key={`${row}-${col}`} className="aspect-square" />
                          );
                        }
                        const secs = secsOn(k);
                        return (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setSelectedHeatCell({ date: k, secs })}
                            title={`${k}: ${fm(secs)}`}
                            style={{ backgroundColor: heatColor(secs) }}
                            className="aspect-square w-full rounded-[4px] border-0 p-0 cursor-pointer hover:ring-1 hover:ring-[#4a3a36]"
                          />
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Selected square info + Less -> More legend */}
                <div className="flex items-center justify-between mt-2.5 text-[12px] text-[#8c746c]">
                  <span className="tabular-nums">
                    {selectedHeatCell
                      ? `${selectedHeatCell.date}: ${fm(selectedHeatCell.secs)}`
                      : 'Tap a day for duration'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span>Less</span>
                    {[
                      '#ebe5d8',
                      '#dce8c6',
                      '#b6cf8e',
                      '#82a653',
                      '#567532',
                    ].map((bg) => (
                      <span
                        key={bg}
                        style={{ backgroundColor: bg }}
                        className="w-3 h-3 rounded-full inline-block"
                      />
                    ))}
                    <span>More</span>
                  </div>
                </div>
              </div>

              {/* D. Additional Compact Insights & Sessions */}
              <div className="rounded-2xl border border-[#f6cfd6] bg-[#fffdf7] p-3.5">
                <div className="grid grid-cols-2 gap-2 text-[13px] mb-2.5">
                  <div className="rounded-xl bg-[#fff3ea]/60 px-3 py-2">
                    <div className="text-[12px] text-[#8c746c]">Total study</div>
                    <div className="text-[14px] font-bold text-[#3d2b28] tabular-nums">
                      {fm(totalAllSecs)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#fff3ea]/60 px-3 py-2">
                    <div className="text-[12px] text-[#8c746c]">Daily avg</div>
                    <div className="text-[14px] font-bold text-[#3d2b28] tabular-nums">
                      {fm(dailyAvgSecs)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#fff3ea]/60 px-3 py-2">
                    <div className="text-[12px] text-[#8c746c]">
                      Most studied
                    </div>
                    <div className="text-[14px] font-bold text-[#3d2b28] truncate">
                      {topCourseObj ? topCourseObj.name : '—'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#fff3ea]/60 px-3 py-2">
                    <div className="text-[12px] text-[#8c746c]">
                      Weekly goal
                    </div>
                    <div className="text-[14px] font-bold text-[#3d2b28] tabular-nums">
                      {Math.min(
                        100,
                        Math.round((weekSecs / (weeklyGoalMins * 60)) * 100)
                      )}
                      % ({fm(weekSecs)}/{weeklyGoalMins}m)
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#f6e8eb]">
                  <button
                    type="button"
                    onClick={() => setShowMoreInsights((v) => !v)}
                    className="inline-flex items-center gap-1 text-[12.5px] font-bold text-[#6f8a56] cursor-pointer"
                  >
                    {showMoreInsights ? (
                      <>
                        <ChevronUp className="w-4 h-4" />
                        Hide breakdown &amp; sessions
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-4 h-4" />
                        Show course breakdown &amp; sessions ({sessions.length})
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onAddManualSession}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#e9efdc] text-[#3d4f22] text-[12.5px] font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Manual
                  </button>
                </div>

                {showMoreInsights && (
                  <div className="mt-3 space-y-3 pt-2.5 border-t border-[#f6e8eb]">
                    {/* Topics completed summary */}
                    <div className="text-[12.5px] text-[#6d5953]">
                      Topics completed:{' '}
                      <strong className="tabular-nums">
                        {totalTopicsCompleted}/{totalTopicsAll}
                      </strong>
                    </div>

                    {/* By course */}
                    {Object.keys(secsByCourse).length > 0 && (
                      <div className="space-y-2">
                        <div className="text-[12.5px] font-extrabold text-[#8c746c]">
                          Study time by course
                        </div>
                        {Object.entries(secsByCourse)
                          .sort((a, b) => b[1] - a[1])
                          .map(([cId, s]) => {
                            const cObj = courses.find((c) => c.id === cId);
                            const maxSecs = Math.max(
                              ...Object.values(secsByCourse),
                              1
                            );
                            return (
                              <div key={cId || 'none'} className="text-[12.5px]">
                                <div className="flex justify-between mb-1">
                                  <span className="font-semibold truncate">
                                    {cObj ? cObj.name : 'No course'}
                                  </span>
                                  <span className="text-[#8c746c] tabular-nums">
                                    {fm(s)}
                                  </span>
                                </div>
                                <div className="h-2 rounded-full bg-[#f6e6ea] overflow-hidden">
                                  <div
                                    className="h-full rounded-full"
                                    style={{
                                      width: `${(s / maxSecs) * 100}%`,
                                      backgroundColor:
                                        cObj?.color || '#9db38a',
                                    }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    )}

                    {/* Recent sessions */}
                    <div className="space-y-2">
                      <div className="text-[12.5px] font-extrabold text-[#8c746c]">
                        Recent sessions
                      </div>
                      {sessions.length === 0 ? (
                        <p className="text-[12.5px] text-[#9a8279]">
                          No sessions recorded yet.
                        </p>
                      ) : (
                        [...sessions]
                          .reverse()
                          .slice(0, 12)
                          .map((s) => {
                            const cObj = courses.find((c) => c.id === s.course);
                            return (
                              <div
                                key={s.id}
                                style={{
                                  borderLeft: `4px solid ${
                                    cObj?.color || '#9db38a'
                                  }`,
                                }}
                                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-r-lg bg-[#fff3ea]/60 text-[12.5px]"
                              >
                                <div className="min-w-0 flex-1 truncate">
                                  <strong className="tabular-nums">
                                    {fm(s.secs)}
                                  </strong>{' '}
                                  <span className="text-[#8c746c]">
                                    · {s.date} ·{' '}
                                    {cObj ? cObj.name : 'No course'}
                                    {s.desc ? ` · ${s.desc}` : ''}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => onEditSession(s)}
                                    aria-label="Edit session"
                                    className="p-1 text-[#8c746c] hover:text-[#3d2b28] cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDeleteSession(s.id)}
                                    aria-label="Delete session"
                                    className="p-1 text-[#8c746c] hover:text-[#c0564b] cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};

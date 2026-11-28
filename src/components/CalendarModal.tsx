import React, { useEffect, useState } from 'react';
import {
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Plus,
  Square,
  X,
} from 'lucide-react';
import { CalendarEvent, Course, StudySession, TaskItem } from '../types';
import { CATEGORY_COLORS, fm, iso, pd, td } from '../utils/storage';

interface CalendarModalProps {
  events: CalendarEvent[];
  tasks: TaskItem[];
  courses: Course[];
  sessions: StudySession[];
  onClose: () => void;
  onAddEventAt: (date: string) => void;
  onEditEvent: (ev: CalendarEvent) => void;
  onToggleEvent: (id: string) => void;
  onEditTask: (task: TaskItem) => void;
  onToggleTask: (id: string) => void;
}

type CalMode = 'month' | 'week' | 'day' | 'list';

type CalendarEntry =
  | { kind: 'event'; date: string; time: string; done: boolean; item: CalendarEvent }
  | { kind: 'task'; date: string; time: string; done: boolean; item: TaskItem };

export const CalendarModal: React.FC<CalendarModalProps> = ({
  events,
  tasks,
  courses,
  sessions,
  onClose,
  onAddEventAt,
  onEditEvent,
  onToggleEvent,
  onEditTask,
  onToggleTask,
}) => {
  const [mode, setMode] = useState<CalMode>('month');
  const [cursor, setCursor] = useState<string>(td());

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const d = pd(cursor);
  const todayStr = td();
  const monthName = d.toLocaleDateString('en-US', { month: 'long' });
  const year = d.getFullYear();

  const secsOn = (dateStr: string) =>
    sessions.filter((s) => s.date === dateStr).reduce((acc, s) => acc + s.secs, 0);

  const getCourse = (id?: string) => courses.find((c) => c.id === id);

  const eventColor = (ev: CalendarEvent) => {
    const c = getCourse(ev.course);
    return c?.color || CATEGORY_COLORS[ev.cat] || '#7d9a68';
  };

  const taskColor = (tk: TaskItem) => {
    const c = getCourse(tk.course);
    if (c?.color) return c.color;
    if (tk.pri === 'High') return '#c9726a';
    if (tk.pri === 'Low') return '#9db38a';
    return '#e59aac';
  };

  const getEntriesForDate = (dateStr: string): CalendarEntry[] => {
    const dayEvents: CalendarEntry[] = events
      .filter((e) => e.date === dateStr)
      .map((item) => ({
        kind: 'event',
        date: item.date,
        time: item.time || '',
        done: item.done,
        item,
      }));
    const dayTasks: CalendarEntry[] = tasks
      .filter((t) => t.due === dateStr)
      .map((item) => ({
        kind: 'task',
        date: item.due || dateStr,
        time: item.time || '',
        done: item.done,
        item,
      }));
    return [...dayEvents, ...dayTasks].sort((a, b) =>
      `${a.done ? '1' : '0'}-${a.time || '99:99'}`.localeCompare(
        `${b.done ? '1' : '0'}-${b.time || '99:99'}`
      )
    );
  };

  const getUpcomingEntries = (): CalendarEntry[] => {
    const upEvents: CalendarEntry[] = events
      .filter((e) => e.date >= todayStr)
      .map((item) => ({
        kind: 'event',
        date: item.date,
        time: item.time || '',
        done: item.done,
        item,
      }));
    const upTasks: CalendarEntry[] = tasks
      .filter((t) => Boolean(t.due && t.due >= todayStr))
      .map((item) => ({
        kind: 'task',
        date: item.due || todayStr,
        time: item.time || '',
        done: item.done,
        item,
      }));
    return [...upEvents, ...upTasks].sort((a, b) =>
      `${a.date}-${a.time || '99:99'}`.localeCompare(
        `${b.date}-${b.time || '99:99'}`
      )
    );
  };

  const navigate = (dir: -1 | 1) => {
    const next = pd(cursor);
    if (mode === 'month') {
      next.setMonth(next.getMonth() + dir, 1);
    } else if (mode === 'week') {
      next.setDate(next.getDate() + dir * 7);
    } else {
      next.setDate(next.getDate() + dir);
    }
    setCursor(iso(next));
  };

  // Build 35 or 42 calendar cells for month view
  const buildMonthCells = () => {
    const first = new Date(year, d.getMonth(), 1);
    const last = new Date(year, d.getMonth() + 1, 0);
    const startOffset = first.getDay();
    const totalDays = last.getDate();
    const totalCells = Math.ceil((startOffset + totalDays) / 7) * 7;

    const cells: { dateStr: string; dayNum: number; inMonth: boolean; idx: number }[] = [];
    for (let i = 0; i < totalCells; i++) {
      const cellDate = new Date(year, d.getMonth(), 1 - startOffset + i);
      cells.push({
        dateStr: iso(cellDate),
        dayNum: cellDate.getDate(),
        inMonth: cellDate.getMonth() === d.getMonth(),
        idx: i,
      });
    }
    return cells;
  };

  const renderEntryRow = (entry: CalendarEntry) => {
    if (entry.kind === 'event') {
      const ev = entry.item;
      const col = eventColor(ev);
      const c = getCourse(ev.course);
      return (
        <div
          key={`ev-${ev.id}`}
          className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#fff3ea]/70 border border-[#f6cfd6] my-1.5"
          style={{ borderLeft: `5px solid ${col}` }}
        >
          <input
            type="checkbox"
            checked={ev.done}
            onChange={() => onToggleEvent(ev.id)}
            aria-label={`Mark ${ev.title} done`}
            className="w-3.5 h-3.5 accent-[#7e9a68] cursor-pointer"
          />
          <button
            type="button"
            onClick={() => onEditEvent(ev)}
            className={`flex-1 text-left text-xs cursor-pointer ${
              ev.done ? 'line-through opacity-55' : ''
            }`}
          >
            <span className="font-bold text-[#3d2b28]">
              {ev.cat === 'Exam' ? '🎓 ' : ''}
              {ev.title}
            </span>
            <span className="text-[#8c746c] ml-2">
              {ev.date}
              {ev.time ? ` · ${ev.time}` : ''} · {ev.cat}
              {c ? ` · ${c.name}` : ''}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onEditEvent(ev)}
            className="text-[11px] font-bold text-[#8c746c] hover:text-[#3d2b28] px-2 py-0.5 rounded-full border border-[#f6cfd6] bg-white cursor-pointer"
          >
            Edit
          </button>
        </div>
      );
    }

    const tk = entry.item;
    const col = taskColor(tk);
    const c = getCourse(tk.course);
    return (
      <div
        key={`tk-${tk.id}`}
        className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#fffdf8] border border-dashed border-[#efb4c3] my-1.5"
        style={{ borderLeft: `5px solid ${col}` }}
      >
        <input
          type="checkbox"
          checked={tk.done}
          onChange={() => onToggleTask(tk.id)}
          aria-label={`Mark ${tk.title} done`}
          className="w-3.5 h-3.5 accent-[#7e9a68] cursor-pointer"
        />
        <button
          type="button"
          onClick={() => onEditTask(tk)}
          className={`flex-1 text-left text-xs cursor-pointer ${
            tk.done ? 'line-through opacity-55' : ''
          }`}
        >
          <span className="inline-block px-1.5 py-[1px] rounded-full bg-[#fde8ef] text-[#b03358] text-[10px] font-extrabold mr-1.5 align-middle">
            Task
          </span>
          <span className="font-bold text-[#3d2b28]">{tk.title}</span>
          <span className="text-[#8c746c] ml-2">
            {tk.due}
            {tk.time ? ` · ${tk.time}` : ''}
            {c ? ` · ${c.name}` : ''}
          </span>
        </button>
        <button
          type="button"
          onClick={() => onEditTask(tk)}
          className="text-[11px] font-bold text-[#8c746c] hover:text-[#3d2b28] px-2 py-0.5 rounded-full border border-[#f6cfd6] bg-white cursor-pointer"
        >
          Edit
        </button>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#783246]/35 backdrop-blur-[5px] p-3 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Calendar"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-[min(1060px,94vw)] md:w-[min(1060px,82vw)] h-[min(88vh,800px)] rounded-[24px] border border-[#9bb07c] shadow-2xl flex flex-col px-4 py-4 md:px-7 md:py-5 overflow-hidden"
        style={{
          background: 'linear-gradient(135deg, #fffefb, #fdf4e8)',
        }}
      >
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close calendar"
          className="absolute top-3.5 right-3.5 z-20 w-8 h-8 rounded-full bg-[#f5ebd9] hover:bg-[#ffe1e7] text-[#4a3a36] flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Taped Scrapbook Notes (desktop/tablet) */}
        <div className="hidden md:block absolute top-4 left-7 w-[124px] px-2.5 pt-3 pb-2 bg-[#e9f0d6] border border-dashed border-[#a9bf8b] rounded-xs -rotate-3 text-center text-[11px] leading-tight text-[#4a5a30] washi-tape-pink shadow-xs select-none pointer-events-none">
          <div className="font-bold">small steps</div>
          <div className="font-serif-italic flex items-center justify-center gap-1 mt-0.5">
            every day <span className="text-[#c1456a]">♡</span>
          </div>
        </div>

        <div className="hidden md:block absolute top-4 right-14 w-[124px] px-2.5 pt-3 pb-2 bg-[#fde4ea] border border-dashed border-[#f4a9b8] rounded-xs rotate-3 text-center text-[11px] leading-tight text-[#a8405c] washi-tape-green shadow-xs select-none pointer-events-none">
          <div className="font-bold">future you</div>
          <div className="font-serif-italic mt-0.5">says thanks</div>
        </div>

        {/* Header: Month script + Year + Arrows */}
        <div className="flex flex-col items-center shrink-0 mb-2">
          <div className="flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Previous"
              className="relative w-8 h-8 rounded-full border-[1.5px] border-[#f4a9b8] bg-white hover:bg-[#fff2f5] text-[#c1456a] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span
                aria-hidden="true"
                className="absolute -top-1.5 -right-1 text-[10px] text-[#e87993]"
              >
                ♥
              </span>
            </button>

            <div className="text-center min-w-[170px]">
              <h2 className="font-script text-[2.7rem] md:text-[3.6rem] leading-[1.05] text-[#6f8a3a] m-0">
                {monthName}
              </h2>
              <div className="text-[11px] tracking-[0.3em] font-bold text-[#b8415f] mt-0.5 tabular-nums">
                {year}
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate(1)}
              aria-label="Next"
              className="relative w-8 h-8 rounded-full border-[1.5px] border-[#f4a9b8] bg-white hover:bg-[#fff2f5] text-[#c1456a] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
              <span
                aria-hidden="true"
                className="absolute -top-2 right-0 text-[11px] text-[#6f8a3a]"
              >
                ✿
              </span>
            </button>
          </div>

          {/* Mode Tabs + Add Event */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 mt-2">
            {(['month', 'week', 'day', 'list'] as CalMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`px-3 py-0.5 rounded-full border-[1.5px] border-[#f6cfd6] text-[11px] font-bold capitalize transition-colors cursor-pointer ${
                  mode === m
                    ? 'bg-[#ffc6d1] text-[#3d2b28]'
                    : 'bg-white text-[#4a3a36] hover:bg-[#fff2f5]'
                }`}
              >
                {m}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onAddEventAt(cursor)}
              className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full border-[1.5px] border-[#9bb07c] bg-[#e9f0d6] hover:bg-[#dce8be] text-[#3d4f22] text-[11px] font-bold transition-colors cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              Event
            </button>
          </div>
        </div>

        {/* Main Calendar Body */}
        {mode === 'month' && (
          <div className="flex-1 min-h-0 flex flex-col border-[1.5px] border-[#8aa66a] rounded-[14px] overflow-hidden bg-[#fffdf8]">
            {/* Weekday headers */}
            <div className="grid grid-cols-7 shrink-0">
              {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map((wd) => (
                <div
                  key={wd}
                  className="py-1.5 text-center text-[10px] font-extrabold tracking-[0.16em] text-[#b8415f] border-r last:border-r-0 border-b border-[#f4b6c4] bg-[#fffdf8]"
                >
                  {wd}
                </div>
              ))}
            </div>

            {/* Day grid */}
            <div
              className="flex-1 min-h-0 grid grid-cols-7"
              style={{
                gridAutoRows: 'minmax(0, 1fr)',
              }}
            >
              {buildMonthCells().map((cell) => {
                const isToday = cell.dateStr === todayStr;
                const dayItems = getEntriesForDate(cell.dateStr);
                const studiedMins = secsOn(cell.dateStr);
                const studied25 = studiedMins >= 1500;
                const dimClass = !cell.inMonth
                  ? `cal-dim-${(cell.idx + 1) % 4}`
                  : '';

                return (
                  <div
                    key={cell.dateStr}
                    onClick={() => cell.inMonth && onAddEventAt(cell.dateStr)}
                    title={
                      cell.inMonth
                        ? `${cell.dateStr}${
                            studiedMins > 0 ? ` · ${fm(studiedMins)} studied` : ''
                          } (click to add event)`
                        : undefined
                    }
                    className={`relative border-r border-b border-[#f4b6c4] p-1 md:p-1.5 overflow-hidden transition-colors flex flex-col ${
                      cell.inMonth ? 'cursor-pointer hover:bg-[#fff2f4]' : dimClass
                    } ${isToday && cell.inMonth ? '!bg-[#ffb9c6]' : ''}`}
                  >
                    {cell.inMonth && (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="text-xs leading-none">
                            {studied25 ? (
                              <span title={`Studied ${fm(studiedMins)}`}>🌿</span>
                            ) : null}
                          </span>
                          <span
                            className={`text-[11px] tabular-nums ${
                              isToday
                                ? 'font-extrabold text-[#3d2b28]'
                                : 'font-semibold text-[#c1456a]'
                            }`}
                          >
                            {cell.dayNum}
                          </span>
                        </div>

                        <div className="mt-0.5 space-y-0.5 overflow-hidden">
                          {dayItems.slice(0, 3).map((entry) => {
                            if (entry.kind === 'event') {
                              const ev = entry.item;
                              return (
                                <button
                                  key={`ev-${ev.id}`}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onEditEvent(ev);
                                  }}
                                  style={{ backgroundColor: eventColor(ev) }}
                                  className={`w-full text-left text-white rounded px-1 py-[1px] text-[10px] leading-tight truncate block cursor-pointer ${
                                    ev.done ? 'opacity-55 line-through' : ''
                                  }`}
                                >
                                  {ev.cat === 'Exam' ? '🎓 ' : ''}
                                  {ev.time ? `${ev.time} ` : ''}
                                  {ev.title}
                                </button>
                              );
                            }

                            const tk = entry.item;
                            return (
                              <button
                                key={`tk-${tk.id}`}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onEditTask(tk);
                                }}
                                style={{ borderLeft: `3px solid ${taskColor(tk)}` }}
                                className={`w-full text-left bg-[#fff7f9] hover:bg-[#fde8ef] text-[#4a3a36] border border-[#f3c3cf] rounded px-1 py-[1px] text-[10px] leading-tight truncate flex items-center gap-1 cursor-pointer ${
                                  tk.done ? 'opacity-55 line-through' : 'font-semibold'
                                }`}
                              >
                                {tk.done ? (
                                  <CheckSquare className="w-2.5 h-2.5 text-[#7e9a68] shrink-0" />
                                ) : (
                                  <Square className="w-2.5 h-2.5 text-[#c1456a] shrink-0" />
                                )}
                                <span className="truncate">
                                  {tk.time ? `${tk.time} ` : ''}
                                  {tk.title}
                                </span>
                              </button>
                            );
                          })}
                          {dayItems.length > 3 && (
                            <div className="text-[9.5px] font-bold text-[#8c746c] pl-0.5">
                              +{dayItems.length - 3} more
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {mode === 'week' && (
          <div className="flex-1 min-h-0 overflow-y-auto cozy-scroll grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
            {Array.from({ length: 7 }).map((_, i) => {
              const start = pd(cursor);
              start.setDate(start.getDate() - start.getDay() + i);
              const k = iso(start);
              const dayItems = getEntriesForDate(k);
              const isToday = k === todayStr;
              return (
                <div
                  key={k}
                  className={`rounded-2xl border p-3 flex flex-col ${
                    isToday
                      ? 'bg-[#ffe8ed] border-[#f4a9b8]'
                      : 'bg-[#fffdf7] border-[#f6cfd6]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-extrabold text-[#b8415f]">
                      {start.toLocaleDateString('en-GB', {
                        weekday: 'short',
                        day: 'numeric',
                      })}
                    </span>
                    <button
                      type="button"
                      onClick={() => onAddEventAt(k)}
                      className="w-6 h-6 rounded-full bg-white border border-[#f6cfd6] text-xs font-bold hover:bg-[#fff0f3] cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                  <div className="space-y-1.5 flex-1">
                    {dayItems.length === 0 ? (
                      <p className="text-[11px] text-[#9a8279]">No items</p>
                    ) : (
                      dayItems.map((entry) => {
                        if (entry.kind === 'event') {
                          const ev = entry.item;
                          return (
                            <button
                              key={`ev-${ev.id}`}
                              type="button"
                              onClick={() => onEditEvent(ev)}
                              style={{ borderLeft: `4px solid ${eventColor(ev)}` }}
                              className={`w-full text-left bg-white rounded-lg px-2 py-1 text-[11px] shadow-2xs cursor-pointer ${
                                ev.done ? 'line-through opacity-55' : ''
                              }`}
                            >
                              <div className="font-bold truncate">{ev.title}</div>
                              <div className="text-[10px] text-[#8c746c]">
                                {ev.time || ev.cat}
                              </div>
                            </button>
                          );
                        }

                        const tk = entry.item;
                        return (
                          <div
                            key={`tk-${tk.id}`}
                            style={{ borderLeft: `4px solid ${taskColor(tk)}` }}
                            className={`w-full bg-[#fffaf8] border border-dashed border-[#efb4c3] rounded-lg px-2 py-1 text-[11px] flex items-start gap-1.5 ${
                              tk.done ? 'opacity-55' : ''
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={tk.done}
                              onChange={() => onToggleTask(tk.id)}
                              aria-label={`Mark ${tk.title} done`}
                              className="w-3 h-3 mt-0.5 accent-[#7e9a68] cursor-pointer shrink-0"
                            />
                            <button
                              type="button"
                              onClick={() => onEditTask(tk)}
                              className={`flex-1 min-w-0 text-left cursor-pointer ${
                                tk.done ? 'line-through' : ''
                              }`}
                            >
                              <div className="font-bold truncate">{tk.title}</div>
                              <div className="text-[10px] text-[#b03358]">
                                {tk.time ? `${tk.time} · ` : ''}Task
                              </div>
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {mode === 'day' && (
          <div className="flex-1 min-h-0 overflow-y-auto cozy-scroll rounded-2xl border border-[#f6cfd6] bg-[#fffdf7] p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-extrabold text-[#4a3a36]">
                {d.toLocaleDateString('en-US', {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </h3>
              <button
                type="button"
                onClick={() => onAddEventAt(cursor)}
                className="px-3 py-1 rounded-full bg-[#a9bf72] text-[#2f3e1b] text-xs font-bold cursor-pointer"
              >
                + Add event
              </button>
            </div>
            {getEntriesForDate(cursor).length === 0 ? (
              <p className="text-xs text-[#8c746c] py-8 text-center">
                Nothing scheduled for this day yet.
              </p>
            ) : (
              getEntriesForDate(cursor).map(renderEntryRow)
            )}
          </div>
        )}

        {mode === 'list' && (
          <div className="flex-1 min-h-0 overflow-y-auto cozy-scroll rounded-2xl border border-[#f6cfd6] bg-[#fffdf7] p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-extrabold text-[#4a3a36]">
                Upcoming events &amp; tasks
              </h3>
              <button
                type="button"
                onClick={() => onAddEventAt(todayStr)}
                className="px-3 py-1 rounded-full bg-[#a9bf72] text-[#2f3e1b] text-xs font-bold cursor-pointer"
              >
                + Add event
              </button>
            </div>
            {getUpcomingEntries().length === 0 ? (
              <p className="text-xs text-[#8c746c] py-8 text-center">
                No upcoming events or tasks. Click + Add event to plan ahead.
              </p>
            ) : (
              getUpcomingEntries().map(renderEntryRow)
            )}
          </div>
        )}

        {/* Footer Legend + Today button */}
        <div className="flex items-center justify-between gap-4 pt-3 shrink-0 text-xs text-[#4a3a36]">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span>🎓</span> Exam
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Square className="w-3.5 h-3.5 text-[#c1456a]" /> Task
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span>🌿</span> Studied 25+ min
            </span>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[#8c746c]">
              Click any date to add an event
            </span>
          </div>

          <button
            type="button"
            onClick={() => setCursor(todayStr)}
            className="px-4 py-1 rounded-full border-[1.5px] border-[#f4a9b8] bg-white hover:bg-[#fff2f5] text-xs font-bold text-[#4a3a36] transition-colors cursor-pointer"
          >
            Today
          </button>
        </div>
      </div>
    </div>
  );
};

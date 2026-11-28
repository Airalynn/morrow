import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar as CalendarIcon,
  Clock,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { CalendarEvent, Course, TaskItem } from '../types';
import { CATEGORY_COLORS, pad, td } from '../utils/storage';

interface TodayTodoWidgetProps {
  tasks: TaskItem[];
  events: CalendarEvent[];
  courses: Course[];
  onQuickAdd: (title: string, time: string) => void;
  onToggleTask: (id: string) => void;
  onToggleEvent: (id: string) => void;
  onEditTask: (task: TaskItem) => void;
  onDeleteTask: (id: string) => void;
  onOpenNewTaskModal: () => void;
  onEditEvent: (ev: CalendarEvent) => void;
  onOpenCalendar: () => void;
  onDragHandlePointerDown: (e: React.PointerEvent<HTMLElement>) => void;
  isDragging?: boolean;
}

export const TodayTodoWidget: React.FC<TodayTodoWidgetProps> = ({
  tasks,
  events,
  courses,
  onQuickAdd,
  onToggleTask,
  onToggleEvent,
  onEditTask,
  onDeleteTask,
  onOpenNewTaskModal,
  onEditEvent,
  onOpenCalendar,
  onDragHandlePointerDown,
  isDragging = false,
}) => {
  const [input, setInput] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [draftTime, setDraftTime] = useState('');
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | 'todo' | 'done'>('all');
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!timePickerOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setTimePickerOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTimePickerOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [timePickerOpen]);

  const todayStr = td();
  const formattedDate = new Date()
    .toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    })
    .toUpperCase()
    .replace(',', '');

  const getCourse = (id?: string) => courses.find((c) => c.id === id);

  const todayEvents = events
    .filter((e) => e.date === todayStr)
    .filter((e) =>
      filter === 'todo' ? !e.done : filter === 'done' ? e.done : true
    );

  const todayTasks = tasks
    .filter(
      (k) =>
        k.due === todayStr ||
        (!k.due && !k.done) ||
        (k.due && k.due < todayStr && !k.done) ||
        (k.done && k.due === todayStr)
    )
    .filter((k) =>
      filter === 'todo' ? !k.done : filter === 'done' ? k.done : true
    );

  type MergedRow =
    | { kind: 'event'; sortKey: string; item: CalendarEvent }
    | { kind: 'task'; sortKey: string; item: TaskItem };

  const rows: MergedRow[] = [
    ...todayEvents.map((item) => ({
      kind: 'event' as const,
      sortKey: `${item.done ? '1' : '0'}-${item.time || '99:99'}`,
      item,
    })),
    ...todayTasks.map((item) => ({
      kind: 'task' as const,
      sortKey: `${item.done ? '1' : '0'}-${item.time || '99:99'}`,
      item,
    })),
  ].sort((a, b) => a.sortKey.localeCompare(b.sortKey));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    const match = trimmed.match(/^(\d{1,2}):(\d{2})\s+(.+)/);
    const parsedTime = match ? `${pad(+match[1])}:${match[2]}` : selectedTime;
    const parsedTitle = match ? match[3] : trimmed;
    onQuickAdd(parsedTitle, parsedTime);
    setInput('');
    setSelectedTime('');
    setDraftTime('');
    setTimePickerOpen(false);
  };

  const openClockPopover = () => {
    setDraftTime(selectedTime || '09:00');
    setTimePickerOpen((open) => !open);
  };

  const confirmTime = () => {
    setSelectedTime(draftTime);
    setTimePickerOpen(false);
  };

  const clearTime = () => {
    setSelectedTime('');
    setDraftTime('');
    setTimePickerOpen(false);
  };

  return (
    <section
      data-widget="today"
      onPointerDown={onDragHandlePointerDown}
      className={`scrapbook-card w-[368px] max-w-full h-[448px] px-5 pt-3.5 pb-3.5 flex flex-col text-[#4a3a36] transition-shadow md:cursor-grab md:active:cursor-grabbing ${
        isDragging ? 'shadow-2xl scale-[1.015] opacity-95' : ''
      }`}
    >
      {/* Top Filter Row */}
      <div className="flex items-center justify-end min-h-[28px] mb-1 shrink-0">
        <div className="flex items-center gap-1">
          {(['all', 'todo', 'done'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-2.5 py-0.5 rounded-full text-[12.5px] font-bold transition-colors cursor-pointer ${
                filter === f
                  ? 'bg-[#e9efdc] text-[#4a5a30]'
                  : 'text-[#8c746c] hover:text-[#4a3a36]'
              }`}
            >
              {f === 'todo' ? 'To do' : f === 'done' ? 'Done' : 'All'}
            </button>
          ))}
          <button
            type="button"
            onClick={onOpenNewTaskModal}
            title="Add task with deadline, priority & course"
            aria-label="Add detailed task"
            className="ml-0.5 w-7 h-7 rounded-full bg-[#fde0e6] hover:bg-[#f9cbd5] text-[#b8415f] inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Cursive Heading & Date */}
      <div className="shrink-0 select-none">
        <h2
          className="font-script text-[2.85rem] text-[#5f8049] text-center m-0 leading-[46px]"
          style={{ WebkitTextStroke: '0.5px currentColor' }}
        >
          Today
        </h2>
        <div className="mt-2.5 text-center font-extrabold text-[12.5px] tracking-[0.15em] text-[#b03358] leading-[20px]">
          {formattedDate}
        </div>
      </div>

      {/* Quick Add Row: [ Add for today... ] [ Clock Icon ] [ + Add ] */}
      <div className="relative mt-2 shrink-0" ref={popoverRef}>
        <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Add for today…"
            aria-label="Add for today"
            className="flex-1 min-w-0 h-[38px] rounded-full border border-[#f6cfd6] bg-white px-3.5 text-[14.5px] text-[#4a3a36] placeholder:text-[#a89089] focus:outline-none focus:border-[#9db38a]"
          />

          <button
            type="button"
            onClick={openClockPopover}
            title={
              selectedTime
                ? `Scheduled for ${selectedTime} (click to edit)`
                : 'Set optional time'
            }
            aria-label="Set task time"
            aria-expanded={timePickerOpen}
            className={`relative h-[38px] rounded-full border inline-flex items-center justify-center gap-1 transition-colors cursor-pointer shrink-0 ${
              selectedTime
                ? 'px-2.5 bg-[#fde8ed] border-[#e898ab] text-[#b03358]'
                : 'w-[38px] bg-white border-[#f6cfd6] hover:bg-[#fff2f5] text-[#8c746c] hover:text-[#b03358]'
            }`}
          >
            <Clock className="w-4 h-4 shrink-0" />
            {selectedTime && (
              <span className="text-[12px] font-bold tabular-nums">
                {selectedTime}
              </span>
            )}
          </button>

          <button
            type="submit"
            aria-label="Add task"
            className="h-[38px] px-4 rounded-full bg-[#a9bf72] hover:bg-[#97ae60] text-[#2f3e1b] text-[13.5px] font-extrabold inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </form>

        {/* Time Picker Popover */}
        {timePickerOpen && (
          <div
            role="dialog"
            aria-label="Select task time"
            className="absolute right-0 top-[44px] z-30 w-[236px] rounded-2xl border border-[#f4a9b8] bg-[#fffdf7] p-3.5 shadow-xl text-[#4a3a36]"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#4a3a36]">
                <Clock className="w-3.5 h-3.5 text-[#b03358]" />
                <span>Optional time</span>
              </div>
              <button
                type="button"
                onClick={() => setTimePickerOpen(false)}
                aria-label="Close time picker"
                className="w-5 h-5 rounded-full hover:bg-[#fff0f3] flex items-center justify-center text-[#8c746c] cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>

            <input
              type="time"
              value={draftTime}
              onChange={(e) => setDraftTime(e.target.value)}
              aria-label="Task time"
              className="w-full rounded-xl border border-[#f6cfd6] bg-white px-2.5 py-1.5 text-xs font-semibold tabular-nums focus:outline-none focus:border-[#9db38a]"
            />

            <div className="flex items-center justify-between gap-1.5 mt-3">
              {selectedTime ? (
                <button
                  type="button"
                  onClick={clearTime}
                  className="px-2.5 py-1 rounded-full border border-[#f6cfd6] bg-white hover:bg-[#fde0e6] text-[12px] font-bold text-[#b8415f] cursor-pointer"
                >
                  Clear
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setTimePickerOpen(false)}
                  className="px-2.5 py-1 rounded-full border border-[#f6cfd6] bg-white hover:bg-[#fff2f5] text-[12px] font-bold text-[#8c746c] cursor-pointer"
                >
                  Cancel
                </button>
              )}

              <button
                type="button"
                onClick={confirmTime}
                className="px-3.5 py-1 rounded-full bg-[#a9bf72] hover:bg-[#97ae60] text-[#2f3e1b] text-[12px] font-extrabold cursor-pointer"
              >
                Save time
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="text-center text-[12.5px] text-[#8c746c] leading-snug mt-1.5 shrink-0">
        tip: type “14:00 read ch.4” or click the clock
      </div>

      {/* Scrollable Task & Event List */}
      <div
        data-no-drag="true"
        className="flex-1 min-h-0 overflow-y-auto cozy-scroll pr-1 mt-2 cursor-default"
      >
        {rows.length === 0 ? (
          <p className="text-[14.5px] text-[#8c746c] leading-relaxed text-center mt-6 px-2">
            {filter === 'done'
              ? 'No completed tasks yet.'
              : 'Nothing planned for today — add something above ♡'}
          </p>
        ) : (
          <ul className="m-0 p-0 list-none space-y-1">
            {rows.map((row) => {
              if (row.kind === 'event') {
                const ev = row.item;
                const course = getCourse(ev.course);
                const borderCol =
                  course?.color || CATEGORY_COLORS[ev.cat] || '#7d9a68';
                return (
                  <li
                    key={`ev-${ev.id}`}
                    className="todo-row-hover flex items-center gap-2 min-h-[32px] leading-snug text-[14.5px] px-2.5 py-1.5 rounded-xl"
                  >
                    <span
                      aria-hidden="true"
                      className="w-1 h-4 rounded-full shrink-0"
                      style={{ backgroundColor: borderCol }}
                    />
                    <input
                      type="checkbox"
                      checked={ev.done}
                      onChange={() => onToggleEvent(ev.id)}
                      aria-label={`Mark ${ev.title} done`}
                      className="w-4 h-4 accent-[#7e9a68] cursor-pointer shrink-0"
                    />
                    <span
                      onClick={() => onEditEvent(ev)}
                      className={`flex-1 truncate cursor-pointer ${
                        ev.done ? 'line-through opacity-55' : 'font-semibold'
                      }`}
                    >
                      {ev.time && (
                        <span className="text-[12.5px] font-bold text-[#b03358] mr-1.5 tabular-nums">
                          {ev.time}
                        </span>
                      )}
                      {ev.title}
                      <span className="text-[12.5px] text-[#8c746c] font-normal ml-1.5">
                        · {course ? course.name : ev.cat}
                      </span>
                    </span>
                  </li>
                );
              }

              const tk = row.item;
              const course = getCourse(tk.course);
              const isOverdue = Boolean(tk.due && tk.due < todayStr && !tk.done);
              const accentCol =
                course?.color ||
                (tk.pri === 'High'
                  ? '#c9726a'
                  : tk.pri === 'Low'
                  ? '#9db38a'
                  : '#e59aac');

              return (
                <li
                  key={`tk-${tk.id}`}
                  className="todo-row-hover flex items-center gap-2 min-h-[32px] leading-snug text-[14.5px] px-2.5 py-1.5 rounded-xl"
                >
                  <span
                    aria-hidden="true"
                    className="w-1 h-4 rounded-full shrink-0"
                    style={{ backgroundColor: accentCol }}
                  />
                  <input
                    type="checkbox"
                    checked={tk.done}
                    onChange={() => onToggleTask(tk.id)}
                    aria-label={`Mark ${tk.title} done`}
                    className="w-4 h-4 accent-[#7e9a68] cursor-pointer shrink-0"
                  />
                  <span
                    className={`flex-1 truncate ${
                      tk.done ? 'line-through opacity-55' : 'font-semibold'
                    }`}
                  >
                    {tk.time && (
                      <span className="text-[12.5px] font-bold text-[#b03358] mr-1.5 tabular-nums">
                        {tk.time}
                      </span>
                    )}
                    {tk.title}
                    {(course || tk.pri === 'High' || isOverdue) && (
                      <span className="text-[12.5px] text-[#8c746c] font-normal ml-1.5">
                        {isOverdue ? '· overdue' : ''}
                        {course ? ` · ${course.name}` : ''}
                        {tk.pri === 'High' ? ' · !' : ''}
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => onEditTask(tk)}
                    aria-label={`Edit ${tk.title}`}
                    className="opacity-70 hover:opacity-100 text-[#8c746c] hover:text-[#4a3a36] p-1 cursor-pointer shrink-0"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(tk.id)}
                    aria-label={`Delete ${tk.title}`}
                    className="opacity-70 hover:opacity-100 text-[#8c746c] hover:text-[#c0564b] p-1 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Bottom Row: Open Calendar link/button */}
      <div className="pt-2 mt-auto border-t border-dashed border-[#f3bfca] flex justify-center shrink-0">
        <button
          type="button"
          onClick={onOpenCalendar}
          className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[13.5px] font-bold text-[#6d5953] hover:text-[#b03358] hover:bg-[#fde8ef] transition-colors cursor-pointer"
        >
          <CalendarIcon className="w-4 h-4" />
          Open calendar
        </button>
      </div>
    </section>
  );
};

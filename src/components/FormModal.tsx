import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  CalendarEvent,
  Course,
  EventCategory,
  Priority,
  StudySession,
  TaskItem,
} from '../types';
import { CATEGORIES, PRIORITIES, td } from '../utils/storage';

interface TaskFormModalProps {
  title: string;
  initial?: Partial<TaskItem>;
  courses: Course[];
  onSave: (data: Omit<TaskItem, 'id' | 'done'>) => void;
  onDelete?: () => void;
  onClose: () => void;
}

export const TaskFormModal: React.FC<TaskFormModalProps> = ({
  title,
  initial,
  courses,
  onSave,
  onDelete,
  onClose,
}) => {
  const [taskTitle, setTaskTitle] = useState(initial?.title ?? '');
  const [due, setDue] = useState(initial?.due ?? td());
  const [time, setTime] = useState(initial?.time ?? '');
  const [pri, setPri] = useState<Priority>(initial?.pri ?? 'Medium');
  const [cat, setCat] = useState<EventCategory>(initial?.cat ?? 'Study');
  const [course, setCourse] = useState(initial?.course ?? '');
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = taskTitle.trim();
    if (!trimmed) {
      setError('Please enter a task title.');
      return;
    }
    onSave({
      title: trimmed,
      due: due || '',
      time: time || '',
      pri,
      cat,
      course,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#3d2b28]/40 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-[#fffdf7] border border-[#f4a9b8] p-5 shadow-xl text-[#4a3a36]"
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-extrabold text-[#4a3a36]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full bg-[#fff3ea] flex items-center justify-center text-[#8c746c] hover:text-[#3d2b28] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-bold mb-1 text-[#8c746c]">Task</label>
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => {
                setTaskTitle(e.target.value);
                setError('');
              }}
              placeholder="e.g. Read chapter 4 notes"
              autoFocus
              className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-sm focus:outline-none focus:border-[#9db38a]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-bold mb-1 text-[#8c746c]">
                Due / Deadline
              </label>
              <input
                type="date"
                value={due}
                onChange={(e) => setDue(e.target.value)}
                className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-xs focus:outline-none focus:border-[#9db38a]"
              />
            </div>
            <div>
              <label className="block font-bold mb-1 text-[#8c746c]">
                Time (optional)
              </label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-xs focus:outline-none focus:border-[#9db38a]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-bold mb-1 text-[#8c746c]">
                Priority
              </label>
              <select
                value={pri}
                onChange={(e) => setPri(e.target.value as Priority)}
                className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-xs focus:outline-none focus:border-[#9db38a]"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1 text-[#8c746c]">
                Category
              </label>
              <select
                value={cat}
                onChange={(e) => setCat(e.target.value as EventCategory)}
                className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-xs focus:outline-none focus:border-[#9db38a]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold mb-1 text-[#8c746c]">
              Course (optional)
            </label>
            <select
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-xs focus:outline-none focus:border-[#9db38a]"
            >
              <option value="">None</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icon ? `${c.icon} ` : ''}
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && <p className="text-xs text-[#c0564b] mt-2">{error}</p>}

        <div className="flex items-center justify-between gap-2 mt-4">
          {onDelete ? (
            <button
              type="button"
              onClick={onDelete}
              className="px-3.5 py-1.5 rounded-full bg-[#fde0e6] text-[#b8415f] text-xs font-bold hover:bg-[#f9cbd5] cursor-pointer"
            >
              Delete
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-full border border-[#f6cfd6] text-xs font-bold hover:bg-[#fff0f3] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-1.5 rounded-full bg-[#7e9a68] text-white text-xs font-bold hover:bg-[#6e8a59] cursor-pointer"
            >
              Save
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

interface EventFormModalProps {
  title: string;
  initial?: Partial<CalendarEvent>;
  courses: Course[];
  onSave: (data: Omit<CalendarEvent, 'id' | 'done'>) => void;
  onDelete?: () => void;
  onClose: () => void;
}

export const EventFormModal: React.FC<EventFormModalProps> = ({
  title,
  initial,
  courses,
  onSave,
  onDelete,
  onClose,
}) => {
  const [evTitle, setEvTitle] = useState(initial?.title ?? '');
  const [desc, setDesc] = useState(initial?.desc ?? '');
  const [date, setDate] = useState(initial?.date ?? td());
  const [time, setTime] = useState(initial?.time ?? '');
  const [cat, setCat] = useState<EventCategory>(initial?.cat ?? 'Study');
  const [course, setCourse] = useState(initial?.course ?? '');
  const [pri, setPri] = useState<Priority>(initial?.pri ?? 'Medium');
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = evTitle.trim();
    if (!trimmed) {
      setError('Please enter an event title.');
      return;
    }
    if (!date) {
      setError('Please select a date.');
      return;
    }
    onSave({
      title: trimmed,
      desc: desc.trim(),
      date,
      time,
      cat,
      course,
      pri,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#3d2b28]/40 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-[#fffdf7] border border-[#f4a9b8] p-5 shadow-xl text-[#4a3a36]"
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-extrabold">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full bg-[#fff3ea] flex items-center justify-center text-[#8c746c] hover:text-[#3d2b28] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-bold mb-1 text-[#8c746c]">Title</label>
            <input
              type="text"
              value={evTitle}
              onChange={(e) => {
                setEvTitle(e.target.value);
                setError('');
              }}
              placeholder="e.g. Midterm Exam, Group Project"
              autoFocus
              className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-sm focus:outline-none focus:border-[#9db38a]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-bold mb-1 text-[#8c746c]">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setError('');
                }}
                className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-xs focus:outline-none focus:border-[#9db38a]"
              />
            </div>
            <div>
              <label className="block font-bold mb-1 text-[#8c746c]">
                Time (optional)
              </label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-xs focus:outline-none focus:border-[#9db38a]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-bold mb-1 text-[#8c746c]">
                Category
              </label>
              <select
                value={cat}
                onChange={(e) => setCat(e.target.value as EventCategory)}
                className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-xs focus:outline-none focus:border-[#9db38a]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1 text-[#8c746c]">
                Priority
              </label>
              <select
                value={pri}
                onChange={(e) => setPri(e.target.value as Priority)}
                className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-xs focus:outline-none focus:border-[#9db38a]"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold mb-1 text-[#8c746c]">
              Course (optional)
            </label>
            <select
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-xs focus:outline-none focus:border-[#9db38a]"
            >
              <option value="">None</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icon ? `${c.icon} ` : ''}
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold mb-1 text-[#8c746c]">
              Notes (optional)
            </label>
            <textarea
              rows={2}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Room number, topics to cover, reminder..."
              className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-xs focus:outline-none focus:border-[#9db38a]"
            />
          </div>
        </div>

        {error && <p className="text-xs text-[#c0564b] mt-2">{error}</p>}

        <div className="flex items-center justify-between gap-2 mt-4">
          {onDelete ? (
            <button
              type="button"
              onClick={onDelete}
              className="px-3.5 py-1.5 rounded-full bg-[#fde0e6] text-[#b8415f] text-xs font-bold hover:bg-[#f9cbd5] cursor-pointer"
            >
              Delete
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-full border border-[#f6cfd6] text-xs font-bold hover:bg-[#fff0f3] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-1.5 rounded-full bg-[#7e9a68] text-white text-xs font-bold hover:bg-[#6e8a59] cursor-pointer"
            >
              Save
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

interface SessionFormModalProps {
  title: string;
  initial?: Partial<StudySession>;
  courses: Course[];
  onSave: (data: Omit<StudySession, 'id'>) => void;
  onClose: () => void;
}

export const SessionFormModal: React.FC<SessionFormModalProps> = ({
  title,
  initial,
  courses,
  onSave,
  onClose,
}) => {
  const [course, setCourse] = useState(initial?.course ?? '');
  const [date, setDate] = useState(initial?.date ?? td());
  const [mins, setMins] = useState(
    initial?.secs ? String(Math.max(1, Math.round(initial.secs / 60))) : '25'
  );
  const [desc, setDesc] = useState(initial?.desc ?? '');
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numMins = Number(mins);
    if (!date) {
      setError('Please select a date.');
      return;
    }
    if (!Number.isFinite(numMins) || numMins <= 0) {
      setError('Please enter minutes greater than 0.');
      return;
    }
    onSave({
      course,
      date,
      secs: Math.round(numMins * 60),
      desc: desc.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#3d2b28]/40 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-[#fffdf7] border border-[#f4a9b8] p-5 shadow-xl text-[#4a3a36]"
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-extrabold">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full bg-[#fff3ea] flex items-center justify-center text-[#8c746c] hover:text-[#3d2b28] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-bold mb-1 text-[#8c746c]">
              Course (optional)
            </label>
            <select
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-xs focus:outline-none focus:border-[#9db38a]"
            >
              <option value="">No course</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icon ? `${c.icon} ` : ''}
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-bold mb-1 text-[#8c746c]">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setError('');
                }}
                className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-xs focus:outline-none focus:border-[#9db38a]"
              />
            </div>
            <div>
              <label className="block font-bold mb-1 text-[#8c746c]">
                Duration (minutes)
              </label>
              <input
                type="number"
                min={1}
                value={mins}
                onChange={(e) => {
                  setMins(e.target.value);
                  setError('');
                }}
                className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-xs focus:outline-none focus:border-[#9db38a]"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold mb-1 text-[#8c746c]">
              What did you study?
            </label>
            <input
              type="text"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="e.g. Chapter 5 practice problems"
              className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-xs focus:outline-none focus:border-[#9db38a]"
            />
          </div>
        </div>

        {error && <p className="text-xs text-[#c0564b] mt-2">{error}</p>}

        <div className="flex justify-end gap-2 mt-4">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-full border border-[#f6cfd6] text-xs font-bold hover:bg-[#fff0f3] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-1.5 rounded-full bg-[#7e9a68] text-white text-xs font-bold hover:bg-[#6e8a59] cursor-pointer"
          >
            Save session
          </button>
        </div>
      </form>
    </div>
  );
};

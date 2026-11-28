import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Flame,
  Heart,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { JournalEntry, PeriodEntry } from '../types';
import { dAgo, iso, pad, pd, td } from '../utils/storage';

interface PersonalDrawerProps {
  period: PeriodEntry[];
  journal: JournalEntry[];
  onTogglePeriodDay: (dateStr: string) => void;
  onAddPeriod: (start: string, end: string) => void;
  onUpdatePeriod: (id: string, start: string, end: string) => void;
  onDeletePeriod: (id: string) => void;
  onClose: () => void;
  cloudUserLabel?: string | null;
}

type PersonalTab = 'all' | 'period' | 'journal';

const PixelHeart: React.FC<{ faded?: boolean }> = ({ faded }) => (
  <svg
    viewBox="0 0 7 6"
    shapeRendering="crispEdges"
    aria-hidden="true"
    className={`w-[66%] h-[66%] ${faded ? 'opacity-40' : ''}`}
  >
    <path
      fill="#d6455d"
      d="M1 0h2v1H1zM4 0h2v1H4zM0 1h7v2H0zM1 3h5v1H1zM2 4h3v1H2zM3 5h1v1H3z"
    />
  </svg>
);

export const PersonalDrawer: React.FC<PersonalDrawerProps> = ({
  period,
  journal,
  onTogglePeriodDay,
  onAddPeriod,
  onUpdatePeriod,
  onDeletePeriod,
  onClose,
  cloudUserLabel,
}) => {
  const [tab, setTab] = useState<PersonalTab>('all');
  const [periodMonth, setPeriodMonth] = useState(td());
  const [startInput, setStartInput] = useState('');
  const [endInput, setEndInput] = useState('');
  const [periodErr, setPeriodErr] = useState('');
  const [editingPeriod, setEditingPeriod] = useState<PeriodEntry | null>(null);
  const [editStart, setEditStart] = useState('');
  const [editEnd, setEditEnd] = useState('');
  const [journalQuarter, setJournalQuarter] = useState<number>(() =>
    Math.floor(new Date().getMonth() / 3)
  );
  const [selectedPixel, setSelectedPixel] = useState<{
    date: string;
    count: number;
  } | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const todayStr = td();

  // ---- Period Tracker calculations ----
  const recordedDays = new Set<string>();
  period.forEach((p) => {
    const endStr = p.end && p.end >= p.start ? p.end : p.start;
    for (
      let d = pd(p.start), e = pd(endStr);
      d <= e;
      d.setDate(d.getDate() + 1)
    ) {
      recordedDays.add(iso(d));
    }
  });

  const predictedDays = new Set<string>();
  const sortedPeriods = [...period].sort((a, b) =>
    a.start.localeCompare(b.start)
  );
  if (sortedPeriods.length >= 3) {
    const recent = sortedPeriods.slice(-7);
    const cycles: number[] = [];
    for (let i = 1; i < recent.length; i++) {
      cycles.push(
        (pd(recent[i].start).getTime() - pd(recent[i - 1].start).getTime()) /
          864e5
      );
    }
    const avgCycle = Math.round(
      cycles.reduce((a, b) => a + b, 0) / cycles.length
    );
    const recentLenSlice = sortedPeriods.slice(-6);
    const avgLen = Math.max(
      1,
      Math.round(
        recentLenSlice.reduce((acc, p) => {
          const endStr = p.end && p.end >= p.start ? p.end : p.start;
          return (
            acc + (pd(endStr).getTime() - pd(p.start).getTime()) / 864e5 + 1
          );
        }, 0) / recentLenSlice.length
      )
    );
    if (avgCycle >= 15 && avgCycle <= 60) {
      const nextStart = pd(sortedPeriods[sortedPeriods.length - 1].start);
      nextStart.setDate(nextStart.getDate() + avgCycle);
      for (let i = 0; i < avgLen; i++) {
        const k = iso(nextStart);
        if (!recordedDays.has(k)) predictedDays.add(k);
        nextStart.setDate(nextStart.getDate() + 1);
      }
    }
  }
  const nextPredictedStart = [...predictedDays].sort()[0];

  const pmDate = pd(periodMonth);
  const pmFirst = new Date(pmDate.getFullYear(), pmDate.getMonth(), 1);
  const pmDays = new Date(
    pmDate.getFullYear(),
    pmDate.getMonth() + 1,
    0
  ).getDate();

  const handleAddPeriod = (e: React.FormEvent) => {
    e.preventDefault();
    if (!startInput) {
      setPeriodErr('Please choose a start date.');
      return;
    }
    const finalEnd = endInput || startInput;
    if (finalEnd < startInput) {
      setPeriodErr("End date can't be before start date.");
      return;
    }
    onAddPeriod(startInput, finalEnd);
    setPeriodMonth(startInput);
    setStartInput('');
    setEndInput('');
    setPeriodErr('');
  };

  const handleSaveEditPeriod = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPeriod || !editStart) return;
    const finalEnd = editEnd && editEnd >= editStart ? editEnd : editStart;
    onUpdatePeriod(editingPeriod.id, editStart, finalEnd);
    setEditingPeriod(null);
  };

  // ---- Journal Insights & Activity Pixel Tracker ----
  const currentYear = new Date().getFullYear();
  const nonDrafts = journal.filter((j) => !j.draft);
  const countByDate: Record<string, number> = {};
  nonDrafts.forEach((j) => {
    countByDate[j.date] = (countByDate[j.date] || 0) + 1;
  });

  const activeDates = Object.keys(countByDate).sort();
  const yearDates = activeDates.filter((k) => k.startsWith(`${currentYear}-`));
  const entriesThisYear = yearDates.reduce(
    (sum, k) => sum + countByDate[k],
    0
  );
  const daysJournaledThisYear = yearDates.length;

  let longestStreak = 0;
  let run = 0;
  let prev: string | null = null;
  activeDates.forEach((k) => {
    if (prev && (pd(k).getTime() - pd(prev).getTime()) / 864e5 === 1) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prev = k;
  });

  let currentStreak = 0;
  for (
    let i = countByDate[todayStr] ? 0 : 1;
    Boolean(countByDate[dAgo(i)]);
    i++
  ) {
    currentStreak += 1;
  }

  const mostRecent = [...nonDrafts].sort(
    (a, b) => b.date.localeCompare(a.date) || (b.u || 0) - (a.u || 0)
  )[0];

  // Build Study-Heatmap-style quarter grid for the current year (Mon -> Sun rows)
  const QUARTER_META = [
    { label: 'Q1', range: 'Jan – Mar', startMonth: 0, endMonth: 2 },
    { label: 'Q2', range: 'Apr – Jun', startMonth: 3, endMonth: 5 },
    { label: 'Q3', range: 'Jul – Sep', startMonth: 6, endMonth: 8 },
    { label: 'Q4', range: 'Oct – Dec', startMonth: 9, endMonth: 11 },
  ] as const;

  const activeQ = QUARTER_META[journalQuarter] || QUARTER_META[3];
  const qStartDate = new Date(currentYear, activeQ.startMonth, 1);
  const qEndDate = new Date(currentYear, activeQ.endMonth + 1, 0);
  const qStartStr = iso(qStartDate);
  const qEndStr = iso(qEndDate);

  const qStartMonOffset = (qStartDate.getDay() + 6) % 7; // Mon=0 .. Sun=6
  const qGridMonday = new Date(qStartDate);
  qGridMonday.setDate(qStartDate.getDate() - qStartMonOffset);

  const qEndMonOffset = (qEndDate.getDay() + 6) % 7;
  const qGridSunday = new Date(qEndDate);
  qGridSunday.setDate(qEndDate.getDate() + (6 - qEndMonOffset));

  const cols =
    Math.round(
      (Math.round((qGridSunday.getTime() - qGridMonday.getTime()) / 864e5) + 1) /
        7
    ) || 13;

  const pixelShade = (count: number) => {
    if (count <= 0) return '#f3e6e9';
    if (count === 1) return '#fbd0da';
    if (count === 2) return '#f49bb1';
    if (count === 3) return '#de627f';
    return '#b03358';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-start bg-[#783246]/35 backdrop-blur-[5px]"
      role="dialog"
      aria-modal="true"
      aria-label="Personal"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[490px] h-full bg-[#fffcf4] border-r border-[#e6dcc0] shadow-2xl flex flex-col overflow-hidden text-[#4a3a36]"
      >
        {/* Header matching Study Hub */}
        <div className="px-5 pt-4 pb-3.5 shrink-0">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <Heart className="w-6 h-6 text-[#c1456a] mt-1" />
              <h1 className="font-script text-[2.4rem] leading-none text-[#6f8a56] m-0">
                Personal
              </h1>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Personal drawer"
              className="w-9 h-9 rounded-full bg-[#f3ead6] hover:bg-[#ffe1e7] text-[#4a3a36] flex items-center justify-center cursor-pointer"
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
                <span className="truncate">Private · Synced to {cloudUserLabel}</span>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#f3ead6] text-[#4a3a36] font-bold">
                  ○ Private
                </span>
                <span>Saved locally on this browser</span>
              </>
            )}
          </div>

          {/* Rounded Pill Tab Navigation matching Study Hub */}
          <div className="flex items-center gap-1 bg-[#f5ede0] border border-[#f0e2cc] rounded-full p-1 mt-3">
            {(
              [
                { id: 'all', label: 'All', Icon: Sparkles },
                { id: 'period', label: 'Period', Icon: Heart },
                { id: 'journal', label: 'Journal', Icon: BookOpen },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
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

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto cozy-scroll px-5 pb-6 space-y-3">
          {/* ==================== 1. PERIOD TRACKER (Study Hub Aesthetic + Cute Pixels) ==================== */}
          {(tab === 'all' || tab === 'period') && (
            <>
              {/* Compact Pixel Period Calendar Card */}
              <section className="rounded-2xl border border-[#f6cfd6] bg-[#fffdf7] p-4">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[#c1456a] text-sm">✦</span>
                    <h2 className="font-serif-italic text-[16px] font-bold text-[#3d2b28] m-0">
                      Period Tracker
                    </h2>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const prevM = pd(periodMonth);
                        prevM.setMonth(prevM.getMonth() - 1, 1);
                        setPeriodMonth(iso(prevM));
                      }}
                      aria-label="Previous month"
                      className="w-7 h-7 rounded-full border border-[#f6cfd6] bg-white hover:bg-[#fff2f5] text-[#c1456a] flex items-center justify-center cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="text-[13.5px] font-bold text-[#4a3a36] min-w-[104px] text-center">
                      {pmDate.toLocaleDateString('en-US', {
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const nextM = pd(periodMonth);
                        nextM.setMonth(nextM.getMonth() + 1, 1);
                        setPeriodMonth(iso(nextM));
                      }}
                      aria-label="Next month"
                      className="w-7 h-7 rounded-full border border-[#f6cfd6] bg-white hover:bg-[#fff2f5] text-[#c1456a] flex items-center justify-center cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Cute pixel-style 7-column calendar */}
                <div className="grid grid-cols-7 gap-1.5 my-2">
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((w, i) => (
                    <div
                      key={i}
                      className="text-center text-[12px] font-bold text-[#b8415f]"
                    >
                      {w}
                    </div>
                  ))}

                  {Array.from({ length: pmFirst.getDay() }).map((_, i) => (
                    <div key={`empty-${i}`} />
                  ))}

                  {Array.from({ length: pmDays }).map((_, idx) => {
                    const day = idx + 1;
                    const k = `${pmDate.getFullYear()}-${pad(
                      pmDate.getMonth() + 1
                    )}-${pad(day)}`;
                    const isRec = recordedDays.has(k);
                    const isPred = !isRec && predictedDays.has(k);
                    const isNow = k === todayStr;

                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => onTogglePeriodDay(k)}
                        aria-pressed={isRec}
                        aria-label={`${k}${
                          isRec
                            ? ', recorded period day (click to unmark)'
                            : ', unmarked (click to mark as period day)'
                        }`}
                        title={`${k}${
                          isRec
                            ? ' · recorded (click to unmark)'
                            : isPred
                            ? ' · estimated (click to mark)'
                            : ' · click to mark'
                        }`}
                        className={`aspect-square rounded-[6px] flex items-center justify-center transition-all cursor-pointer p-0 hover:scale-[1.06] active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c1456a] ${
                          isRec
                            ? 'bg-[#ffd3db] border border-[#dc6278] hover:bg-[#ffc3ce]'
                            : isPred
                            ? 'bg-white border border-dashed border-[#e27285] hover:bg-[#ffeef2]'
                            : 'bg-[#fff5f7] border border-[#f6e0e4] hover:bg-[#ffe8ee] hover:border-[#e796a6]'
                        } ${isNow ? 'ring-2 ring-[#7e9a68]' : ''}`}
                      >
                        {isRec ? (
                          <PixelHeart />
                        ) : isPred ? (
                          <PixelHeart faded />
                        ) : (
                          <span className="text-[12px] font-semibold text-[#a57b84] tabular-nums">
                            {day}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Small Legend & Optional Estimate */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#7c655e] mt-2.5 pt-2.5 border-t border-[#f6e8eb]">
                  <div className="flex items-center gap-3.5">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3.5 h-3.5 rounded-[3px] inline-block bg-[#ffd3db] border border-[#dc6278]" />
                      recorded
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3.5 h-3.5 rounded-[3px] inline-block bg-white border border-dashed border-[#e27285]" />
                      estimated
                    </span>
                  </div>
                  <span className="text-[12px] text-[#7c655e]">
                    {nextPredictedStart
                      ? `Next est: ${nextPredictedStart}`
                      : 'Tap a day to mark or unmark'}
                  </span>
                </div>
              </section>

              {/* Compact Log & Previous Cycles Card */}
              <section className="rounded-2xl border border-[#f6cfd6] bg-[#fffdf7] p-4 space-y-3">
                <h3 className="font-serif-italic text-[16px] font-bold text-[#3d2b28] m-0">
                  Log cycle dates
                </h3>

                <form onSubmit={handleAddPeriod} className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block">
                      <span className="block text-[12.5px] font-bold text-[#7c655e] mb-1">
                        Start date
                      </span>
                      <input
                        type="date"
                        value={startInput}
                        onChange={(e) => {
                          setStartInput(e.target.value);
                          setPeriodErr('');
                        }}
                        className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-[13.5px] focus:outline-none focus:border-[#9db38a]"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-[12.5px] font-bold text-[#7c655e] mb-1">
                        End date (optional)
                      </span>
                      <input
                        type="date"
                        value={endInput}
                        onChange={(e) => {
                          setEndInput(e.target.value);
                          setPeriodErr('');
                        }}
                        className="w-full rounded-xl border border-[#f6cfd6] bg-white px-3 py-2 text-[13.5px] focus:outline-none focus:border-[#9db38a]"
                      />
                    </label>
                  </div>

                  {periodErr && (
                    <p className="text-[12.5px] text-[#c0564b] font-semibold">
                      {periodErr}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#a9bf72] hover:bg-[#97ae60] text-[#2f3e1b] py-2 text-[13.5px] font-extrabold transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Log period
                  </button>
                </form>

                {/* Previous Recorded Dates */}
                {sortedPeriods.length > 0 && (
                  <div className="pt-2.5 border-t border-[#f6e8eb] space-y-2">
                    <div className="text-[12.5px] font-bold text-[#7c655e]">
                      Recorded dates
                    </div>
                    <div className="space-y-1.5 max-h-36 overflow-y-auto cozy-scroll pr-0.5">
                      {[...sortedPeriods].reverse().map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#fff3ea]/65 border border-[#f6cfd6] text-[13.5px]"
                        >
                          <span className="font-semibold text-[#3d2b28] tabular-nums">
                            {p.start}
                            {p.end && p.end !== p.start ? ` → ${p.end}` : ''}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPeriod(p);
                                setEditStart(p.start);
                                setEditEnd(p.end || p.start);
                              }}
                              aria-label="Edit period entry"
                              className="p-1.5 rounded-full hover:bg-[#ffe1e7] text-[#8c746c] hover:text-[#4a3a36] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeletePeriod(p.id)}
                              aria-label="Delete period entry"
                              className="p-1.5 rounded-full hover:bg-[#fde0e6] text-[#8c746c] hover:text-[#c0564b] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {editingPeriod && (
                  <form
                    onSubmit={handleSaveEditPeriod}
                    className="p-3 rounded-xl bg-[#fff4f6] border border-[#f4a9b8] space-y-2.5"
                  >
                    <div className="text-[12.5px] font-bold text-[#b03358]">
                      Edit recorded dates
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="date"
                        value={editStart}
                        onChange={(e) => setEditStart(e.target.value)}
                        className="rounded-xl border border-[#f6cfd6] bg-white px-2.5 py-1.5 text-[13px] focus:outline-none focus:border-[#9db38a]"
                      />
                      <input
                        type="date"
                        value={editEnd}
                        onChange={(e) => setEditEnd(e.target.value)}
                        className="rounded-xl border border-[#f6cfd6] bg-white px-2.5 py-1.5 text-[13px] focus:outline-none focus:border-[#9db38a]"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingPeriod(null)}
                        className="px-3.5 py-1 rounded-full border border-[#f6cfd6] bg-white text-[12.5px] font-bold cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-1 rounded-full bg-[#a9bf72] text-[#2f3e1b] text-[12.5px] font-extrabold cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  </form>
                )}
              </section>
            </>
          )}

          {/* ==================== 2. JOURNAL INSIGHTS & PIXEL TRACKER ==================== */}
          {(tab === 'all' || tab === 'journal') && (
            <>
              <section className="rounded-2xl border border-[#f6cfd6] bg-[#fffdf7] p-4">
                <div className="flex items-center gap-1.5 mb-2.5">
                  <BookOpen className="w-4 h-4 text-[#6f8a56]" />
                  <h2 className="font-serif-italic text-[16px] font-bold text-[#3d2b28] m-0">
                    Journal insights
                  </h2>
                </div>

                <div className="grid grid-cols-2 gap-2.5 mb-3">
                  <div className="rounded-xl border border-[#f6cfd6] bg-[#fffaf4] p-3">
                    <div className="text-[12.5px] text-[#7c655e] font-semibold">
                      Entries in {currentYear}
                    </div>
                    <div className="font-serif-display text-[22px] font-bold text-[#3d2b28] mt-0.5 tabular-nums leading-tight">
                      {entriesThisYear}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#f6cfd6] bg-[#fffaf4] p-3">
                    <div className="text-[12.5px] text-[#7c655e] font-semibold">
                      Days journaled
                    </div>
                    <div className="font-serif-display text-[22px] font-bold text-[#3d2b28] mt-0.5 tabular-nums leading-tight">
                      {daysJournaledThisYear}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#f6cfd6] bg-[#fffaf4] p-3">
                    <div className="flex items-center gap-1 text-[12.5px] text-[#7c655e] font-semibold">
                      <Flame className="w-3.5 h-3.5 text-[#c1456a]" />
                      <span>Current streak</span>
                    </div>
                    <div className="font-serif-display text-[22px] font-bold text-[#3d2b28] mt-0.5 tabular-nums leading-tight">
                      {currentStreak}{' '}
                      <span className="text-[13px] font-clean font-semibold">
                        {currentStreak === 1 ? 'day' : 'days'}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#f6cfd6] bg-[#fffaf4] p-3">
                    <div className="text-[12.5px] text-[#7c655e] font-semibold">
                      Longest streak
                    </div>
                    <div className="font-serif-display text-[22px] font-bold text-[#3d2b28] mt-0.5 tabular-nums leading-tight">
                      {longestStreak}{' '}
                      <span className="text-[13px] font-clean font-semibold">
                        {longestStreak === 1 ? 'day' : 'days'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-[13.5px] text-[#6d5953]">
                  <span className="font-bold">Most recent: </span>
                  {mostRecent ? (
                    <span>
                      {mostRecent.title} ·{' '}
                      <span className="tabular-nums">{mostRecent.date}</span>
                    </span>
                  ) : (
                    <span className="text-[#8c746c]">no entries yet</span>
                  )}
                </div>
              </section>

              {/* Enlarged Journal Activity Heatmap (Study Heatmap proportions in pink/red) */}
              <section className="rounded-2xl border border-[#f6cfd6] bg-[#fffdf7] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <CalendarIcon className="w-4 h-4 text-[#c1456a] shrink-0" />
                    <h2 className="font-serif-italic text-[16px] font-bold text-[#3d2b28] m-0">
                      Journal activity
                    </h2>
                    <span className="text-[12.5px] text-[#7c655e] font-semibold tabular-nums">
                      {currentYear} · {activeQ.range}
                    </span>
                  </div>

                  <div className="inline-flex items-center bg-[#f5ede0] border border-[#f0e2cc] rounded-full p-0.5 shrink-0">
                    {QUARTER_META.map((q, qIdx) => (
                      <button
                        key={q.label}
                        type="button"
                        onClick={() => {
                          setJournalQuarter(qIdx);
                          setSelectedPixel(null);
                        }}
                        className={`px-2.5 py-0.5 rounded-full text-[12px] font-bold transition-colors cursor-pointer ${
                          journalQuarter === qIdx
                            ? 'bg-[#ffc6d1] text-[#3d2b28]'
                            : 'text-[#6d5953] hover:text-[#3d2b28]'
                        }`}
                      >
                        {q.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-stretch gap-2">
                  {/* Weekday labels aligned to 7 Monday–Sunday rows */}
                  <div className="grid grid-rows-7 gap-[4px] text-[12px] font-semibold text-[#7c655e] shrink-0 select-none">
                    <span className="flex items-center leading-none">Mon</span>
                    <span />
                    <span className="flex items-center leading-none">Wed</span>
                    <span />
                    <span className="flex items-center leading-none">Fri</span>
                    <span />
                    <span className="flex items-center leading-none">Sun</span>
                  </div>

                  {/* Responsive square grid filling card width */}
                  <div
                    className="flex-1 grid gap-[4px]"
                    style={{
                      gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                    }}
                  >
                    {Array.from({ length: 7 }).map((_, row) =>
                      Array.from({ length: cols }).map((__, col) => {
                        const cellDate = new Date(qGridMonday);
                        cellDate.setDate(qGridMonday.getDate() + col * 7 + row);
                        const k = iso(cellDate);
                        if (k < qStartStr || k > qEndStr) {
                          return (
                            <div key={`${row}-${col}`} className="aspect-square" />
                          );
                        }
                        const count = countByDate[k] || 0;
                        const isSelected = selectedPixel?.date === k;
                        return (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setSelectedPixel({ date: k, count })}
                            onMouseEnter={() =>
                              setSelectedPixel({ date: k, count })
                            }
                            title={`${k}: ${count} ${
                              count === 1 ? 'entry' : 'entries'
                            }`}
                            aria-label={`${k}: ${count} ${
                              count === 1 ? 'entry' : 'entries'
                            }`}
                            style={{ backgroundColor: pixelShade(count) }}
                            className={`aspect-square w-full rounded-[4px] border-0 p-0 cursor-pointer transition-transform hover:ring-1 hover:ring-[#4a3a36] ${
                              isSelected ? 'ring-1 ring-[#3d2b28]' : ''
                            }`}
                          />
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Selected square info + Less -> More legend */}
                <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5 text-[12px] text-[#7c655e]">
                  <span className="tabular-nums font-semibold text-[#4a3a36]">
                    {selectedPixel
                      ? `${selectedPixel.date}: ${selectedPixel.count} ${
                          selectedPixel.count === 1 ? 'entry' : 'entries'
                        }`
                      : 'Tap a day for entries'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span>Less</span>
                    {[0, 1, 2, 3, 4].map((lv) => (
                      <span
                        key={lv}
                        style={{ backgroundColor: pixelShade(lv) }}
                        className="w-3 h-3 rounded-full inline-block"
                      />
                    ))}
                    <span>More</span>
                  </div>
                </div>
              </section>
            </>
          )}
        </div>
      </aside>
    </div>
  );
};

import React from 'react';
import { Pause, Play, Plus, RotateCcw, Square } from 'lucide-react';
import { Course, TimerState } from '../types';
import { clk, fm } from '../utils/storage';

interface StudyTimerWidgetProps {
  timer: TimerState;
  elapsedSecs: number;
  todaySavedSecs: number;
  dailyGoalMins: number;
  courses: Course[];
  onCourseChange: (courseId: string) => void;
  onDescChange: (desc: string) => void;
  onStart: () => void;
  onPause: () => void;
  onStopAndSave: () => void;
  onReset: () => void;
  onManualAdd: () => void;
  onDragHandlePointerDown: (e: React.PointerEvent<HTMLElement>) => void;
  isDragging?: boolean;
}

export const StudyTimerWidget: React.FC<StudyTimerWidgetProps> = ({
  timer,
  elapsedSecs,
  todaySavedSecs,
  dailyGoalMins,
  courses,
  onCourseChange,
  onDescChange,
  onStart,
  onPause,
  onStopAndSave,
  onReset,
  onManualAdd,
  onDragHandlePointerDown,
  isDragging = false,
}) => {
  const hasElapsed = timer.run || timer.acc > 0;
  const totalToday = todaySavedSecs + elapsedSecs;
  const goalSecs = Math.max(60, dailyGoalMins * 60);
  const circumference = 490;
  const progress = Math.min(1, totalToday / goalSecs);
  const dashOffset = circumference * (1 - progress);

  return (
    <section
      data-widget="timer"
      onPointerDown={onDragHandlePointerDown}
      className={`scrapbook-card timer-grid-bg w-[368px] max-w-full min-h-[536px] px-6 pt-7 pb-6 text-center select-none transition-shadow flex flex-col items-center md:cursor-grab md:active:cursor-grabbing ${
        isDragging ? 'shadow-2xl scale-[1.015] opacity-95' : ''
      }`}
    >

      {/* Hanging Course Selector Pill */}
      <div className="absolute -top-5 left-1/2 -translate-x-1/2 z-10">
        <select
          value={timer.course}
          onChange={(e) => onCourseChange(e.target.value)}
          aria-label="Choose a course"
          className="bg-[#fffaf0] border border-[#f6cfd6] rounded-full shadow-sm font-serif-italic font-semibold text-[13px] text-[#4a3a36] px-5 py-1.5 cursor-pointer focus:outline-none focus:border-[#9db38a] max-w-[250px] truncate"
        >
          <option value="">Choose a course</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.icon ? `${c.icon} ` : ''}
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Mode Badge */}
      <div className="inline-block bg-[#e9efdc] border border-[#d6e2c2] rounded-full px-7 py-1.5 text-[13px] font-bold text-[#4a5a30] mt-2 mb-3">
        study session
      </div>

      {/* Progress Ring + Elapsed Time */}
      <svg
        className="w-[216px] h-[216px] mx-auto block"
        viewBox="0 0 180 180"
        role="img"
        aria-label="Elapsed study time and daily goal progress"
      >
        <circle
          cx="90"
          cy="90"
          r="78"
          fill="none"
          stroke="#f9d3d9"
          strokeWidth="12"
        />
        <circle
          cx="90"
          cy="90"
          r="78"
          fill="none"
          stroke="#8fae7a"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform="rotate(-90 90 90)"
          style={{ transition: 'stroke-dashoffset 0.5s ease' }}
        />
        <text
          x="90"
          y="98"
          textAnchor="middle"
          className="font-serif-display font-semibold fill-[#3d2b28] text-[27px] tabular-nums"
        >
          {clk(elapsedSecs)}
        </text>
      </svg>

      {/* Status Caption */}
      <div className="font-serif-italic text-[#7e9a68] text-[17px] mt-1">
        {timer.run ? 'studying…' : timer.acc > 0 ? 'paused' : 'ready to study'}
      </div>

      <div className="text-[13px] text-[#8c746c] mt-0.5 tabular-nums font-medium">
        {fm(todaySavedSecs)} studied today · goal {dailyGoalMins}m
      </div>

      {/* Study Description */}
      <input
        type="text"
        value={timer.desc}
        onChange={(e) => onDescChange(e.target.value)}
        placeholder="What are you studying?"
        aria-label="What are you studying?"
        className="w-full mt-3.5 rounded-full border border-[#f6cfd6] bg-white px-4 py-2 text-center text-[13px] text-[#4a3a36] placeholder:text-[#b29b94] focus:outline-none focus:border-[#9db38a] select-text"
      />

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-center gap-2.5 mt-4">
        {timer.run ? (
          <button
            type="button"
            onClick={onPause}
            className="inline-flex items-center gap-2 rounded-full bg-[#a9bf72] hover:bg-[#97ae60] text-[#2f3e1b] px-5 py-2.5 text-[13px] font-extrabold shadow-xs transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
            Pause
          </button>
        ) : (
          <button
            type="button"
            onClick={onStart}
            className="inline-flex items-center gap-2 rounded-full bg-[#a9bf72] hover:bg-[#97ae60] text-[#2f3e1b] px-5 py-2.5 text-[13px] font-extrabold shadow-xs transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4" />
            {timer.acc > 0 ? 'Resume' : 'Start'}
          </button>
        )}

        {hasElapsed && (
          <>
            <button
              type="button"
              onClick={onStopAndSave}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#fde0e6] hover:bg-[#f9cbd5] text-[#b8415f] px-4 py-2.5 text-[13px] font-bold transition-colors cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              Stop &amp; save
            </button>
            <button
              type="button"
              onClick={onReset}
              title="Reset timer without saving"
              aria-label="Reset timer"
              className="inline-flex items-center justify-center rounded-full border border-[#f6cfd6] bg-white hover:bg-[#fff2f5] text-[#8c746c] w-9 h-9 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </>
        )}

        <button
          type="button"
          onClick={onManualAdd}
          title="Record a study session manually"
          aria-label="Record a study session manually"
          className="inline-flex items-center justify-center rounded-full bg-[#fde0e6] hover:bg-[#f9cbd5] text-[#b8415f] w-9 h-9 text-sm font-bold transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      <div className="font-serif-italic text-xs text-[#9a8279] mt-auto pt-4">
        every session is saved to your study insights
      </div>
    </section>
  );
};

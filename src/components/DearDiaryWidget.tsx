import React from 'react';
import { BookOpen, PenLine } from 'lucide-react';
import { JournalEntry } from '../types';
import { stripHtml, td } from '../utils/storage';

interface DearDiaryWidgetProps {
  entries: JournalEntry[];
  onWriteEntry: () => void;
  onBrowseJournal: () => void;
  onReadEntry: (entry: JournalEntry) => void;
  onDragHandlePointerDown: (e: React.PointerEvent<HTMLElement>) => void;
  isDragging?: boolean;
}

export const DearDiaryWidget: React.FC<DearDiaryWidgetProps> = ({
  entries,
  onWriteEntry,
  onBrowseJournal,
  onReadEntry,
  onDragHandlePointerDown,
  isDragging = false,
}) => {
  const todayStr = td();
  const sorted = [...entries].sort(
    (a, b) => b.date.localeCompare(a.date) || (b.u || 0) - (a.u || 0)
  );
  const todayEntry = sorted.find((e) => e.date === todayStr);
  const latest = todayEntry || sorted[0];
  const draftCount = entries.filter((e) => e.draft).length;
  const previewText = latest ? stripHtml(latest.html).slice(0, 210) : '';

  return (
    <section
      data-widget="diary"
      onPointerDown={onDragHandlePointerDown}
      className={`scrapbook-card w-[368px] max-w-full h-[448px] px-5 pt-3.5 pb-3.5 flex flex-col text-[#4a3a36] transition-shadow md:cursor-grab md:active:cursor-grabbing ${
        isDragging ? 'shadow-2xl scale-[1.015] opacity-95' : ''
      }`}
    >
      {/* Top Spacer matching TodayTodoWidget header row */}
      <div className="min-h-[28px] mb-1 shrink-0" />

      {/* Cursive Heading */}
      <div className="shrink-0 select-none">
        <h2
          className="font-script text-[2.65rem] text-[#b03358] text-center m-0 leading-[46px]"
          style={{ WebkitTextStroke: '0.5px currentColor' }}
        >
          Dear diary…
        </h2>
        <div className="mt-2.5 text-center font-extrabold text-[12.5px] tracking-[0.15em] text-[#7e9a68] leading-[20px]">
          {todayEntry ? "TODAY'S MEMORY" : 'DAILY JOURNAL'}
        </div>
      </div>

      {/* Entry Preview */}
      <div className="flex-1 min-h-0 overflow-hidden mt-2.5">
        {latest ? (
          <button
            type="button"
            onClick={() => onReadEntry(latest)}
            className="w-full text-left cursor-pointer group focus:outline-none rounded-xl p-1.5 -m-1.5 hover:bg-[#fde8ef]/60 transition-colors"
          >
            <div className="flex items-baseline justify-between gap-2 leading-snug">
              <span className="font-bold text-[15px] text-[#3d2b28] group-hover:text-[#b03358] truncate">
                {latest.mood ? `${latest.mood} ` : ''}
                {latest.title}
              </span>
              <span className="text-[12.5px] text-[#8c746c] shrink-0 tabular-nums">
                {latest.date}
                {latest.draft ? ' · draft' : ''}
              </span>
            </div>
            <p className="text-[14.5px] leading-[1.6] text-[#5d4a45] line-clamp-6 mt-1.5">
              {previewText || 'Click to open and read this entry…'}
            </p>
          </button>
        ) : (
          <div className="mt-8 text-center px-3">
            <p className="text-[14.5px] leading-relaxed text-[#7c655e] font-semibold">
              Your diary is blank.
            </p>
            <p className="text-[14.5px] leading-relaxed text-[#8c746c] mt-1.5">
              Capture a thought, study reflection, or memory ♡
            </p>
          </div>
        )}
      </div>

      {/* Bottom Action Row */}
      <div className="pt-2.5 pb-1 mt-auto border-t border-dashed border-[#f3bfca]">
        {draftCount > 0 && (
          <div className="text-[12.5px] text-[#8c746c] leading-snug text-center mb-1.5">
            {draftCount} draft{draftCount > 1 ? 's' : ''} saved
          </div>
        )}
        <div className="flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onWriteEntry}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#a9bf72] hover:bg-[#97ae60] text-[#2f3e1b] px-4 py-2 text-[13.5px] font-extrabold transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
          >
            <PenLine className="w-4 h-4" />
            Write Today&apos;s Entry
          </button>
          <button
            type="button"
            onClick={onBrowseJournal}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#f4a9b8] bg-white hover:bg-[#fff2f5] text-[#4a3a36] px-4 py-2 text-[13.5px] font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4" />
            Browse
          </button>
        </div>
      </div>
    </section>
  );
};

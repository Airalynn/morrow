import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Download,
  ImagePlus,
  Maximize2,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { Course, JournalAttachment, JournalEntry } from '../types';
import { MOODS, iso, pd, stripHtml, td, uid } from '../utils/storage';

interface JournalModalProps {
  entries: JournalEntry[];
  courses: Course[];
  initialMode?: 'list' | 'new' | 'read';
  initialEntryId?: string | null;
  onSaveEntry: (entry: JournalEntry, isNew: boolean) => void;
  onDeleteEntry: (id: string) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const JournalModal: React.FC<JournalModalProps> = ({
  entries,
  courses,
  initialMode = 'list',
  initialEntryId = null,
  onSaveEntry,
  onDeleteEntry,
  onClose,
  onToast,
}) => {
  const [view, setView] = useState<'list' | 'edit' | 'read'>(
    initialMode === 'new'
      ? 'edit'
      : initialMode === 'read' && initialEntryId
      ? 'read'
      : 'list'
  );
  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [showCal, setShowCal] = useState(false);
  const [calMonth, setCalMonth] = useState(td());

  // Reading state
  const [readId, setReadId] = useState<string | null>(initialEntryId);

  // Lightbox image viewer state
  const [lightbox, setLightbox] = useState<{
    images: string[];
    index: number;
    date: string;
    title: string;
  } | null>(null);

  // Editor state
  const [isNew, setIsNew] = useState(initialMode === 'new');
  const [editId, setEditId] = useState('');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(td());
  const [mood, setMood] = useState('');
  const [course, setCourse] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [imgs, setImgs] = useState<string[]>([]);
  const [files, setFiles] = useState<JournalAttachment[]>([]);
  const [draft, setDraft] = useState(false);
  const [editorError, setEditorError] = useState('');
  const editorRef = useRef<HTMLDivElement>(null);
  const [initialHtml, setInitialHtml] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (lightbox) {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          setLightbox(null);
          return;
        }
        if (lightbox.images.length > 1 && e.key === 'ArrowLeft') {
          e.preventDefault();
          setLightbox((prev) =>
            prev
              ? {
                  ...prev,
                  index:
                    (prev.index - 1 + prev.images.length) %
                    prev.images.length,
                }
              : null
          );
          return;
        }
        if (lightbox.images.length > 1 && e.key === 'ArrowRight') {
          e.preventDefault();
          setLightbox((prev) =>
            prev
              ? {
                  ...prev,
                  index: (prev.index + 1) % prev.images.length,
                }
              : null
          );
          return;
        }
        return;
      }
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, lightbox]);

  const handleDownloadLightboxImage = async () => {
    if (!lightbox) return;
    const src = lightbox.images[lightbox.index];
    if (!src) return;

    const mimeMatch = src.match(/^data:image\/([a-zA-Z0-9+.-]+);/);
    const rawExt = mimeMatch ? mimeMatch[1].toLowerCase() : 'jpg';
    const ext = rawExt === 'jpeg' ? 'jpg' : rawExt === 'svg+xml' ? 'svg' : rawExt;
    const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(lightbox.date)
      ? lightbox.date
      : td();
    const filename = `journal-${safeDate}-${lightbox.index + 1}.${ext}`;

    try {
      const res = await fetch(src);
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      onToast(`Saved ${filename}`);
    } catch {
      const link = document.createElement('a');
      link.href = src;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      onToast(`Saved ${filename}`);
    }
  };

  useEffect(() => {
    if (view === 'edit' && editorRef.current) {
      editorRef.current.innerHTML = initialHtml;
    }
  }, [view, initialHtml]);

  const startNew = () => {
    setIsNew(true);
    setEditId('');
    setTitle('');
    setDate(td());
    setMood('');
    setCourse('');
    setTagsInput('');
    setImgs([]);
    setFiles([]);
    setDraft(false);
    setEditorError('');
    setInitialHtml('');
    setView('edit');
  };

  const startEdit = (entry: JournalEntry) => {
    setIsNew(false);
    setEditId(entry.id);
    setTitle(entry.title);
    setDate(entry.date);
    setMood(entry.mood || '');
    setCourse(entry.course || '');
    setTagsInput((entry.tags || []).join(', '));
    setImgs(entry.imgs ? [...entry.imgs] : []);
    setFiles(entry.files ? [...entry.files] : []);
    setDraft(Boolean(entry.draft));
    setEditorError('');
    setInitialHtml(entry.html || '');
    setView('edit');
  };

  const openRead = (id: string) => {
    setReadId(id);
    setView('read');
  };

  const formatDoc = (cmd: string) => {
    editorRef.current?.focus();
    if (cmd === 'h3') {
      document.execCommand('formatBlock', false, 'h3');
    } else {
      document.execCommand(cmd);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    selected.forEach((file) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 800 / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setImgs((prev) => [...prev, canvas.toDataURL('image/jpeg', 0.72)]);
        }
        URL.revokeObjectURL(url);
      };
      img.src = url;
    });
    e.target.value = '';
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    selected.forEach((file) => {
      if (file.size > 1.5e6) {
        onToast(`${file.name} is over 1.5 MB`);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setFiles((prev) => [...prev, { n: file.name, d: reader.result as string }]);
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setEditorError('Please add a title for your journal entry.');
      return;
    }
    const html = editorRef.current?.innerHTML ?? initialHtml;
    const entry: JournalEntry = {
      id: isNew ? uid() : editId,
      title: trimmed,
      date: date || td(),
      mood,
      course,
      tags: tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      html,
      imgs,
      files,
      draft,
      u: Date.now(),
    };
    onSaveEntry(entry, isNew);
    setView('list');
  };

  const allTags = Array.from(new Set(entries.flatMap((j) => j.tags || []))).sort();
  const getCourse = (id?: string) => courses.find((c) => c.id === id);

  const filteredEntries = entries
    .filter((j) => {
      const q = search.trim().toLowerCase();
      if (q) {
        const hay = `${j.title} ${stripHtml(j.html)} ${(j.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (tagFilter && !(j.tags || []).includes(tagFilter)) return false;
      if (dateFilter && j.date !== dateFilter) return false;
      if (courseFilter && j.course !== courseFilter) return false;
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date) || (b.u || 0) - (a.u || 0));

  const readEntry = entries.find((e) => e.id === readId);

  // Calendar grid helper inside Journal browse
  const calD = pd(calMonth);
  const calFirst = new Date(calD.getFullYear(), calD.getMonth(), 1);
  const calLast = new Date(calD.getFullYear(), calD.getMonth() + 1, 0);
  const calOffset = calFirst.getDay();
  const calCells = Math.ceil((calOffset + calLast.getDate()) / 7) * 7;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#783246]/35 backdrop-blur-[5px] p-3 md:p-6 font-clean"
      role="dialog"
      aria-modal="true"
      aria-label="Journal"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-[min(980px,96vw)] h-[min(90vh,820px)] rounded-[24px] border border-[#e6dcc0] bg-[#fffcf4] shadow-2xl flex flex-col overflow-hidden text-[#4a3a36]"
      >
        {/* Top Bar (clean readable typography) */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#f3e3d4] bg-[#fffaf0] shrink-0">
          {view === 'list' ? (
            <>
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-5 h-5 text-[#7e9a68]" />
                <h2 className="text-[22px] font-extrabold text-[#3d2b28] m-0">
                  Journal
                </h2>
                <span className="text-[13.5px] text-[#8c746c] hidden sm:inline">
                  {entries.length} {entries.length === 1 ? 'entry' : 'entries'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={startNew}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#a9bf72] hover:bg-[#97ae60] text-[#2f3e1b] text-[13.5px] font-extrabold transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  New entry
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close journal"
                  className="w-8 h-8 rounded-full bg-[#fff3ea] hover:bg-[#ffe1e7] text-[#4a3a36] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setView('list')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#f6cfd6] bg-white hover:bg-[#fff2f5] text-[13.5px] font-bold text-[#4a3a36] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                All entries
              </button>
              <div className="text-[16px] font-extrabold text-[#3d2b28]">
                {view === 'edit'
                  ? isNew
                    ? 'New journal entry'
                    : 'Edit journal entry'
                  : 'Reading entry'}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close journal"
                className="w-8 h-8 rounded-full bg-[#fff3ea] hover:bg-[#ffe1e7] text-[#4a3a36] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </>
          )}
        </div>

        {/* LIST VIEW */}
        {view === 'list' && (
          <div className="flex-1 min-h-0 overflow-y-auto cozy-scroll p-5 space-y-4">
            {/* Search & Filters Bar */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-[#9a8279] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search title, text, or tags..."
                  className="w-full rounded-full border border-[#f6cfd6] bg-white pl-9 pr-3.5 py-2 text-[13.5px] focus:outline-none focus:border-[#9db38a]"
                />
              </div>

              <select
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
                aria-label="Filter by tag"
                className="rounded-full border border-[#f6cfd6] bg-white px-3.5 py-2 text-[13.5px] focus:outline-none focus:border-[#9db38a]"
              >
                <option value="">All tags</option>
                {allTags.map((t) => (
                  <option key={t} value={t}>
                    #{t}
                  </option>
                ))}
              </select>

              {courses.length > 0 && (
                <select
                  value={courseFilter}
                  onChange={(e) => setCourseFilter(e.target.value)}
                  aria-label="Filter by course"
                  className="rounded-full border border-[#f6cfd6] bg-white px-3.5 py-2 text-[13.5px] focus:outline-none focus:border-[#9db38a]"
                >
                  <option value="">All courses</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}

              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter by date"
                className="rounded-full border border-[#f6cfd6] bg-white px-3.5 py-2 text-[13.5px] focus:outline-none focus:border-[#9db38a]"
              />

              <button
                type="button"
                onClick={() => setShowCal((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[13.5px] font-bold cursor-pointer ${
                  showCal
                    ? 'border-[#9db38a] bg-[#e9efdc] text-[#3d4f22]'
                    : 'border-[#f6cfd6] bg-white text-[#4a3a36] hover:bg-[#fff2f5]'
                }`}
              >
                <CalendarIcon className="w-4 h-4" />
                {showCal ? 'Hide calendar' : 'Browse by date'}
              </button>

              {(search || tagFilter || dateFilter || courseFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setTagFilter('');
                    setDateFilter('');
                    setCourseFilter('');
                  }}
                  className="rounded-full border border-[#f6cfd6] bg-white hover:bg-[#fff2f5] px-3.5 py-2 text-[13.5px] font-bold text-[#b8415f] cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Optional Calendar Date Browser */}
            {showCal && (
              <div className="rounded-2xl border border-[#f6cfd6] bg-[#fffdf7] p-4">
                <div className="flex items-center justify-between mb-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      const prev = pd(calMonth);
                      prev.setMonth(prev.getMonth() - 1, 1);
                      setCalMonth(iso(prev));
                    }}
                    className="w-8 h-8 rounded-full border border-[#f6cfd6] bg-white flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-[14px] font-extrabold">
                    {calD.toLocaleDateString('en-US', {
                      month: 'long',
                      year: 'numeric',
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = pd(calMonth);
                      next.setMonth(next.getMonth() + 1, 1);
                      setCalMonth(iso(next));
                    }}
                    className="w-8 h-8 rounded-full border border-[#f6cfd6] bg-white flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-7 gap-1 text-center text-[12px] font-bold text-[#8c746c] mb-1.5">
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((w, idx) => (
                    <span key={idx}>{w}</span>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {Array.from({ length: calCells }).map((_, idx) => {
                    const cellD = new Date(
                      calD.getFullYear(),
                      calD.getMonth(),
                      1 - calOffset + idx
                    );
                    const k = iso(cellD);
                    const inMonth = cellD.getMonth() === calD.getMonth();
                    const count = entries.filter((j) => j.date === k).length;
                    const selected = dateFilter === k;
                    return (
                      <button
                        key={k}
                        type="button"
                        disabled={!inMonth}
                        onClick={() => setDateFilter(selected ? '' : k)}
                        className={`h-9 rounded-lg text-[13px] flex items-center justify-center gap-1 transition-colors ${
                          !inMonth
                            ? 'opacity-25 cursor-default'
                            : selected
                            ? 'bg-[#ffc6d1] font-extrabold text-[#3d2b28] cursor-pointer'
                            : count > 0
                            ? 'bg-[#e9efdc] hover:bg-[#dce8be] font-bold text-[#3d4f22] cursor-pointer'
                            : 'bg-white hover:bg-[#fff2f5] cursor-pointer'
                        }`}
                      >
                        <span>{cellD.getDate()}</span>
                        {count > 0 && inMonth && (
                          <span className="text-[11px]">📓</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Equal-Sized Cards Grid */}
            {filteredEntries.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-[#f6cfd6] bg-[#fffdf7] py-12 px-6 text-center">
                <p className="text-[15px] text-[#8c746c] mb-3.5">
                  {entries.length === 0
                    ? 'Your diary is blank. Start with how today went.'
                    : 'No journal entries match your filters.'}
                </p>
                {entries.length === 0 && (
                  <button
                    type="button"
                    onClick={startNew}
                    className="px-5 py-2 rounded-full bg-[#a9bf72] text-[#2f3e1b] text-[13.5px] font-extrabold cursor-pointer"
                  >
                    Write your first entry
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredEntries.map((entry) => {
                  const courseObj = getCourse(entry.course);
                  const preview = stripHtml(entry.html);
                  return (
                    <article
                      key={entry.id}
                      style={{
                        borderLeft: `5px solid ${courseObj?.color || '#9db38a'}`,
                      }}
                      className="h-[348px] bg-[#fffdf7] border border-[#f6cfd6] rounded-2xl p-4 flex flex-col overflow-hidden shadow-2xs"
                    >
                      {/* Metadata line */}
                      <div className="flex items-center justify-between gap-2 text-[12.5px] text-[#8c746c] shrink-0">
                        <span className="tabular-nums font-semibold">
                          {entry.date}
                          {entry.mood ? ` · ${entry.mood}` : ''}
                        </span>
                        {entry.draft && (
                          <span className="text-[12px] font-bold text-[#b03358] bg-[#fde0e6] px-2.5 py-0.5 rounded-full">
                            draft
                          </span>
                        )}
                      </div>

                      {/* Single-line Title */}
                      <h3 className="text-[17px] font-extrabold text-[#3d2b28] truncate mt-1.5 mb-2 shrink-0">
                        {entry.title}
                      </h3>

                      {/* Consistent Thumbnail Slot */}
                      <div className="h-[88px] flex gap-1.5 shrink-0">
                        {entry.imgs && entry.imgs.length > 0 ? (
                          entry.imgs.slice(0, 3).map((src, i) => (
                            <img
                              key={i}
                              src={src}
                              alt=""
                              className="flex-1 min-w-0 h-[88px] object-cover rounded-lg border border-[#f6cfd6]"
                            />
                          ))
                        ) : (
                          <div className="flex-1 h-[88px] rounded-lg bg-[#fdf0f3] border border-dashed border-[#f4a9b8] flex items-center justify-center text-[13px] font-semibold text-[#c98c9b]">
                            {courseObj ? courseObj.name : 'Memory'}
                          </div>
                        )}
                      </div>

                      {/* Fixed 3-line preview */}
                      <p className="text-[14px] text-[#5d4a45] leading-[1.55] line-clamp-3 mt-3 mb-1 overflow-hidden">
                        {preview || 'No text content yet.'}
                      </p>

                      {/* Single-line tags / attachments summary */}
                      <div className="text-[12.5px] text-[#8c746c] truncate mt-auto mb-2.5 shrink-0">
                        {(entry.tags || []).slice(0, 3).map((t) => `#${t}`).join('  ')}
                        {entry.files && entry.files.length > 0
                          ? `${entry.tags?.length ? ' · ' : ''}📎 ${entry.files.length}`
                          : ''}
                      </div>

                      {/* Bottom-aligned action bar */}
                      <div className="flex items-center gap-1.5 pt-2.5 border-t border-[#f6e8eb] shrink-0">
                        <button
                          type="button"
                          onClick={() => openRead(entry.id)}
                          className="flex-1 py-1.5 rounded-full bg-[#e9efdc] hover:bg-[#dce8be] text-[#3d4f22] text-[13.5px] font-bold transition-colors cursor-pointer"
                        >
                          Read
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(entry)}
                          aria-label={`Edit ${entry.title}`}
                          className="px-3 py-1.5 rounded-full border border-[#f6cfd6] bg-white hover:bg-[#fff2f5] text-[13.5px] font-bold text-[#4a3a36] cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(entry.id)}
                          aria-label={`Delete ${entry.title}`}
                          className="p-2 rounded-full border border-[#f6cfd6] bg-white hover:bg-[#fde0e6] text-[#8c746c] hover:text-[#b8415f] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* READ VIEW */}
        {view === 'read' && readEntry && (
          <div className="flex-1 min-h-0 overflow-y-auto cozy-scroll p-6 md:p-8 bg-[#fffdf7]">
            <div className="max-w-3xl mx-auto">
              <div className="flex flex-wrap items-center gap-2 text-[13.5px] text-[#8c746c] mb-2.5">
                <span className="font-bold tabular-nums">{readEntry.date}</span>
                {readEntry.mood && <span>· {readEntry.mood}</span>}
                {getCourse(readEntry.course) && (
                  <span>· {getCourse(readEntry.course)?.name}</span>
                )}
                {readEntry.draft && <span>· Draft</span>}
              </div>

              <h1 className="text-[26px] md:text-[32px] font-extrabold text-[#3d2b28] mb-3 leading-snug">
                {readEntry.title}
              </h1>

              {readEntry.tags && readEntry.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 text-[13.5px] text-[#7e9a68] font-bold mb-5">
                  {readEntry.tags.map((t, i) => (
                    <span key={i}>#{t}</span>
                  ))}
                </div>
              )}

              <div
                className="journal-reader-body whitespace-pre-wrap"
                dangerouslySetInnerHTML={{ __html: readEntry.html || '' }}
              />

              {readEntry.imgs && readEntry.imgs.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 mt-6">
                  {readEntry.imgs.map((src, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() =>
                        setLightbox({
                          images: readEntry.imgs || [],
                          index: i,
                          date: readEntry.date,
                          title: readEntry.title,
                        })
                      }
                      aria-label={`View image ${i + 1} of ${readEntry.imgs?.length || 1}`}
                      className="group relative block w-full overflow-hidden rounded-xl border-4 border-white shadow-md bg-[#fffaf0] cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-[#e89fb1]"
                    >
                      <img
                        src={src}
                        alt={`${readEntry.title} photo ${i + 1}`}
                        className="w-full h-56 sm:h-52 object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                      />
                      <span className="pointer-events-none absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-[#fffcf4]/90 border border-[#f6cfd6] px-2 py-1 text-[11px] font-bold text-[#4a3a36] opacity-0 group-hover:opacity-100 transition-opacity shadow-xs">
                        <Maximize2 className="w-3 h-3 text-[#b8415f]" />
                        View
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {readEntry.files && readEntry.files.length > 0 && (
                <div className="mt-6 space-y-2">
                  <div className="text-[13.5px] font-extrabold text-[#8c746c]">
                    Attachments
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {readEntry.files.map((f, i) => (
                      <a
                        key={i}
                        href={f.d}
                        download={f.n}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#f6cfd6] bg-white hover:bg-[#fff2f5] text-[13.5px] font-bold text-[#4a3a36]"
                      >
                        <Download className="w-4 h-4 text-[#7e9a68]" />
                        {f.n}
                      </a>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 mt-8 pt-4 border-t border-[#f3e3d4]">
                <button
                  type="button"
                  onClick={() => setView('list')}
                  className="px-4 py-2 rounded-full border border-[#f6cfd6] bg-white text-[13.5px] font-bold cursor-pointer"
                >
                  Back to timeline
                </button>
                <button
                  type="button"
                  onClick={() => startEdit(readEntry)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#a9bf72] text-[#2f3e1b] text-[13.5px] font-extrabold cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                  Edit entry
                </button>
              </div>
            </div>
          </div>
        )}

        {/* EDIT VIEW */}
        {view === 'edit' && (
          <form
            onSubmit={handleSave}
            className="flex-1 min-h-0 overflow-y-auto cozy-scroll p-5 md:p-7"
          >
            <div className="max-w-3xl mx-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setEditorError('');
                  }}
                  placeholder="Entry title..."
                  className="sm:col-span-2 rounded-xl border border-[#f0dfd0] bg-[#fffdf7] px-3.5 py-2.5 text-[17px] font-bold focus:outline-none focus:border-[#9db38a]"
                />
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="rounded-xl border border-[#f0dfd0] bg-[#fffdf7] px-3.5 py-2 text-[13.5px] font-semibold focus:outline-none focus:border-[#9db38a]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <select
                  value={mood}
                  onChange={(e) => setMood(e.target.value)}
                  aria-label="Mood"
                  className="rounded-xl border border-[#f0dfd0] bg-[#fffdf7] px-3 py-2 text-[13.5px] focus:outline-none focus:border-[#9db38a]"
                >
                  <option value="">Mood (optional)</option>
                  {MOODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>

                <select
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                  aria-label="Course"
                  className="rounded-xl border border-[#f0dfd0] bg-[#fffdf7] px-3 py-2 text-[13.5px] focus:outline-none focus:border-[#9db38a]"
                >
                  <option value="">No course</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="tags, comma separated"
                  className="sm:col-span-2 rounded-xl border border-[#f0dfd0] bg-[#fffdf7] px-3 py-2 text-[13.5px] focus:outline-none focus:border-[#9db38a]"
                />
              </div>

              {/* Clean formatting toolbar */}
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { cmd: 'bold', label: 'B' },
                  { cmd: 'italic', label: 'I' },
                  { cmd: 'h3', label: 'Heading' },
                  { cmd: 'insertUnorderedList', label: '• List' },
                  { cmd: 'insertOrderedList', label: '1. List' },
                ].map((b) => (
                  <button
                    key={b.cmd}
                    type="button"
                    onClick={() => formatDoc(b.cmd)}
                    className="px-3 py-1.5 rounded-lg border border-[#f0dfd0] bg-white hover:bg-[#fff2f5] text-[13.5px] font-bold cursor-pointer"
                  >
                    {b.label}
                  </button>
                ))}
              </div>

              {/* Plain warm-cream clean writing area (no lines or grids behind text!) */}
              <div
                ref={editorRef}
                contentEditable
                suppressContentEditableWarning
                aria-label="Journal writing area"
                className="journal-editor-area"
              />

              {/* Media & Draft Controls */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#f6cfd6] bg-white hover:bg-[#fff2f5] text-[13.5px] font-bold cursor-pointer">
                  <ImagePlus className="w-4 h-4 text-[#b8415f]" />
                  Add images
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    hidden
                    onChange={handleImageUpload}
                  />
                </label>

                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#f6cfd6] bg-white hover:bg-[#fff2f5] text-[13.5px] font-bold cursor-pointer">
                  <Paperclip className="w-4 h-4 text-[#7e9a68]" />
                  Attach files (PDF, docs)
                  <input
                    type="file"
                    multiple
                    hidden
                    onChange={handleFileUpload}
                  />
                </label>

                <label className="inline-flex items-center gap-2 text-[13.5px] font-bold cursor-pointer ml-auto">
                  <input
                    type="checkbox"
                    checked={draft}
                    onChange={(e) => setDraft(e.target.checked)}
                    className="w-4 h-4 accent-[#7e9a68] cursor-pointer"
                  />
                  Save as draft
                </label>
              </div>

              {/* Preview uploaded images & files */}
              {(imgs.length > 0 || files.length > 0) && (
                <div className="space-y-2.5 pt-1">
                  {imgs.length > 0 && (
                    <div className="flex flex-wrap gap-3">
                      {imgs.map((src, i) => (
                        <div
                          key={i}
                          className="bg-white p-1.5 pb-5 rounded shadow-sm border border-[#f6cfd6] relative"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setLightbox({
                                images: imgs,
                                index: i,
                                date: date || td(),
                                title: title.trim() || 'Journal image',
                              })
                            }
                            aria-label={`Preview image ${i + 1}`}
                            className="block cursor-zoom-in rounded-xs overflow-hidden focus:outline-none focus:ring-2 focus:ring-[#e89fb1]"
                          >
                            <img
                              src={src}
                              alt={`Attachment ${i + 1}`}
                              className="w-24 h-20 object-cover rounded-xs hover:opacity-90 transition-opacity"
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setImgs((prev) => prev.filter((_, idx) => idx !== i))
                            }
                            className="absolute bottom-0.5 right-1.5 text-[12px] font-bold text-[#c0564b] cursor-pointer"
                          >
                            remove
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {files.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {files.map((f, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#fff3ea] border border-[#f6cfd6] text-[13px] font-semibold"
                        >
                          📎 {f.n}
                          <button
                            type="button"
                            onClick={() =>
                              setFiles((prev) =>
                                prev.filter((_, idx) => idx !== i)
                              )
                            }
                            className="text-[#c0564b] font-bold cursor-pointer"
                          >
                            ✕
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {editorError && (
                <p className="text-[13.5px] text-[#c0564b] font-semibold">
                  {editorError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setView('list')}
                  className="px-4 py-2 rounded-full border border-[#f6cfd6] bg-white text-[13.5px] font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-[#7e9a68] hover:bg-[#6d8858] text-white text-[13.5px] font-extrabold cursor-pointer"
                >
                  Save entry
                </button>
              </div>
            </div>
          </form>
        )}
        {/* IMAGE LIGHTBOX GALLERY VIEWER */}
        {lightbox && lightbox.images[lightbox.index] && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Journal image viewer"
            onClick={(e) => {
              e.stopPropagation();
              setLightbox(null);
            }}
            className="fixed inset-0 z-[70] flex flex-col items-center justify-between bg-[#3d1c26]/75 backdrop-blur-md p-3 sm:p-6"
          >
            {/* Top Bar: Counter + Save + Close */}
            <div className="w-full max-w-5xl flex items-center justify-between gap-3 shrink-0">
              <div
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-2 rounded-full bg-[#fffaf0]/95 border border-[#f6cfd6] px-3.5 py-1.5 shadow-md text-[13px] font-bold text-[#4a3a36]"
              >
                <span className="tabular-nums text-[#b8415f]">
                  {lightbox.index + 1} / {lightbox.images.length}
                </span>
                <span className="hidden sm:inline text-[#8c746c] font-semibold truncate max-w-[260px]">
                  · {lightbox.title}
                </span>
              </div>

              <div
                onClick={(e) => e.stopPropagation()}
                className="flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={() => void handleDownloadLightboxImage()}
                  aria-label="Save image"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#fffaf0] hover:bg-[#e9efdc] border border-[#f6cfd6] px-3.5 py-2 text-[13px] font-extrabold text-[#3d4f22] shadow-md transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4 text-[#7e9a68]" />
                  <span>Save image</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLightbox(null)}
                  aria-label="Close image viewer"
                  className="w-9 h-9 rounded-full bg-[#fffaf0] hover:bg-[#ffe1e7] border border-[#f6cfd6] text-[#4a3a36] shadow-md flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Center Stage: Left Arrow + Framed Image + Right Arrow */}
            <div className="relative flex-1 min-h-0 w-full max-w-5xl flex items-center justify-center gap-2 sm:gap-4 py-3">
              {lightbox.images.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightbox((prev) =>
                      prev
                        ? {
                            ...prev,
                            index:
                              (prev.index - 1 + prev.images.length) %
                              prev.images.length,
                          }
                        : null
                    );
                  }}
                  aria-label="Previous image"
                  className="absolute left-1 sm:static z-10 w-10 h-10 sm:w-11 sm:h-11 shrink-0 rounded-full bg-[#fffaf0]/95 hover:bg-[#fff2f5] border border-[#f6cfd6] text-[#4a3a36] shadow-lg flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}

              <div
                onClick={(e) => e.stopPropagation()}
                className="relative max-w-full max-h-full flex items-center justify-center rounded-2xl bg-[#fffcf4] border border-[#f6cfd6] p-2 sm:p-3 shadow-2xl"
              >
                <img
                  key={`${lightbox.index}-${lightbox.images[lightbox.index].slice(0, 32)}`}
                  src={lightbox.images[lightbox.index]}
                  alt={`${lightbox.title} (${lightbox.index + 1} of ${lightbox.images.length})`}
                  className="max-w-[88vw] sm:max-w-[76vw] max-h-[72vh] w-auto h-auto object-contain rounded-xl select-none"
                />
              </div>

              {lightbox.images.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightbox((prev) =>
                      prev
                        ? {
                            ...prev,
                            index: (prev.index + 1) % prev.images.length,
                          }
                        : null
                    );
                  }}
                  aria-label="Next image"
                  className="absolute right-1 sm:static z-10 w-10 h-10 sm:w-11 sm:h-11 shrink-0 rounded-full bg-[#fffaf0]/95 hover:bg-[#fff2f5] border border-[#f6cfd6] text-[#4a3a36] shadow-lg flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
            </div>

            {/* Bottom Scrapbook Caption / Thumbnail Dots */}
            <div className="w-full max-w-5xl flex items-center justify-center shrink-0">
              <div
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-2.5 rounded-full bg-[#fffaf0]/95 border border-[#f6cfd6] px-4 py-1.5 shadow-md text-[12.5px] font-semibold text-[#6d5953]"
              >
                <span className="tabular-nums">{lightbox.date}</span>
                {lightbox.images.length > 1 && (
                  <div className="flex items-center gap-1.5 pl-1 border-l border-[#f3e3d4]">
                    {lightbox.images.map((_, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() =>
                          setLightbox((prev) =>
                            prev ? { ...prev, index: i } : null
                          )
                        }
                        aria-label={`Jump to image ${i + 1}`}
                        className={`h-2 rounded-full transition-all cursor-pointer ${
                          i === lightbox.index
                            ? 'w-5 bg-[#d86b86]'
                            : 'w-2 bg-[#f3ccd6] hover:bg-[#e89fb1]'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

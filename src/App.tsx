import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Calendar as CalendarIcon,
  LogOut,
  RotateCcw,
  Settings as SettingsIcon,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ActivePanel,
  CalendarEvent,
  Course,
  JournalEntry,
  MorrowState,
  StudySession,
  TaskItem,
  TimerState,
  WidgetKey,
  WidgetPosition,
} from './types';
import {
  DEFAULT_STATE,
  iso,
  loadMorrowState,
  loadTimerState,
  pd,
  saveMorrowState,
  saveTimerState,
  td,
  uid,
} from './utils/storage';
import { auth, signInWithGoogle, signOutUser } from './firebase';
import {
  bootstrapCloudState,
  type CloudSyncSession,
  subscribeCloudSync,
  syncLocalChangesToCloud,
} from './utils/cloudSync';
import { StudyTimerWidget } from './components/StudyTimerWidget';
import { TodayTodoWidget } from './components/TodayTodoWidget';
import { DearDiaryWidget } from './components/DearDiaryWidget';
import { CalendarModal } from './components/CalendarModal';
import { JournalModal } from './components/JournalModal';
import { PersonalDrawer } from './components/PersonalDrawer';
import { StudyHubDrawer } from './components/StudyHubDrawer';
import { MusicPlayer } from './components/MusicPlayer';
import { SettingsModal } from './components/SettingsModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import {
  EventFormModal,
  SessionFormModal,
  TaskFormModal,
} from './components/FormModal';

const WIDGET_DIMS: Record<WidgetKey, { w: number; h: number }> = {
  timer: { w: 368, h: 536 },
  today: { w: 368, h: 448 },
  diary: { w: 368, h: 448 },
};

function computeDefaultPositions(stageWidth: number): Record<WidgetKey, WidgetPosition> {
  if (stageWidth >= 1180) {
    const gap1 = Math.min(28, Math.max(16, Math.round((stageWidth - 1152) / 6)));
    const gap2 = Math.min(22, Math.max(14, Math.round((stageWidth - 1152) / 8)));
    const totalW = 368 + gap1 + 368 + gap2 + 368;
    const startX = Math.max(48, Math.round((stageWidth - totalW) / 2));
    return {
      timer: { x: startX, y: 90 },
      today: { x: startX + 368 + gap1, y: 120 },
      diary: { x: startX + 368 + gap1 + 368 + gap2, y: 120 },
    };
  }
  const timerX = Math.max(16, Math.round((stageWidth - 368) / 2));
  const pairStartX = Math.max(16, Math.round((stageWidth - (368 + 20 + 368)) / 2));
  return {
    timer: { x: timerX, y: 86 },
    today: { x: pairStartX, y: 650 },
    diary: { x: pairStartX + 388, y: 650 },
  };
}

function resolveOverlap(
  movedKey: WidgetKey,
  candidate: WidgetPosition,
  positions: Record<WidgetKey, WidgetPosition>,
  stageWidth: number
): WidgetPosition {
  const dim = WIDGET_DIMS[movedKey];
  const x = Math.max(16, Math.min(stageWidth - dim.w - 16, candidate.x));
  let y = Math.max(64, candidate.y);
  const gap = 16;

  const others = (['timer', 'today', 'diary'] as WidgetKey[]).filter(
    (k) => k !== movedKey
  );

  for (let pass = 0; pass < 3; pass++) {
    for (const ok of others) {
      const op = positions[ok];
      const od = WIDGET_DIMS[ok];
      const horizOverlap = x < op.x + od.w + gap && op.x < x + dim.w + gap;
      const vertOverlap = y < op.y + od.h + gap && op.y < y + dim.h + gap;
      if (horizOverlap && vertOverlap) {
        y = op.y + od.h + gap;
      }
    }
  }
  return { x: Math.round(x), y: Math.round(y) };
}

export default function App() {
  const [state, setState] = useState<MorrowState>(() => loadMorrowState());
  const [timer, setTimer] = useState<TimerState>(() => loadTimerState());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [activePanel, setActivePanel] = useState<ActivePanel>(null);
  const [journalOpenConfig, setJournalOpenConfig] = useState<{
    mode: 'list' | 'new' | 'read';
    entryId?: string | null;
  }>({ mode: 'list', entryId: null });

  // Modals for Task / Event / Session / Confirm
  const [taskModal, setTaskModal] = useState<{
    mode: 'new' | 'edit';
    task?: TaskItem;
  } | null>(null);

  const [eventModal, setEventModal] = useState<{
    mode: 'new' | 'edit';
    date?: string;
    event?: CalendarEvent;
  } | null>(null);

  const [sessionModal, setSessionModal] = useState<{
    mode: 'new' | 'edit';
    session?: StudySession;
  } | null>(null);

  const [confirmState, setConfirmState] = useState<{
    message: string;
    confirmLabel?: string;
    onConfirm: () => void;
  } | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [cloudReadyUid, setCloudReadyUid] = useState<string | null>(null);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const cloudSessionRef = useRef<CloudSyncSession | null>(null);
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());
  const latestStateRef = useRef<MorrowState>(state);
  latestStateRef.current = state;

  const [toastMsg, setToastMsg] = useState('');
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(''), 2500);
  }, []);

  if (fatalError) {
    throw fatalError;
  }

  // Persist local cache safely
  useEffect(() => {
    const ok = saveMorrowState(state);
    if (!ok) {
      showToast('Storage is full. Remove some images or files.');
    }
  }, [state, showToast]);

  useEffect(() => {
    saveTimerState(timer);
  }, [timer]);

  // Firebase Auth & Firestore real-time sync lifecycle
  useEffect(() => {
    let cancelled = false;
    let unsubSync: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, (firebaseUser) => {
      if (unsubSync) {
        unsubSync();
        unsubSync = null;
      }
      cloudSessionRef.current = null;
      setCloudReadyUid(null);
      setAvatarFailed(false);
      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        return;
      }

      const targetUid = firebaseUser.uid;
      void (async () => {
        try {
          const result = await bootstrapCloudState(
            targetUid,
            latestStateRef.current
          );
          if (cancelled) return;

          cloudSessionRef.current = result.session;
          setState(result.hydratedState);
          setCloudReadyUid(targetUid);

          if (result.skippedOversizedCount > 0) {
            showToast('Large journal attachments kept locally');
          } else if (result.migratedFromLocal) {
            showToast('Local data synced to your Google account');
          }

          unsubSync = subscribeCloudSync(targetUid, result.session, {
            onRemoteWorkspace: (workspace) => {
              setState((prev) => ({
                ...prev,
                ...workspace,
              }));
            },
            onRemoteJournal: (journal) => {
              setState((prev) => ({
                ...prev,
                journal,
              }));
            },
            onFatalError: (err) => {
              if (!cancelled) setFatalError(err);
            },
          });
        } catch (err) {
          if (!cancelled) {
            setFatalError(err instanceof Error ? err : new Error(String(err)));
          }
        }
      })();
    });

    return () => {
      cancelled = true;
      if (unsubSync) unsubSync();
      unsubAuth();
    };
  }, [showToast]);

  // Push local mutations to Firestore when signed in
  useEffect(() => {
    if (!user || cloudReadyUid !== user.uid || !cloudSessionRef.current) {
      return;
    }
    const uidForWrite = user.uid;
    const session = cloudSessionRef.current;
    const snapshotState = state;

    writeQueueRef.current = writeQueueRef.current
      .then(() =>
        syncLocalChangesToCloud(uidForWrite, snapshotState, session, showToast)
      )
      .catch((err) => {
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      });
  }, [state, user, cloudReadyUid, showToast]);

  const handleSignIn = async () => {
    if (authBusy) return;
    setAuthBusy(true);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (
        code !== 'auth/popup-closed-by-user' &&
        code !== 'auth/cancelled-popup-request'
      ) {
        showToast(
          code === 'auth/popup-blocked'
            ? 'Please allow popups to sign in with Google'
            : 'Could not sign in with Google'
        );
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (authBusy) return;
    setAuthBusy(true);
    try {
      await signOutUser();
      showToast('Signed out · Saved locally');
    } catch {
      showToast('Could not sign out');
    } finally {
      setAuthBusy(false);
    }
  };

  // Live ticker for running stopwatch
  useEffect(() => {
    if (!timer.run) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [timer.run]);

  const elapsedSecs =
    timer.acc + (timer.run ? Math.max(0, (nowMs - timer.st) / 1000) : 0);

  const todayStr = td();
  const todaySavedSecs = state.sessions
    .filter((s) => s.date === todayStr)
    .reduce((sum, s) => sum + s.secs, 0);

  // ---- Viewport & Dragging State ----
  const [winWidth, setWinWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440
  );
  const [winHeight, setWinHeight] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight : 900
  );

  useEffect(() => {
    const onResize = () => {
      setWinWidth(window.innerWidth);
      setWinHeight(window.innerHeight);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isDesktop = winWidth >= 820;
  const defaultPositions = computeDefaultPositions(winWidth);

  const resolvedPositions: Record<WidgetKey, WidgetPosition> = {
    timer: state.layout?.timer ?? defaultPositions.timer,
    today: state.layout?.today ?? defaultPositions.today,
    diary: state.layout?.diary ?? defaultPositions.diary,
  };

  // Clamp saved positions on resize so widgets never go off-screen
  const clampedPositions: Record<WidgetKey, WidgetPosition> = {
    timer: {
      x: Math.max(16, Math.min(winWidth - WIDGET_DIMS.timer.w - 16, resolvedPositions.timer.x)),
      y: Math.max(64, resolvedPositions.timer.y),
    },
    today: {
      x: Math.max(16, Math.min(winWidth - WIDGET_DIMS.today.w - 16, resolvedPositions.today.x)),
      y: Math.max(64, resolvedPositions.today.y),
    },
    diary: {
      x: Math.max(16, Math.min(winWidth - WIDGET_DIMS.diary.w - 16, resolvedPositions.diary.x)),
      y: Math.max(64, resolvedPositions.diary.y),
    },
  };

  const [draggingKey, setDraggingKey] = useState<WidgetKey | null>(null);
  const [dragPos, setDragPos] = useState<WidgetPosition | null>(null);
  const dragMetaRef = useRef<{
    key: WidgetKey;
    offsetX: number;
    offsetY: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);

  const handleDragStart = (
    key: WidgetKey,
    e: React.PointerEvent<HTMLElement>
  ) => {
    if (!isDesktop || e.button !== 0) return;
    const targetEl = e.target as HTMLElement | null;
    if (
      targetEl?.closest(
        'button, input, textarea, select, a, label, [role="button"], [data-no-drag="true"]'
      )
    ) {
      return;
    }
    const widgetEl = e.currentTarget.closest('[data-widget]');
    if (!widgetEl) return;
    const rect = widgetEl.getBoundingClientRect();
    dragMetaRef.current = {
      key,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
    };
    setDraggingKey(key);
    setDragPos({ x: clampedPositions[key].x, y: clampedPositions[key].y });
    e.preventDefault();
  };

  useEffect(() => {
    if (!draggingKey) return;

    const onMove = (e: PointerEvent) => {
      const meta = dragMetaRef.current;
      if (!meta) return;
      if (
        !meta.moved &&
        Math.hypot(e.clientX - meta.startX, e.clientY - meta.startY) >= 4
      ) {
        meta.moved = true;
      }
      if (!meta.moved) return;
      const dim = WIDGET_DIMS[meta.key];
      const x = Math.max(
        16,
        Math.min(window.innerWidth - dim.w - 16, e.clientX - meta.offsetX)
      );
      const y = Math.max(64, e.clientY - meta.offsetY);
      setDragPos({ x, y });
    };

    const onUp = () => {
      const meta = dragMetaRef.current;
      if (meta && meta.moved && dragPos) {
        const finalPos = resolveOverlap(
          meta.key,
          dragPos,
          clampedPositions,
          window.innerWidth
        );
        setState((prev) => ({
          ...prev,
          layout: {
            ...(prev.layout || {}),
            [meta.key]: finalPos,
          },
        }));
      }
      dragMetaRef.current = null;
      setDraggingKey(null);
      setDragPos(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [draggingKey, dragPos, clampedPositions]);

  const stageMinHeight = isDesktop
    ? Math.max(
        winHeight,
        ...(['timer', 'today', 'diary'] as WidgetKey[]).map((k) => {
          const pos = draggingKey === k && dragPos ? dragPos : clampedPositions[k];
          return pos.y + WIDGET_DIMS[k].h + 110;
        })
      )
    : undefined;

  // ---- Study Timer Actions ----
  const handleTimerStart = () => {
    const now = Date.now();
    setNowMs(now);
    setTimer((prev) => ({ ...prev, run: true, st: now }));
  };

  const handleTimerPause = () => {
    const currentElapsed =
      timer.acc + (timer.run ? Math.max(0, (Date.now() - timer.st) / 1000) : 0);
    setTimer((prev) => ({ ...prev, run: false, acc: currentElapsed }));
  };

  const handleTimerStopAndSave = () => {
    const secs = Math.round(
      timer.acc + (timer.run ? Math.max(0, (Date.now() - timer.st) / 1000) : 0)
    );
    if (secs > 0) {
      const session: StudySession = {
        id: uid(),
        course: timer.course,
        desc: timer.desc.trim(),
        date: td(),
        secs,
      };
      setState((prev) => ({
        ...prev,
        sessions: [...prev.sessions, session],
      }));
      showToast('Study session saved');
    }
    setTimer((prev) => ({ ...prev, run: false, acc: 0, st: 0, desc: '' }));
  };

  const handleTimerReset = () => {
    if (elapsedSecs > 30) {
      setConfirmState({
        message: 'Reset the current study timer without saving?',
        confirmLabel: 'Reset',
        onConfirm: () => {
          setTimer((prev) => ({ ...prev, run: false, acc: 0, st: 0 }));
          setConfirmState(null);
          showToast('Timer reset');
        },
      });
    } else {
      setTimer((prev) => ({ ...prev, run: false, acc: 0, st: 0 }));
      showToast('Timer reset');
    }
  };

  // ---- Task Actions ----
  const handleQuickAddTask = (title: string, time: string) => {
    const newTask: TaskItem = {
      id: uid(),
      title,
      due: td(),
      time,
      pri: 'Medium',
      cat: 'Study',
      course: '',
      done: false,
    };
    setState((prev) => ({ ...prev, tasks: [...prev.tasks, newTask] }));
  };

  const handleToggleTask = (id: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
    }));
  };

  const handleDeleteTask = (id: string) => {
    setConfirmState({
      message: 'Delete this task?',
      confirmLabel: 'Delete',
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          tasks: prev.tasks.filter((t) => t.id !== id),
        }));
        setConfirmState(null);
      },
    });
  };

  // ---- Event Actions ----
  const handleToggleEvent = (id: string) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.map((e) =>
        e.id === id ? { ...e, done: !e.done } : e
      ),
    }));
  };

  // ---- Journal Actions ----
  const handleSaveJournal = (entry: JournalEntry, isNew: boolean) => {
    setState((prev) => ({
      ...prev,
      journal: isNew
        ? [...prev.journal, entry]
        : prev.journal.map((j) => (j.id === entry.id ? entry : j)),
    }));
    showToast('Journal entry saved');
  };

  const handleDeleteJournal = (id: string) => {
    setConfirmState({
      message: 'Delete this journal entry?',
      confirmLabel: 'Delete',
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          journal: prev.journal.filter((j) => j.id !== id),
        }));
        setConfirmState(null);
        showToast('Entry deleted');
      },
    });
  };

  // ---- Course Actions ----
  const handleCreateCourse = (course: Course) => {
    setState((prev) => ({ ...prev, courses: [...prev.courses, course] }));
    showToast('Course created');
  };

  const handleUpdateCourse = (course: Course) => {
    setState((prev) => ({
      ...prev,
      courses: prev.courses.map((c) => (c.id === course.id ? course : c)),
    }));
  };

  const handleDeleteCourse = (id: string) => {
    setConfirmState({
      message: 'Delete this course and all its units/topics?',
      confirmLabel: 'Delete course',
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          courses: prev.courses.filter((c) => c.id !== id),
        }));
        setConfirmState(null);
        showToast('Course deleted');
      },
    });
  };

  // ---- Period Tracker Actions ----
  const shiftIsoDay = (dateStr: string, delta: number) => {
    const d = pd(dateStr);
    d.setDate(d.getDate() + delta);
    return iso(d);
  };

  const handleTogglePeriodDay = (dateStr: string) => {
    setState((prev) => {
      const isRecorded = prev.period.some((p) => {
        const endStr = p.end && p.end >= p.start ? p.end : p.start;
        return dateStr >= p.start && dateStr <= endStr;
      });

      if (isRecorded) {
        const nextPeriod = prev.period.flatMap((p) => {
          const endStr = p.end && p.end >= p.start ? p.end : p.start;
          if (dateStr < p.start || dateStr > endStr) return [p];
          if (p.start === endStr) return [];
          if (p.start === dateStr) {
            return [{ ...p, start: shiftIsoDay(dateStr, 1), end: endStr }];
          }
          if (endStr === dateStr) {
            return [{ ...p, end: shiftIsoDay(dateStr, -1) }];
          }
          return [
            { ...p, end: shiftIsoDay(dateStr, -1) },
            { id: uid(), start: shiftIsoDay(dateStr, 1), end: endStr },
          ];
        });
        return { ...prev, period: nextPeriod };
      }

      const sorted = [...prev.period, { id: uid(), start: dateStr, end: dateStr }]
        .map((p) => ({
          ...p,
          end: p.end && p.end >= p.start ? p.end : p.start,
        }))
        .sort((a, b) => a.start.localeCompare(b.start));

      const merged: typeof sorted = [];
      for (const item of sorted) {
        const last = merged[merged.length - 1];
        if (last && shiftIsoDay(last.end, 1) >= item.start) {
          if (item.end > last.end) last.end = item.end;
        } else {
          merged.push({ ...item });
        }
      }
      return { ...prev, period: merged };
    });
  };

  const handleAddPeriod = (start: string, end: string) => {
    setState((prev) => ({
      ...prev,
      period: [...prev.period, { id: uid(), start, end }],
    }));
    showToast('Period dates logged');
  };

  const handleUpdatePeriod = (id: string, start: string, end: string) => {
    setState((prev) => ({
      ...prev,
      period: prev.period.map((p) => (p.id === id ? { ...p, start, end } : p)),
    }));
    showToast('Period dates updated');
  };

  const handleDeletePeriod = (id: string) => {
    setConfirmState({
      message: 'Delete this recorded period entry?',
      confirmLabel: 'Delete',
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          period: prev.period.filter((p) => p.id !== id),
        }));
        setConfirmState(null);
      },
    });
  };

  // ---- Layout Reset & Data Erase ----
  const handleResetLayout = () => {
    setState((prev) => ({ ...prev, layout: null }));
    showToast('Widget layout reset');
  };

  const handleEraseAll = () => {
    setConfirmState({
      message: 'Erase all Morrow data? This cannot be undone.',
      confirmLabel: 'Erase everything',
      onConfirm: () => {
        setState({ ...DEFAULT_STATE, set: { ...DEFAULT_STATE.set } });
        setTimer({ run: false, acc: 0, st: 0, course: '', desc: '' });
        setConfirmState(null);
        setActivePanel(null);
        showToast('All data erased');
      },
    });
  };

  const getWidgetStyle = (key: WidgetKey): React.CSSProperties => {
    if (!isDesktop) return {};
    const pos = draggingKey === key && dragPos ? dragPos : clampedPositions[key];
    return {
      position: 'absolute',
      left: `${pos.x}px`,
      top: `${pos.y}px`,
      zIndex: draggingKey === key ? 30 : 10,
      transition: draggingKey === key ? 'none' : 'left 0.15s ease, top 0.15s ease',
    };
  };

  return (
    <div className="min-h-screen relative overflow-x-hidden">
      {/* Top Floating Navigation Bar */}
      <header className="fixed top-0 left-0 right-0 z-30 pointer-events-none px-4 md:px-7 pt-3.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 pointer-events-auto">
          <button
            type="button"
            onClick={() => setActivePanel('calendar')}
            className="inline-flex items-center gap-2 rounded-full bg-[#fffaf0] hover:bg-[#fff2f5] px-4 py-2 text-xs md:text-sm font-bold text-[#4a3a36] shadow-md transition-transform hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
          >
            <CalendarIcon className="w-4 h-4 text-[#b8415f]" />
            Calendar
          </button>
          <button
            type="button"
            onClick={() => {
              setJournalOpenConfig({ mode: 'list', entryId: null });
              setActivePanel('journal');
            }}
            className="inline-flex items-center gap-2 rounded-full bg-[#fffaf0] hover:bg-[#fff2f5] px-4 py-2 text-xs md:text-sm font-bold text-[#4a3a36] shadow-md transition-transform hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4 text-[#7e9a68]" />
            Journal
          </button>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          {authReady &&
            (user ? (
              <div className="inline-flex items-center gap-2 rounded-full bg-[#fffaf0] pl-1.5 pr-1.5 py-1 shadow-md border border-[#f6cfd6]/70">
                <div className="inline-flex items-center gap-2 pl-0.5 pr-1">
                  {user.photoURL && !avatarFailed ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'Account avatar'}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="w-6 h-6 rounded-full object-cover border border-[#f6cfd6]"
                    />
                  ) : (
                    <span className="w-6 h-6 rounded-full bg-[#ffc6d1] text-[#3d2b28] text-[11px] font-extrabold flex items-center justify-center uppercase">
                      {(user.displayName || user.email || 'M').slice(0, 1)}
                    </span>
                  )}
                  <span className="hidden sm:inline max-w-[130px] truncate text-xs font-bold text-[#4a3a36]">
                    {user.displayName || user.email?.split('@')[0] || 'Synced'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={authBusy}
                  title="Sign out"
                  className="inline-flex items-center gap-1 rounded-full bg-[#fff2f5] hover:bg-[#ffe1e7] px-2.5 py-1 text-xs font-bold text-[#b8415f] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                disabled={authBusy}
                className="inline-flex items-center gap-2 rounded-full bg-[#fffaf0] hover:bg-[#fff2f5] px-3.5 py-2 text-xs md:text-sm font-bold text-[#4a3a36] shadow-md transition-transform hover:-translate-y-0.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <svg
                  className="w-3.5 h-3.5 shrink-0"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    fill="#4285F4"
                    d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3.01h3.88c2.27-2.09 3.58-5.17 3.58-8.84z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.88-3.01c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.26v3.11A12 12 0 0 0 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.27 14.27A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.55.37-2.27V6.62H1.26A12 12 0 0 0 0 12c0 1.94.46 3.77 1.26 5.38l4.01-3.11z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.26 6.62l4.01 3.11c.95-2.85 3.6-4.96 6.73-4.96z"
                  />
                </svg>
                <span className="sm:hidden">Sign in</span>
                <span className="hidden sm:inline">
                  {authBusy ? 'Signing in...' : 'Sign in with Google'}
                </span>
              </button>
            ))}

          {state.layout && isDesktop && (
            <button
              type="button"
              onClick={handleResetLayout}
              title="Restore default widget layout"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#fffaf0] hover:bg-[#fff2f5] px-3.5 py-2 text-xs font-bold text-[#8c746c] hover:text-[#4a3a36] shadow-md transition-transform hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset layout</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setActivePanel('settings')}
            aria-label="Settings"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#fffaf0] hover:bg-[#fff2f5] px-3.5 py-2 text-xs md:text-sm font-bold text-[#4a3a36] shadow-md transition-transform hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
          >
            <SettingsIcon className="w-4 h-4 text-[#8c746c]" />
            <span className="hidden sm:inline">Settings</span>
          </button>
        </div>
      </header>

      {/* Left Edge Tab: Personal (replaces Stats) */}
      <button
        type="button"
        onClick={() => setActivePanel('personal')}
        style={{ writingMode: 'vertical-rl' }}
        className="fixed left-0 top-[42%] z-30 rotate-180 bg-[#fffaf0] hover:pl-3.5 shadow-md rounded-l-2xl py-3.5 px-2.5 text-xs md:text-sm font-bold text-[#4a3a36] cursor-pointer transition-all"
      >
        🌸 Personal
      </button>

      {/* Right Edge Tab: Study Hub */}
      <button
        type="button"
        onClick={() => setActivePanel('study')}
        style={{ writingMode: 'vertical-rl' }}
        className="fixed right-0 top-[42%] z-30 bg-[#fffaf0] hover:pr-3.5 shadow-md rounded-l-2xl py-3.5 px-2.5 text-xs md:text-sm font-bold text-[#4a3a36] cursor-pointer transition-all"
      >
        🎓 Study Hub
      </button>

      {/* Main Workspace Stage */}
      <main
        style={stageMinHeight ? { minHeight: `${stageMinHeight}px` } : undefined}
        className={
          isDesktop
            ? 'relative w-full'
            : 'flex flex-col items-center gap-7 pt-20 pb-28 px-4'
        }
      >
        <div style={getWidgetStyle('timer')}>
          <StudyTimerWidget
            timer={timer}
            elapsedSecs={elapsedSecs}
            todaySavedSecs={todaySavedSecs}
            dailyGoalMins={state.set.dg}
            courses={state.courses}
            onCourseChange={(course) =>
              setTimer((prev) => ({ ...prev, course }))
            }
            onDescChange={(desc) => setTimer((prev) => ({ ...prev, desc }))}
            onStart={handleTimerStart}
            onPause={handleTimerPause}
            onStopAndSave={handleTimerStopAndSave}
            onReset={handleTimerReset}
            onManualAdd={() => setSessionModal({ mode: 'new' })}
            onDragHandlePointerDown={(e) => handleDragStart('timer', e)}
            isDragging={draggingKey === 'timer'}
          />
        </div>

        <div style={getWidgetStyle('today')}>
          <TodayTodoWidget
            tasks={state.tasks}
            events={state.events}
            courses={state.courses}
            onQuickAdd={handleQuickAddTask}
            onToggleTask={handleToggleTask}
            onToggleEvent={handleToggleEvent}
            onEditTask={(task) => setTaskModal({ mode: 'edit', task })}
            onDeleteTask={handleDeleteTask}
            onOpenNewTaskModal={() => setTaskModal({ mode: 'new' })}
            onEditEvent={(event) => setEventModal({ mode: 'edit', event })}
            onOpenCalendar={() => setActivePanel('calendar')}
            onDragHandlePointerDown={(e) => handleDragStart('today', e)}
            isDragging={draggingKey === 'today'}
          />
        </div>

        <div style={getWidgetStyle('diary')}>
          <DearDiaryWidget
            entries={state.journal}
            onWriteEntry={() => {
              setJournalOpenConfig({ mode: 'new', entryId: null });
              setActivePanel('journal');
            }}
            onBrowseJournal={() => {
              setJournalOpenConfig({ mode: 'list', entryId: null });
              setActivePanel('journal');
            }}
            onReadEntry={(entry) => {
              setJournalOpenConfig({ mode: 'read', entryId: entry.id });
              setActivePanel('journal');
            }}
            onDragHandlePointerDown={(e) => handleDragStart('diary', e)}
            isDragging={draggingKey === 'diary'}
          />
        </div>
      </main>

      {/* Bottom Background Music Player */}
      <MusicPlayer
        savedUrl={state.music}
        onSaveUrl={(music) => setState((prev) => ({ ...prev, music }))}
        onToast={showToast}
      />

      {/* ==================== PANELS & MODALS ==================== */}
      {activePanel === 'calendar' && (
        <CalendarModal
          events={state.events}
          tasks={state.tasks}
          courses={state.courses}
          sessions={state.sessions}
          onClose={() => setActivePanel(null)}
          onAddEventAt={(date) => setEventModal({ mode: 'new', date })}
          onEditEvent={(event) => setEventModal({ mode: 'edit', event })}
          onToggleEvent={handleToggleEvent}
          onEditTask={(task) => setTaskModal({ mode: 'edit', task })}
          onToggleTask={handleToggleTask}
        />
      )}

      {activePanel === 'journal' && (
        <JournalModal
          entries={state.journal}
          courses={state.courses}
          initialMode={journalOpenConfig.mode}
          initialEntryId={journalOpenConfig.entryId}
          onSaveEntry={handleSaveJournal}
          onDeleteEntry={handleDeleteJournal}
          onClose={() => setActivePanel(null)}
          onToast={showToast}
        />
      )}

      {activePanel === 'personal' && (
        <PersonalDrawer
          period={state.period}
          journal={state.journal}
          onTogglePeriodDay={handleTogglePeriodDay}
          onAddPeriod={handleAddPeriod}
          onUpdatePeriod={handleUpdatePeriod}
          onDeletePeriod={handleDeletePeriod}
          onClose={() => setActivePanel(null)}
          cloudUserLabel={
            user ? user.displayName || user.email || 'Account' : null
          }
        />
      )}

      {activePanel === 'study' && (
        <StudyHubDrawer
          courses={state.courses}
          events={state.events}
          tasks={state.tasks}
          sessions={state.sessions}
          dailyGoalMins={state.set.dg}
          weeklyGoalMins={state.set.wg}
          onAddDeadline={(title, date) => {
            const ev: CalendarEvent = {
              id: uid(),
              title,
              desc: '',
              date,
              time: '',
              cat: 'Assignment',
              course: '',
              pri: 'Medium',
              done: false,
            };
            setState((prev) => ({ ...prev, events: [...prev.events, ev] }));
            showToast('Deadline added');
          }}
          onToggleTask={handleToggleTask}
          onToggleEvent={handleToggleEvent}
          onCreateCourse={handleCreateCourse}
          onUpdateCourse={handleUpdateCourse}
          onDeleteCourse={handleDeleteCourse}
          onAddManualSession={() => setSessionModal({ mode: 'new' })}
          onEditSession={(session) => setSessionModal({ mode: 'edit', session })}
          onDeleteSession={(id) => {
            setConfirmState({
              message: 'Delete this study session?',
              confirmLabel: 'Delete',
              onConfirm: () => {
                setState((prev) => ({
                  ...prev,
                  sessions: prev.sessions.filter((s) => s.id !== id),
                }));
                setConfirmState(null);
              },
            });
          }}
          onClose={() => setActivePanel(null)}
          cloudUserLabel={
            user ? user.displayName || user.email || 'Account' : null
          }
        />
      )}

      {activePanel === 'settings' && (
        <SettingsModal
          settings={state.set}
          onUpdateSettings={(nextSet) =>
            setState((prev) => ({ ...prev, set: nextSet }))
          }
          onResetLayout={handleResetLayout}
          onEraseAll={handleEraseAll}
          onClose={() => setActivePanel(null)}
          onToast={showToast}
        />
      )}

      {/* Task Add / Edit Modal */}
      {taskModal && (
        <TaskFormModal
          title={taskModal.mode === 'new' ? 'New task' : 'Edit task'}
          initial={taskModal.task}
          courses={state.courses}
          onSave={(data) => {
            if (taskModal.mode === 'new') {
              setState((prev) => ({
                ...prev,
                tasks: [...prev.tasks, { id: uid(), done: false, ...data }],
              }));
            } else if (taskModal.task) {
              const targetId = taskModal.task.id;
              setState((prev) => ({
                ...prev,
                tasks: prev.tasks.map((t) =>
                  t.id === targetId ? { ...t, ...data } : t
                ),
              }));
            }
            setTaskModal(null);
          }}
          onDelete={
            taskModal.mode === 'edit' && taskModal.task
              ? () => {
                  const targetId = taskModal.task!.id;
                  setTaskModal(null);
                  handleDeleteTask(targetId);
                }
              : undefined
          }
          onClose={() => setTaskModal(null)}
        />
      )}

      {/* Event Add / Edit Modal */}
      {eventModal && (
        <EventFormModal
          title={eventModal.mode === 'new' ? 'New event' : 'Edit event'}
          initial={
            eventModal.mode === 'new'
              ? { date: eventModal.date || td(), cat: 'Study', pri: 'Medium' }
              : eventModal.event
          }
          courses={state.courses}
          onSave={(data) => {
            if (eventModal.mode === 'new') {
              setState((prev) => ({
                ...prev,
                events: [...prev.events, { id: uid(), done: false, ...data }],
              }));
            } else if (eventModal.event) {
              const targetId = eventModal.event.id;
              setState((prev) => ({
                ...prev,
                events: prev.events.map((ev) =>
                  ev.id === targetId ? { ...ev, ...data } : ev
                ),
              }));
            }
            setEventModal(null);
          }}
          onDelete={
            eventModal.mode === 'edit' && eventModal.event
              ? () => {
                  const targetId = eventModal.event!.id;
                  setEventModal(null);
                  setConfirmState({
                    message: 'Delete this calendar event?',
                    confirmLabel: 'Delete',
                    onConfirm: () => {
                      setState((prev) => ({
                        ...prev,
                        events: prev.events.filter((e) => e.id !== targetId),
                      }));
                      setConfirmState(null);
                    },
                  });
                }
              : undefined
          }
          onClose={() => setEventModal(null)}
        />
      )}

      {/* Study Session Manual Add / Edit Modal */}
      {sessionModal && (
        <SessionFormModal
          title={
            sessionModal.mode === 'new'
              ? 'Record study session'
              : 'Edit study session'
          }
          initial={sessionModal.session}
          courses={state.courses}
          onSave={(data) => {
            if (sessionModal.mode === 'new') {
              setState((prev) => ({
                ...prev,
                sessions: [...prev.sessions, { id: uid(), ...data }],
              }));
              showToast('Study session recorded');
            } else if (sessionModal.session) {
              const targetId = sessionModal.session.id;
              setState((prev) => ({
                ...prev,
                sessions: prev.sessions.map((s) =>
                  s.id === targetId ? { ...s, ...data } : s
                ),
              }));
              showToast('Study session updated');
            }
            setSessionModal(null);
          }}
          onClose={() => setSessionModal(null)}
        />
      )}

      {/* Confirmation Dialog */}
      {confirmState && (
        <ConfirmDialog
          message={confirmState.message}
          confirmLabel={confirmState.confirmLabel}
          onConfirm={confirmState.onConfirm}
          onCancel={() => setConfirmState(null)}
        />
      )}

      {/* Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 -translate-x-1/2 bottom-20 z-[95] bg-[#3d2b28] text-[#fffaf0] px-4 py-2 rounded-full text-xs font-bold shadow-lg pointer-events-none"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}

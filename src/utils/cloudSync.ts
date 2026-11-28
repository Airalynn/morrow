import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { JournalEntry, LayoutMap, MorrowState, WidgetKey, WidgetPosition } from '../types';
import { td } from './storage';

const MAX_JOURNAL_DOC_BYTES = 920_000;

export function sanitizeDocId(rawId: string): string {
  const cleaned = String(rawId || '')
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .slice(0, 128);
  return cleaned || `id_${Date.now().toString(36)}`;
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

function sanitizeWidgetPos(pos: unknown): WidgetPosition | undefined {
  if (!pos || typeof pos !== 'object') return undefined;
  const x = Number((pos as WidgetPosition).x);
  const y = Number((pos as WidgetPosition).y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return undefined;
  return { x: Math.round(x), y: Math.round(y) };
}

function sanitizeLayout(layout: unknown): LayoutMap {
  if (!layout || typeof layout !== 'object') return null;
  const raw = layout as Record<string, unknown>;
  const out: Partial<Record<WidgetKey, WidgetPosition>> = {};
  for (const key of ['timer', 'today', 'diary'] as WidgetKey[]) {
    const pos = sanitizeWidgetPos(raw[key]);
    if (pos) out[key] = pos;
  }
  return Object.keys(out).length > 0 ? out : null;
}

export interface CanonicalWorkspace {
  courses: MorrowState['courses'];
  events: MorrowState['events'];
  tasks: MorrowState['tasks'];
  sessions: MorrowState['sessions'];
  period: MorrowState['period'];
  set: MorrowState['set'];
  music: string;
  layout: LayoutMap;
}

export function toCanonicalWorkspace(state: MorrowState): CanonicalWorkspace {
  return stripUndefined({
    courses: Array.isArray(state.courses) ? state.courses.slice(0, 200) : [],
    events: Array.isArray(state.events) ? state.events.slice(0, 2000) : [],
    tasks: Array.isArray(state.tasks) ? state.tasks.slice(0, 2000) : [],
    sessions: Array.isArray(state.sessions) ? state.sessions.slice(0, 5000) : [],
    period: Array.isArray(state.period) ? state.period.slice(0, 500) : [],
    set: {
      name: String(state.set?.name ?? '').slice(0, 120),
      dg: Math.min(1440, Math.max(1, Math.round(Number(state.set?.dg) || 120))),
      wg: Math.min(10080, Math.max(1, Math.round(Number(state.set?.wg) || 600))),
    },
    music: String(state.music ?? '').slice(0, 500),
    layout: sanitizeLayout(state.layout),
  });
}

export interface CanonicalJournal {
  id: string;
  title: string;
  date: string;
  html: string;
  tags: string[];
  imgs: string[];
  files: { n: string; d: string }[];
  mood: string;
  course: string;
  draft: boolean;
  u: number;
}

export function toCanonicalJournalEntry(entry: JournalEntry): CanonicalJournal {
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(entry.date) ? entry.date : td();
  return stripUndefined({
    id: sanitizeDocId(entry.id),
    title: String(entry.title || 'Untitled').slice(0, 240),
    date: validDate,
    html: String(entry.html ?? '').slice(0, 400000),
    tags: Array.isArray(entry.tags)
      ? entry.tags
          .map((t) => String(t).trim().slice(0, 64))
          .filter(Boolean)
          .slice(0, 50)
      : [],
    imgs: Array.isArray(entry.imgs)
      ? entry.imgs.filter((s) => typeof s === 'string').slice(0, 25)
      : [],
    files: Array.isArray(entry.files)
      ? entry.files
          .filter((f) => f && typeof f.n === 'string' && typeof f.d === 'string')
          .slice(0, 20)
      : [],
    mood: typeof entry.mood === 'string' ? entry.mood.slice(0, 32) : '',
    course: typeof entry.course === 'string' ? entry.course.slice(0, 128) : '',
    draft: Boolean(entry.draft),
    u: typeof entry.u === 'number' && Number.isFinite(entry.u) ? entry.u : 0,
  });
}

function estimateBytes(data: unknown): number {
  return new TextEncoder().encode(JSON.stringify(data)).length;
}

function workspaceFromRemote(data: Record<string, unknown>): CanonicalWorkspace {
  return toCanonicalWorkspace({
    courses: (data.courses as MorrowState['courses']) || [],
    events: (data.events as MorrowState['events']) || [],
    tasks: (data.tasks as MorrowState['tasks']) || [],
    sessions: (data.sessions as MorrowState['sessions']) || [],
    journal: [],
    period: (data.period as MorrowState['period']) || [],
    set: (data.set as MorrowState['set']) || { name: '', dg: 120, wg: 600 },
    music: typeof data.music === 'string' ? data.music : '',
    layout: (data.layout as LayoutMap) ?? null,
  });
}

function journalFromRemote(
  docId: string,
  data: Record<string, unknown>
): JournalEntry {
  const canonical = toCanonicalJournalEntry({
    id: typeof data.id === 'string' ? data.id : docId,
    title: typeof data.title === 'string' ? data.title : 'Untitled',
    date: typeof data.date === 'string' ? data.date : td(),
    html: typeof data.html === 'string' ? data.html : '',
    tags: Array.isArray(data.tags) ? (data.tags as string[]) : [],
    imgs: Array.isArray(data.imgs) ? (data.imgs as string[]) : [],
    files: Array.isArray(data.files)
      ? (data.files as { n: string; d: string }[])
      : [],
    mood: typeof data.mood === 'string' ? data.mood : '',
    course: typeof data.course === 'string' ? data.course : '',
    draft: Boolean(data.draft),
    u: typeof data.u === 'number' ? data.u : 0,
  });
  return canonical;
}

export interface CloudSyncSession {
  stateDocExists: boolean;
  lastWorkspaceJson: string;
  cloudJournalIds: Set<string>;
  lastJournalMap: Map<string, string>;
}

function hasMeaningfulLocalData(state: MorrowState): boolean {
  return (
    state.courses.length > 0 ||
    state.events.length > 0 ||
    state.tasks.length > 0 ||
    state.sessions.length > 0 ||
    state.journal.length > 0 ||
    state.period.length > 0 ||
    Boolean(state.set.name.trim()) ||
    state.set.dg !== 120 ||
    state.set.wg !== 600 ||
    Boolean(state.music.trim()) ||
    Boolean(state.layout)
  );
}

/**
 * Loads existing cloud data for `uid`, or migrates `localState` to Firestore if
 * this is the user's first sign-in (`users/{uid}/data/state` does not exist yet).
 */
export async function bootstrapCloudState(
  uid: string,
  localState: MorrowState
): Promise<{
  hydratedState: MorrowState;
  migratedFromLocal: boolean;
  skippedOversizedCount: number;
  session: CloudSyncSession;
}> {
  const statePath = `users/${uid}/data/state`;
  const journalColPath = `users/${uid}/journal`;
  const stateRef = doc(db, 'users', uid, 'data', 'state');
  const journalColRef = collection(db, 'users', uid, 'journal');

  let stateSnap;
  try {
    stateSnap = await getDoc(stateRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, statePath);
  }

  let journalSnap;
  try {
    journalSnap = await getDocs(
      query(journalColRef, where('ownerId', '==', uid))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, journalColPath);
  }

  const cloudJournalIds = new Set<string>();
  const lastJournalMap = new Map<string, string>();
  const existingJournal: JournalEntry[] = [];

  journalSnap.forEach((docSnap) => {
    const entry = journalFromRemote(
      docSnap.id,
      docSnap.data() as Record<string, unknown>
    );
    existingJournal.push(entry);
    cloudJournalIds.add(entry.id);
    lastJournalMap.set(entry.id, JSON.stringify(toCanonicalJournalEntry(entry)));
  });

  if (stateSnap.exists()) {
    const workspace = workspaceFromRemote(
      stateSnap.data() as Record<string, unknown>
    );
    return {
      hydratedState: {
        ...workspace,
        journal: existingJournal,
      },
      migratedFromLocal: false,
      skippedOversizedCount: 0,
      session: {
        stateDocExists: true,
        lastWorkspaceJson: JSON.stringify(workspace),
        cloudJournalIds,
        lastJournalMap,
      },
    };
  }

  // First time signing in on cloud: migrate localStorage data into Firestore
  const workspace = toCanonicalWorkspace(localState);
  try {
    await setDoc(stateRef, {
      ...workspace,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, statePath);
  }

  let skippedOversizedCount = 0;
  const migratedJournal: JournalEntry[] = [];

  for (const rawEntry of localState.journal) {
    const canonical = toCanonicalJournalEntry(rawEntry);
    migratedJournal.push(canonical);
    if (cloudJournalIds.has(canonical.id)) continue;

    if (estimateBytes(canonical) > MAX_JOURNAL_DOC_BYTES) {
      skippedOversizedCount += 1;
      continue;
    }

    const entryPath = `users/${uid}/journal/${canonical.id}`;
    try {
      await setDoc(doc(db, 'users', uid, 'journal', canonical.id), {
        ...canonical,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      cloudJournalIds.add(canonical.id);
      lastJournalMap.set(canonical.id, JSON.stringify(canonical));
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, entryPath);
    }
  }

  return {
    hydratedState: {
      ...workspace,
      journal: migratedJournal,
    },
    migratedFromLocal: hasMeaningfulLocalData(localState),
    skippedOversizedCount,
    session: {
      stateDocExists: true,
      lastWorkspaceJson: JSON.stringify(workspace),
      cloudJournalIds,
      lastJournalMap,
    },
  };
}

/**
 * Subscribes to real-time Firestore updates for workspace state and journal entries.
 */
export function subscribeCloudSync(
  uid: string,
  session: CloudSyncSession,
  callbacks: {
    onRemoteWorkspace: (workspace: CanonicalWorkspace) => void;
    onRemoteJournal: (journal: JournalEntry[]) => void;
    onFatalError: (err: Error) => void;
  }
): () => void {
  const statePath = `users/${uid}/data/state`;
  const journalColPath = `users/${uid}/journal`;
  const stateRef = doc(db, 'users', uid, 'data', 'state');
  const journalQuery = query(
    collection(db, 'users', uid, 'journal'),
    where('ownerId', '==', uid)
  );

  const unsubState: Unsubscribe = onSnapshot(
    stateRef,
    (snap) => {
      if (!snap.exists()) {
        session.stateDocExists = false;
        return;
      }
      session.stateDocExists = true;
      const workspace = workspaceFromRemote(snap.data() as Record<string, unknown>);
      const json = JSON.stringify(workspace);
      if (json !== session.lastWorkspaceJson) {
        session.lastWorkspaceJson = json;
        callbacks.onRemoteWorkspace(workspace);
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, statePath);
      } catch (err) {
        callbacks.onFatalError(err as Error);
      }
    }
  );

  const unsubJournal: Unsubscribe = onSnapshot(
    journalQuery,
    (snap) => {
      const nextEntries: JournalEntry[] = [];
      const nextMap = new Map<string, string>();
      const nextIds = new Set<string>();

      snap.forEach((docSnap) => {
        const entry = journalFromRemote(
          docSnap.id,
          docSnap.data() as Record<string, unknown>
        );
        nextEntries.push(entry);
        nextIds.add(entry.id);
        nextMap.set(entry.id, JSON.stringify(toCanonicalJournalEntry(entry)));
      });

      const changed =
        nextMap.size !== session.lastJournalMap.size ||
        Array.from(nextMap.entries()).some(
          ([k, v]) => session.lastJournalMap.get(k) !== v
        );

      if (changed) {
        session.cloudJournalIds = nextIds;
        session.lastJournalMap = nextMap;
        callbacks.onRemoteJournal(nextEntries);
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, journalColPath);
      } catch (err) {
        callbacks.onFatalError(err as Error);
      }
    }
  );

  return () => {
    unsubState();
    unsubJournal();
  };
}

/**
 * Persists only the changed parts of `state` to Firestore for `uid`.
 */
export async function syncLocalChangesToCloud(
  uid: string,
  state: MorrowState,
  session: CloudSyncSession,
  onWarning: (msg: string) => void
): Promise<void> {
  const workspace = toCanonicalWorkspace(state);
  const workspaceJson = JSON.stringify(workspace);

  if (workspaceJson !== session.lastWorkspaceJson) {
    session.lastWorkspaceJson = workspaceJson;
    const statePath = `users/${uid}/data/state`;
    const stateRef = doc(db, 'users', uid, 'data', 'state');

    if (session.stateDocExists) {
      try {
        await updateDoc(stateRef, {
          courses: workspace.courses,
          events: workspace.events,
          tasks: workspace.tasks,
          sessions: workspace.sessions,
          period: workspace.period,
          set: workspace.set,
          music: workspace.music,
          layout: workspace.layout,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, statePath);
      }
    } else {
      try {
        await setDoc(stateRef, {
          ...workspace,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        session.stateDocExists = true;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, statePath);
      }
    }
  }

  // Diff journal entries
  const currentEntries = new Map<string, CanonicalJournal>();
  for (const rawEntry of state.journal) {
    const canonical = toCanonicalJournalEntry(rawEntry);
    currentEntries.set(canonical.id, canonical);
  }

  // Create or update modified entries
  for (const [id, canonical] of currentEntries.entries()) {
    const json = JSON.stringify(canonical);
    if (session.lastJournalMap.get(id) === json) continue;

    if (estimateBytes(canonical) > MAX_JOURNAL_DOC_BYTES) {
      onWarning('Journal entry exceeds cloud size limit and was kept locally.');
      continue;
    }

    session.lastJournalMap.set(id, json);
    const entryPath = `users/${uid}/journal/${id}`;
    const entryRef = doc(db, 'users', uid, 'journal', id);

    if (session.cloudJournalIds.has(id)) {
      try {
        await updateDoc(entryRef, {
          title: canonical.title,
          date: canonical.date,
          html: canonical.html,
          tags: canonical.tags,
          imgs: canonical.imgs,
          files: canonical.files,
          mood: canonical.mood,
          course: canonical.course,
          draft: canonical.draft,
          u: canonical.u,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, entryPath);
      }
    } else {
      try {
        await setDoc(entryRef, {
          ...canonical,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        session.cloudJournalIds.add(id);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, entryPath);
      }
    }
  }

  // Delete removed journal entries
  for (const existingId of Array.from(session.cloudJournalIds)) {
    if (!currentEntries.has(existingId)) {
      session.cloudJournalIds.delete(existingId);
      session.lastJournalMap.delete(existingId);
      const entryPath = `users/${uid}/journal/${existingId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'journal', existingId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, entryPath);
      }
    }
  }
}

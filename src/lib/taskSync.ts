import type { Task } from '@/types';

const MANUAL_TOKEN_KEY = 'enritmoSyncToken';
const MANUAL_DEVICE_KEY = 'enritmoSyncDeviceId';
const WRITE_TOKEN_KEY = 'enritmoSyncWriteToken';
const READ_TOKEN_KEY = 'enritmoSyncReadToken';
const NAMESPACE_KEY = 'enritmoSyncNamespace';
const SNAPSHOT_ENDPOINT = '/api/tasks-snapshot';
const KEYS_ENDPOINT = '/api/sync-keys';
const DEBOUNCE_MS = 500;
const PUSH_TIMEOUT_MS = 15000;
const CONTROL_TIMEOUT_MS = 10000;

const WRITE_TOKEN_RE = /^erw_[0-9a-f]{64}$/;
const READ_TOKEN_RE = /^err_[0-9a-f]{64}$/;
const NAMESPACE_RE = /^[0-9a-f]{32}$/;

export type SyncKind = 'personal' | 'manual' | 'off';

export interface SyncStatus {
  kind: SyncKind;
  namespaceId: string;
  readToken: string;
}

export type SyncActionResult =
  | { ok: true; namespaceId: string; readToken: string; pushed: boolean }
  | { ok: false; error: string };

interface StoredPersonal {
  namespaceId: string;
  writeToken: string;
  readToken: string;
}

interface WriteCredentials {
  token: string;
  deviceId?: string;
}

let timer: ReturnType<typeof setTimeout> | null = null;
let latestTasks: readonly Task[] | null = null;
let isDirty = false;
let listenersBound = false;
let queue: Promise<void> = Promise.resolve();

function storageGet(key: string): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

function storageSet(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (value) window.localStorage.setItem(key, value);
    else window.localStorage.removeItem(key);
  } catch {
    // localStorage unavailable; keep runtime behavior local-only
  }
}

function storageRemove(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

function readStoredPersonal(): StoredPersonal | null {
  const namespaceId = storageGet(NAMESPACE_KEY).trim();
  const writeToken = storageGet(WRITE_TOKEN_KEY).trim();
  const readToken = storageGet(READ_TOKEN_KEY).trim();
  if (!NAMESPACE_RE.test(namespaceId)) return null;
  if (!WRITE_TOKEN_RE.test(writeToken) || !READ_TOKEN_RE.test(readToken)) return null;
  return { namespaceId, writeToken, readToken };
}

function writeStoredPersonal(keys: StoredPersonal): void {
  storageSet(NAMESPACE_KEY, keys.namespaceId);
  storageSet(WRITE_TOKEN_KEY, keys.writeToken);
  storageSet(READ_TOKEN_KEY, keys.readToken);
}

function clearStoredPersonal(): void {
  storageRemove(NAMESPACE_KEY);
  storageRemove(WRITE_TOKEN_KEY);
  storageRemove(READ_TOKEN_KEY);
}

function activeWriteCredentials(): WriteCredentials | null {
  const personal = readStoredPersonal();
  if (personal) return { token: personal.writeToken };
  const manual = storageGet(MANUAL_TOKEN_KEY).trim();
  if (!manual) return null;
  const deviceId = storageGet(MANUAL_DEVICE_KEY).trim();
  return deviceId ? { token: manual, deviceId } : { token: manual };
}

export function getSyncStatus(): SyncStatus {
  const personal = readStoredPersonal();
  if (personal) {
    return { kind: 'personal', namespaceId: personal.namespaceId, readToken: personal.readToken };
  }
  if (storageGet(MANUAL_TOKEN_KEY).trim()) {
    return { kind: 'manual', namespaceId: '', readToken: '' };
  }
  return { kind: 'off', namespaceId: '', readToken: '' };
}

export function getSyncToken(): string {
  return storageGet(MANUAL_TOKEN_KEY);
}

export function setSyncToken(token: string): void {
  const trimmed = token.trim();
  if (trimmed) {
    clearStoredPersonal();
    storageSet(MANUAL_TOKEN_KEY, trimmed);
  } else {
    storageRemove(MANUAL_TOKEN_KEY);
  }
  if (trimmed && latestTasks) scheduleTimer(0);
}

async function postSnapshot(tasks: readonly Task[], creds: WriteCredentials): Promise<number> {
  try {
    const body = creds.deviceId ? { tasks, deviceId: creds.deviceId } : { tasks };
    const res = await fetch(SNAPSHOT_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${creds.token}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(PUSH_TIMEOUT_MS),
    });
    return res.status;
  } catch {
    return 0;
  }
}

async function flushLoop(): Promise<void> {
  while (isDirty) {
    const tasks = latestTasks;
    const creds = activeWriteCredentials();
    if (!tasks || !creds) {
      isDirty = false;
      return;
    }
    isDirty = false;
    const status = await postSnapshot(tasks, creds);
    if (status < 200 || status >= 300) {
      return;
    }
  }
}

function enqueueFlush(): Promise<void> {
  const run = queue.then(() => flushLoop()).catch(() => {});
  queue = run;
  return run;
}

function scheduleTimer(delay: number): void {
  if (typeof window === 'undefined') return;
  if (timer !== null) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void enqueueFlush();
  }, delay);
}

export function scheduleTaskSync(tasks: readonly Task[]): void {
  latestTasks = tasks;
  if (!activeWriteCredentials()) {
    isDirty = false;
    return;
  }
  isDirty = true;
  bindListeners();
  if (timer !== null) return;
  scheduleTimer(DEBOUNCE_MS);
}

export function syncTasksNow(tasks: readonly Task[]): void {
  latestTasks = tasks;
  if (!activeWriteCredentials()) return;
  isDirty = true;
  bindListeners();
  scheduleTimer(0);
}

function bindListeners(): void {
  if (listenersBound || typeof window === 'undefined') return;
  listenersBound = true;
  const resync = () => {
    if (latestTasks && activeWriteCredentials()) scheduleTaskSync(latestTasks);
  };
  window.addEventListener('online', resync);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') resync();
    });
  }
}

function isValidKeysPayload(value: unknown): value is StoredPersonal {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.namespaceId === 'string' &&
    NAMESPACE_RE.test(v.namespaceId) &&
    typeof v.writeToken === 'string' &&
    WRITE_TOKEN_RE.test(v.writeToken) &&
    typeof v.readToken === 'string' &&
    READ_TOKEN_RE.test(v.readToken)
  );
}

async function controlRequest(action: 'create' | 'rotate' | 'revoke', writeToken?: string): Promise<{ status: number; data: unknown }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (writeToken) headers.Authorization = `Bearer ${writeToken}`;
  try {
    const res = await fetch(KEYS_ENDPOINT, {
      method: 'POST',
      headers,
      body: JSON.stringify({ action }),
      signal: AbortSignal.timeout(CONTROL_TIMEOUT_MS),
    });
    const data = await res.json().catch(() => null);
    return { status: res.status, data };
  } catch {
    return { status: 0, data: null };
  }
}

export async function activatePersonalSync(tasks?: readonly Task[]): Promise<SyncActionResult> {
  const existing = readStoredPersonal();
  if (existing) {
    const creds: WriteCredentials = { token: existing.writeToken };
    const checkStatus = tasks
      ? await postSnapshot(tasks, creds)
      : await fetch(SNAPSHOT_ENDPOINT, {
          headers: { Authorization: `Bearer ${existing.readToken}` },
          signal: AbortSignal.timeout(CONTROL_TIMEOUT_MS),
        }).then((r) => r.status).catch(() => 0);

    if (checkStatus >= 200 && checkStatus < 300) {
      latestTasks = tasks ?? latestTasks;
      isDirty = false;
      bindListeners();
      return { ok: true, namespaceId: existing.namespaceId, readToken: existing.readToken, pushed: Boolean(tasks) };
    }
    if (checkStatus !== 401 && checkStatus !== 403) {
      return { ok: false, error: 'No se pudo contactar al servidor de sincronización. Intentá de nuevo en unos segundos.' };
    }
    clearStoredPersonal();
  }

  const created = await controlRequest('create');
  if (created.status !== 200 || !isValidKeysPayload(created.data)) {
    return {
      ok: false,
      error: created.status === 429
        ? 'Demasiados intentos seguidos. Esperá unos minutos y volvé a probar.'
        : 'No se pudo activar la conexión con el servidor. Intentá de nuevo.',
    };
  }

  writeStoredPersonal(created.data);
  storageRemove(MANUAL_TOKEN_KEY);
  latestTasks = tasks ?? latestTasks;

  let pushed = true;
  if (latestTasks) {
    isDirty = false;
    const pushStatus = await postSnapshot(latestTasks, { token: created.data.writeToken });
    pushed = pushStatus >= 200 && pushStatus < 300;
  }

  bindListeners();
  return {
    ok: true,
    namespaceId: created.data.namespaceId,
    readToken: created.data.readToken,
    pushed,
  };
}

export async function rotatePersonalSync(tasks?: readonly Task[]): Promise<SyncActionResult> {
  const current = readStoredPersonal();
  if (!current) {
    return { ok: false, error: 'Todavía no hay una conexión activa que regenerar.' };
  }

  const rotated = await controlRequest('rotate', current.writeToken);
  if (rotated.status !== 200 || !isValidKeysPayload(rotated.data)) {
    return { ok: false, error: 'No se pudieron regenerar las claves. Intentá de nuevo.' };
  }

  writeStoredPersonal(rotated.data);
  latestTasks = tasks ?? latestTasks;
  let pushed = true;
  if (latestTasks) {
    isDirty = false;
    const pushStatus = await postSnapshot(latestTasks, { token: rotated.data.writeToken });
    pushed = pushStatus >= 200 && pushStatus < 300;
  }

  return {
    ok: true,
    namespaceId: rotated.data.namespaceId,
    readToken: rotated.data.readToken,
    pushed,
  };
}

export async function deactivatePersonalSync(): Promise<{ ok: boolean }> {
  const current = readStoredPersonal();
  const manual = storageGet(MANUAL_TOKEN_KEY).trim();

  if (current) {
    await controlRequest('revoke', current.writeToken);
  }

  clearStoredPersonal();
  if (manual) storageRemove(MANUAL_TOKEN_KEY);
  storageRemove(MANUAL_DEVICE_KEY);
  isDirty = false;
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }

  return { ok: true };
}

import { timingSafeEqual } from 'node:crypto';
import { kv } from '@vercel/kv';
import { rateLimit, type Handler, type VercelReq } from './_lib.js';
import { authenticatePersonalToken, personalSnapshotKey } from './_syncKeys.js';
import type { Task } from '../src/types/index.js';

interface SnapshotPayload {
  updatedAt: string | null;
  tasks: Task[];
}

function headerValue(req: VercelReq, name: string): string {
  const headers = req.headers ?? {};
  const direct = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(direct)) return direct[0] ?? '';
  if (typeof direct === 'string') return direct;
  return headers.get?.(name) ?? '';
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

function extractBearer(req: VercelReq): string {
  const auth = headerValue(req, 'authorization');
  const match = auth.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

function isAuthorized(token: string, allowMcpKey: boolean): boolean {
  const syncSecret = process.env.SYNC_SECRET;
  const mcpKey = process.env.MCP_API_KEY;
  let ok = Boolean(syncSecret) && safeEqual(token, syncSecret!);
  if (allowMcpKey && mcpKey) {
    ok = safeEqual(token, mcpKey) || ok;
  }
  return ok;
}

function resolveKey(deviceId: unknown): string | null {
  if (deviceId === undefined || deviceId === null || deviceId === '') return 'tasks:snapshot';
  if (typeof deviceId !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(deviceId)) return null;
  return `tasks:snapshot:${deviceId}`;
}

function isValidTask(value: unknown): value is Task {
  if (!value || typeof value !== 'object') return false;
  const t = value as Partial<Task>;
  return (
    typeof t.id === 'string' &&
    typeof t.title === 'string' &&
    (t.priority === 'low' || t.priority === 'medium' || t.priority === 'high') &&
    typeof t.completed === 'boolean'
  );
}

const handler = (async (req, res) => {
  res.setHeader?.('Cache-Control', 'no-store');
  res.setHeader?.('Content-Type', 'application/json');

  const method = req.method ?? 'GET';
  if (method !== 'GET' && method !== 'POST') {
    res.setHeader?.('Allow', 'GET, POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const token = extractBearer(req);
  const personal = token ? await authenticatePersonalToken(token) : null;
  const personalKey = personal ? personalSnapshotKey(personal.namespaceId) : null;

  if (personalKey) {
    if (method === 'POST' && personal?.scope !== 'write') {
      res.status(403).json({ error: 'Read-only key cannot write' });
      return;
    }
  } else if (!token || !isAuthorized(token, method === 'GET')) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const ip = headerValue(req, 'x-forwarded-for').split(',')[0].trim() || 'unknown';
  const rateScope = personal ? `ns:${personal.namespaceId}` : `ip:${ip}`;
  if (!(await rateLimit(`tasks-snapshot:${rateScope}`, method === 'POST' ? 60 : 120, 60))) {
    res.status(429).json({ error: 'Too many requests' });
    return;
  }

  const queryDeviceId = req.query?.deviceId;
  const queryDevice = Array.isArray(queryDeviceId) ? queryDeviceId[0] : queryDeviceId;

  if (method === 'GET') {
    const key = personalKey ?? resolveKey(queryDevice);
    if (!key) {
      res.status(400).json({ error: 'Invalid deviceId' });
      return;
    }
    const snapshot = await kv.get<SnapshotPayload>(key);
    res.status(200).json(snapshot ?? { updatedAt: null, tasks: [] });
    return;
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      res.status(400).json({ error: 'Invalid JSON body' });
      return;
    }
  }

  const payload = body as { tasks?: unknown; deviceId?: unknown } | null | undefined;
  if (!payload || !Array.isArray(payload.tasks)) {
    res.status(400).json({ error: 'Body must include tasks array' });
    return;
  }
  if (payload.tasks.length > 5000 || !payload.tasks.every(isValidTask)) {
    res.status(400).json({ error: 'Invalid or excessive tasks (max 5000)' });
    return;
  }

  const key = personalKey ?? resolveKey(payload.deviceId ?? queryDevice);
  if (!key) {
    res.status(400).json({ error: 'Invalid deviceId' });
    return;
  }

  const snapshot: SnapshotPayload = {
    updatedAt: new Date().toISOString(),
    tasks: payload.tasks,
  };
  await kv.set(key, snapshot);
  res.status(200).json({ ok: true, updatedAt: snapshot.updatedAt, count: snapshot.tasks.length });
}) as Handler;

export default handler;

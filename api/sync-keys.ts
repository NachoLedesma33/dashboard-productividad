import { rateLimit, type Handler, type VercelReq } from './_lib.js';
import {
  createPersonalSpace,
  revokePersonalSpace,
  rotatePersonalSpace,
} from './_syncKeys.js';

function headerValue(req: VercelReq, name: string): string {
  const headers = req.headers ?? {};
  const direct = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(direct)) return direct[0] ?? '';
  if (typeof direct === 'string') return direct;
  return headers.get?.(name) ?? '';
}

function extractBearer(req: VercelReq): string {
  const auth = headerValue(req, 'authorization');
  const match = auth.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

const handler = (async (req, res) => {
  res.setHeader?.('Cache-Control', 'no-store');
  res.setHeader?.('Content-Type', 'application/json');

  if (req.method !== 'POST') {
    res.setHeader?.('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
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

  const action = (body as { action?: unknown } | null | undefined)?.action;
  if (action !== 'create' && action !== 'rotate' && action !== 'revoke') {
    res.status(400).json({ error: 'Invalid action (expected create, rotate or revoke)' });
    return;
  }

  const ip = headerValue(req, 'x-forwarded-for').split(',')[0].trim() || 'unknown';

  try {
    if (action === 'create') {
      if (!(await rateLimit(`sync-keys:create:${ip}`, 30, 600))) {
        res.status(429).json({ error: 'Too many requests' });
        return;
      }
      const keys = await createPersonalSpace();
      res.status(200).json(keys);
      return;
    }

    if (!(await rateLimit(`sync-keys:${action}:${ip}`, 20, 60))) {
      res.status(429).json({ error: 'Too many requests' });
      return;
    }

    const token = extractBearer(req);
    if (!token) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    if (action === 'rotate') {
      const rotated = await rotatePersonalSpace(token);
      if (!rotated) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      res.status(200).json(rotated);
      return;
    }

    const ok = await revokePersonalSpace(token);
    if (!ok) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    res.status(200).json({ ok: true });
  } catch (err) {
    console.error('[sync-keys] request failed:', err instanceof Error ? err.message : 'unknown');
    res.status(500).json({ error: 'Internal error' });
  }
}) as Handler;

export default handler;

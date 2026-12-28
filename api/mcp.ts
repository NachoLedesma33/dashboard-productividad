import { timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { kv } from '@vercel/kv';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import { resolveProject, type Priority, type Task } from '../src/types/index.js';
import { authenticatePersonalToken, personalSnapshotKey } from './_syncKeys.js';

interface Snapshot {
  updatedAt: string | null;
  tasks: Task[];
}

interface ToolContext {
  snapshotKey: string;
  defaultProject?: string;
  timeZone: string;
}

const PRIORITY_LABEL: Record<Priority, string> = { high: 'alta', medium: 'media', low: 'baja' };
const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

function norm(value: string): string {
  return value
    .normalize('NFD')
    .split('')
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code < 0x300 || code > 0x36f;
    })
    .join('')
    .trim()
    .toLowerCase();
}

function isAllProjects(value?: string): boolean {
  if (!value) return false;
  const n = norm(value);
  return n === '*' || n === 'todos' || n === 'all';
}

function toDate(value: unknown): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(d.getTime()) ? null : d;
}

function resolveTimeZone(): string {
  const tz = (process.env.TZ || '').trim();
  if (tz && !tz.startsWith(':')) {
    try {
      new Intl.DateTimeFormat('es-AR', { timeZone: tz });
      return tz;
    } catch {
      // Fall back to default timezone below.
    }
  }
  return 'America/Argentina/Buenos_Aires';
}

function formatDateTime(value: unknown, timeZone: string): string | null {
  const d = toDate(value);
  if (!d) return null;
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone,
  }).format(d);
}

function formatSnapshotStamp(updatedAt: string | null, timeZone: string): string {
  const stamp = formatDateTime(updatedAt, timeZone);
  return stamp ? `snapshot: ${stamp}` : 'sin fecha de snapshot';
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

function headerValue(req: IncomingMessage, name: string): string {
  const raw = req.headers[name.toLowerCase()];
  if (Array.isArray(raw)) return raw[0] ?? '';
  return raw ?? '';
}

async function loadSnapshot(key: string): Promise<Snapshot | null> {
  return kv.get<Snapshot>(key);
}

function taskLine(task: Task, timeZone: string, showProject: boolean): string {
  const parts = [`- [${PRIORITY_LABEL[task.priority]}] ${task.title} (id: ${task.id.slice(0, 8)})`];
  if (showProject) parts.push(`proyecto: ${resolveProject(task)}`);
  const reminder = formatDateTime(task.reminderAt, timeZone);
  if (reminder) {
    const d = toDate(task.reminderAt);
    const overdue = d !== null && d.getTime() < Date.now() && !task.completed;
    parts.push(`aviso: ${reminder}${overdue ? ' (vencido)' : ''}`);
  }
  return parts.join(' · ');
}

function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    const rankDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    if (rankDiff !== 0) return rankDiff;
    const ra = toDate(a.reminderAt)?.getTime() ?? Number.MAX_SAFE_INTEGER;
    const rb = toDate(b.reminderAt)?.getTime() ?? Number.MAX_SAFE_INTEGER;
    if (ra !== rb) return ra - rb;
    const ca = toDate(a.createdAt)?.getTime() ?? 0;
    const cb = toDate(b.createdAt)?.getTime() ?? 0;
    return ca - cb;
  });
}

function noSnapshotText(): string {
  return 'Todavía no llegó ninguna sincronización desde En Ritmo. Abrí la app, tocá el ícono de enlace (arriba a la derecha) para conectar asistentes, ingresá tu clave de conexión y tocá "Guardar y probar".';
}

function buildProjectsText(tasks: Task[], updatedAt: string | null, timeZone: string): string {
  const pending = tasks.filter((t) => !t.completed);
  if (pending.length === 0) {
    return `No hay tareas pendientes en este momento. (${formatSnapshotStamp(updatedAt, timeZone)})`;
  }
  const groups = new Map<string, { total: number; high: number; medium: number; low: number }>();
  for (const t of pending) {
    const name = resolveProject(t);
    const g = groups.get(name) ?? { total: 0, high: 0, medium: 0, low: 0 };
    g.total += 1;
    g[t.priority] += 1;
    groups.set(name, g);
  }
  const sorted = Array.from(groups.entries()).sort((a, b) => {
    if (b[1].high !== a[1].high) return b[1].high - a[1].high;
    return b[1].total - a[1].total;
  });
  const lines = sorted.map(([name, g]) => `- ${name}: ${g.total} pendientes (${g.high} alta, ${g.medium} media, ${g.low} baja)`);
  return [
    `Proyectos con pendientes (${sorted.length}, total ${pending.length} tareas · ${formatSnapshotStamp(updatedAt, timeZone)}):`,
    ...lines,
  ].join('\n');
}

function filterTasks(
  tasks: Task[],
  args: { project?: string; priority?: Priority; query?: string; includeCompleted?: boolean },
  defaultProject?: string,
): { filtered: Task[]; effectiveProject?: string } {
  const rawProject = args.project ?? defaultProject;
  const effectiveProject = rawProject && !isAllProjects(rawProject) ? rawProject.trim() : undefined;
  const query = args.query?.trim();

  const filtered = tasks.filter((t) => {
    if (!args.includeCompleted && t.completed) return false;
    if (effectiveProject && norm(resolveProject(t)) !== norm(effectiveProject)) return false;
    if (args.priority && t.priority !== args.priority) return false;
    if (query && !norm(t.title).includes(norm(query))) return false;
    return true;
  });
  return { filtered, effectiveProject };
}

function registerTools(server: McpServer, ctx: ToolContext): void {
  server.registerTool(
    'list_projects',
    {
      description: 'Lista los proyectos de En Ritmo que tienen tareas pendientes, con conteo por prioridad. Úsala cuando no sepas qué proyectos existen o te pregunten sobre qué proyectos hay cosas pendientes.',
      inputSchema: {},
    },
    async () => {
      const snapshot = await loadSnapshot(ctx.snapshotKey);
      if (!snapshot?.updatedAt) {
        return { content: [{ type: 'text', text: noSnapshotText() }] };
      }
      const text = buildProjectsText(snapshot.tasks, snapshot.updatedAt, ctx.timeZone);
      return { content: [{ type: 'text', text }] };
    },
  );

  server.registerTool(
    'list_tasks',
    {
      description: 'Lista tareas de En Ritmo (pendientes por defecto) filtrables por proyecto, prioridad o texto. Si se omite `project`, usa el proyecto por defecto de la conexión si existe; pasá project "*" para ver todos los proyectos.',
      inputSchema: {
        project: z.string().max(80).optional().describe('Nombre del proyecto (ej. Roleito) o "*" para todos'),
        priority: z.enum(['low', 'medium', 'high']).optional().describe('Filtrar por prioridad: low, medium o high'),
        query: z.string().max(120).optional().describe('Texto a buscar dentro del título (sin distinguir mayúsculas ni acentos)'),
        includeCompleted: z.boolean().optional().describe('Incluir tareas completadas además de pendientes (default false)'),
        limit: z.number().int().min(1).max(200).optional().describe('Máximo de tareas a devolver (default 50)'),
      },
    },
    async (args) => {
      const snapshot = await loadSnapshot(ctx.snapshotKey);
      if (!snapshot?.updatedAt) {
        return { content: [{ type: 'text', text: noSnapshotText() }] };
      }
      const { filtered, effectiveProject } = filterTasks(snapshot.tasks, args, ctx.defaultProject);
      const sorted = sortTasks(filtered);
      const limit = args.limit ?? 50;
      const shown = sorted.slice(0, limit);
      const scopeLabel = effectiveProject ? `proyecto: ${effectiveProject}` : 'todos los proyectos';
      const statusLabel = args.includeCompleted ? 'tareas (incluye completadas)' : 'pendientes';

      if (shown.length === 0) {
        return {
          content: [{
            type: 'text',
            text: `No se encontraron ${statusLabel} (${scopeLabel}${args.priority ? `, prioridad ${PRIORITY_LABEL[args.priority]}` : ''}${args.query ? `, texto "${args.query}"` : ''}).\n${buildProjectsText(snapshot.tasks, snapshot.updatedAt, ctx.timeZone)}`,
          }],
        };
      }

      const countText = sorted.length > shown.length ? `${shown.length} de ${sorted.length}` : `${shown.length}`;
      const capStatus = statusLabel.charAt(0).toUpperCase() + statusLabel.slice(1);
      const header = `${capStatus} (${countText} · ${scopeLabel} · ${formatSnapshotStamp(snapshot.updatedAt, ctx.timeZone)}):`;
      const lines = shown.map((t) => {
        const base = taskLine(t, ctx.timeZone, !effectiveProject);
        return t.completed ? `${base} [COMPLETADA]` : base;
      });
      const tail = sorted.length > shown.length ? [`... y ${sorted.length - shown.length} más (usá limit o filtros para acotar).`] : [];
      return { content: [{ type: 'text', text: [header, ...lines, ...tail].join('\n') }] };
    },
  );

  server.registerTool(
    'project_summary',
    {
      description: 'Resume qué falta hacer en un proyecto específico: totales por prioridad, tareas de mayor prioridad primero y recordatorios próximos o vencidos. Ideal para "¿qué me falta en este proyecto?".',
      inputSchema: {
        project: z.string().max(80).optional().describe('Nombre del proyecto. Si se omite, usa el proyecto por defecto de la conexión (o panorama general si no hay).'),
      },
    },
    async (args) => {
      const snapshot = await loadSnapshot(ctx.snapshotKey);
      if (!snapshot?.updatedAt) {
        return { content: [{ type: 'text', text: noSnapshotText() }] };
      }
      const rawProject = args.project ?? ctx.defaultProject;
      if (!rawProject || isAllProjects(rawProject)) {
        return {
          content: [{
            type: 'text',
            text: `${buildProjectsText(snapshot.tasks, snapshot.updatedAt, ctx.timeZone)}\nLlamá de nuevo a project_summary pasando project="NombreProyecto" para el detalle, o usá list_tasks con project="*" para ver todo.`,
          }],
        };
      }

      const project = rawProject.trim();
      const pending = snapshot.tasks.filter((t) => !t.completed && norm(resolveProject(t)) === norm(project));
      if (pending.length === 0) {
        return {
          content: [{
            type: 'text',
            text: `No hay tareas pendientes en proyecto "${project}".\n\n${buildProjectsText(snapshot.tasks, snapshot.updatedAt, ctx.timeZone)}`,
          }],
        };
      }

      const sorted = sortTasks(pending);
      const counts: Record<Priority, number> = { high: 0, medium: 0, low: 0 };
      for (const t of pending) counts[t.priority] += 1;

      const sections: string[] = [
        `Pendientes en ${resolveProject(sorted[0])}: ${pending.length} tareas (${counts.high} alta, ${counts.medium} media, ${counts.low} baja)`,
      ];

      for (const p of ['high', 'medium', 'low'] as const) {
        const group = sorted.filter((t) => t.priority === p);
        if (group.length === 0) continue;
        const cap = p === 'low' ? 10 : 25;
        sections.push('', `${PRIORITY_LABEL[p].toUpperCase()} (${group.length}):`);
        for (const t of group.slice(0, cap)) {
          sections.push(taskLine(t, ctx.timeZone, false));
        }
        if (group.length > cap) sections.push(`... y ${group.length - cap} más de prioridad ${PRIORITY_LABEL[p]}`);
      }

      const now = Date.now();
      const upcoming = sorted
        .filter((t) => {
          const d = toDate(t.reminderAt);
          return d !== null && d.getTime() <= now + 48 * 60 * 60 * 1000;
        })
        .sort((a, b) => (toDate(a.reminderAt)?.getTime() ?? 0) - (toDate(b.reminderAt)?.getTime() ?? 0));
      if (upcoming.length > 0) {
        sections.push('', `Recordatorios vencidos o dentro de 48 h (${upcoming.length}):`);
        for (const t of upcoming.slice(0, 15)) {
          const d = toDate(t.reminderAt);
          const tag = d && d.getTime() < now ? 'VENCIDO' : 'próximo';
          sections.push(`- [${tag}] ${t.title} · ${formatDateTime(t.reminderAt, ctx.timeZone)}`);
        }
      }

      sections.push('', `(${formatSnapshotStamp(snapshot.updatedAt, ctx.timeZone)})`);
      return { content: [{ type: 'text', text: sections.join('\n') }] };
    },
  );
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if ((req.method ?? 'POST').toUpperCase() === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Allow', 'POST, GET, DELETE, OPTIONS');
    res.end();
    return;
  }

  const auth = headerValue(req, 'authorization');
  const match = auth.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : '';
  const expectedKey = process.env.MCP_API_KEY || '';

  const personal = token ? await authenticatePersonalToken(token) : null;
  const personalKey = personal ? personalSnapshotKey(personal.namespaceId) : null;
  const isLegacyMcp = !personalKey && Boolean(expectedKey) && Boolean(token) && safeEqual(token, expectedKey);

  if (!personalKey && !isLegacyMcp) {
    res.setHeader('WWW-Authenticate', 'Bearer');
    sendJson(res, 401, { error: 'Unauthorized' });
    return;
  }

  const url = new URL(req.url ?? '/', 'http://localhost');
  let snapshotKey = personalKey ?? 'tasks:snapshot';
  if (!personalKey) {
    const rawDevice = url.searchParams.get('deviceId')?.trim() ?? '';
    if (rawDevice && !/^[a-zA-Z0-9_-]{1,64}$/.test(rawDevice)) {
      sendJson(res, 400, { error: 'Invalid deviceId' });
      return;
    }
    if (rawDevice) snapshotKey = `tasks:snapshot:${rawDevice}`;
  }

  const projectParam = url.searchParams.get('project')?.trim() || headerValue(req, 'x-default-project').trim();
  const defaultProject = projectParam ? projectParam.slice(0, 80) : undefined;
  const timeZone = resolveTimeZone();

  let parsedBody: unknown = (req as IncomingMessage & { body?: unknown }).body;
  if (typeof parsedBody === 'string') {
    try {
      parsedBody = JSON.parse(parsedBody);
    } catch {
      sendJson(res, 400, { jsonrpc: '2.0', error: { code: -32700, message: 'Parse error' }, id: null });
      return;
    }
  }

  const server = new McpServer({ name: 'enritmo', version: '1.0.0' });
  registerTools(server, { snapshotKey, defaultProject, timeZone });

  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  let closed = false;
  const cleanup = () => {
    if (closed) return;
    closed = true;
    void transport.close().catch(() => {});
    void server.close().catch(() => {});
  };
  res.on('close', cleanup);

  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, parsedBody);
  } catch (error) {
    console.error('[MCP] request failed:', error);
    cleanup();
    if (!res.headersSent) {
      sendJson(res, 500, { jsonrpc: '2.0', error: { code: -32603, message: 'Internal server error' }, id: null });
    } else if (!res.writableEnded) {
      res.end();
    }
  }
}

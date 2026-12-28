import { createHash, randomBytes } from 'node:crypto';
import { kv } from '@vercel/kv';

export type TokenScope = 'write' | 'read';

export interface KeyRecord {
  namespaceId: string;
  scope: TokenScope;
}

export interface PersonalKeys {
  namespaceId: string;
  writeToken: string;
  readToken: string;
}

interface NamespaceRecord {
  writeHash: string;
  readHash: string;
  createdAt: string;
}

const NAMESPACE_RE = /^[0-9a-f]{32}$/;
const WRITE_TOKEN_RE = /^erw_[0-9a-f]{64}$/;
const READ_TOKEN_RE = /^err_[0-9a-f]{64}$/;

function sha256(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function formatScope(token: string): TokenScope | null {
  if (WRITE_TOKEN_RE.test(token)) return 'write';
  if (READ_TOKEN_RE.test(token)) return 'read';
  return null;
}

function namespaceKey(namespaceId: string): string {
  return `ns:${namespaceId}`;
}

function tokenRecordKey(hash: string): string {
  return `keyrec:${hash}`;
}

export function personalSnapshotKey(namespaceId: string): string | null {
  if (!NAMESPACE_RE.test(namespaceId)) return null;
  return `tasks:snapshot:u:${namespaceId}`;
}

function generatePair(): { writeToken: string; readToken: string } {
  return {
    writeToken: `erw_${randomBytes(32).toString('hex')}`,
    readToken: `err_${randomBytes(32).toString('hex')}`,
  };
}

export async function createPersonalSpace(): Promise<PersonalKeys> {
  const namespaceId = randomBytes(16).toString('hex');
  const { writeToken, readToken } = generatePair();
  const writeHash = sha256(writeToken);
  const readHash = sha256(readToken);

  const nsRecord: NamespaceRecord = {
    writeHash,
    readHash,
    createdAt: new Date().toISOString(),
  };

  await Promise.all([
    kv.set(namespaceKey(namespaceId), nsRecord),
    kv.set(tokenRecordKey(writeHash), { namespaceId, scope: 'write' } satisfies KeyRecord),
    kv.set(tokenRecordKey(readHash), { namespaceId, scope: 'read' } satisfies KeyRecord),
  ]);

  return { namespaceId, writeToken, readToken };
}

export async function authenticatePersonalToken(token: string): Promise<KeyRecord | null> {
  const trimmed = token.trim();
  const expectedScope = formatScope(trimmed);
  if (!expectedScope) return null;

  const hash = sha256(trimmed);
  const rec = await kv.get<KeyRecord>(tokenRecordKey(hash));
  if (!rec || typeof rec.namespaceId !== 'string' || !NAMESPACE_RE.test(rec.namespaceId)) return null;
  if (rec.scope !== expectedScope) return null;

  const ns = await kv.get<NamespaceRecord>(namespaceKey(rec.namespaceId));
  if (!ns) return null;
  if (expectedScope === 'write' && ns.writeHash !== hash) return null;
  if (expectedScope === 'read' && ns.readHash !== hash) return null;

  return { namespaceId: rec.namespaceId, scope: expectedScope };
}

export async function rotatePersonalSpace(writeToken: string): Promise<PersonalKeys | null> {
  const auth = await authenticatePersonalToken(writeToken);
  if (!auth || auth.scope !== 'write') return null;

  const nsKey = namespaceKey(auth.namespaceId);
  const current = await kv.get<NamespaceRecord>(nsKey);
  if (!current) return null;

  const { writeToken: nextWrite, readToken: nextRead } = generatePair();
  const writeHash = sha256(nextWrite);
  const readHash = sha256(nextRead);
  const nextRecord: NamespaceRecord = {
    writeHash,
    readHash,
    createdAt: current.createdAt,
  };

  await Promise.all([
    kv.set(nsKey, nextRecord),
    kv.set(tokenRecordKey(writeHash), { namespaceId: auth.namespaceId, scope: 'write' } satisfies KeyRecord),
    kv.set(tokenRecordKey(readHash), { namespaceId: auth.namespaceId, scope: 'read' } satisfies KeyRecord),
  ]);

  const oldKeys = [tokenRecordKey(current.writeHash), tokenRecordKey(current.readHash)];
  await Promise.all(oldKeys.map((k) => kv.del(k).catch(() => 0)));

  return { namespaceId: auth.namespaceId, writeToken: nextWrite, readToken: nextRead };
}

export async function revokePersonalSpace(writeToken: string): Promise<boolean> {
  const auth = await authenticatePersonalToken(writeToken);
  if (!auth || auth.scope !== 'write') return false;

  const ns = await kv.get<NamespaceRecord>(namespaceKey(auth.namespaceId));
  const hashes = new Set<string>([sha256(writeToken)]);
  if (ns) {
    hashes.add(ns.writeHash);
    hashes.add(ns.readHash);
  }

  const deletions: Promise<unknown>[] = [kv.del(namespaceKey(auth.namespaceId))];
  const snapshotKey = personalSnapshotKey(auth.namespaceId);
  if (snapshotKey) deletions.push(kv.del(snapshotKey));
  for (const h of hashes) {
    deletions.push(kv.del(tokenRecordKey(h)));
  }

  await Promise.all(deletions);
  return true;
}

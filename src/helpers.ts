import { isReadOnly } from './mailchimp-api.ts';

export function errMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export function errStatus(e: unknown): number {
  return (e as { status?: number })?.status ?? 500;
}

export function qp(req: { url: string; query?: Record<string, unknown> }, key: string): string | undefined {
  const q = req.query?.[key];
  if (q !== undefined && q !== null && String(q) !== '') return String(q);
  try { return new URL(req.url, 'http://_').searchParams.get(key) ?? undefined; } catch { return undefined; }
}

export function truthyFull(req: { url: string; query?: Record<string, unknown> }): boolean {
  const v = qp(req, 'full');
  return v === 'true' || v === '1';
}

export function writeGuard(): { ok: false; error: string } | null {
  if (isReadOnly()) return { ok: false, error: 'MCP_READONLY is enabled — write operations are blocked' };
  return null;
}

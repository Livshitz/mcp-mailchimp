import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const DEFAULT_DIR = '.mcp-mailchimp/cache';

export function spoolThreshold(): number {
  const n = parseInt(process.env.MCP_MAILCHIMP_SPOOL_THRESHOLD ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : 12_000;
}

export function cacheDir(): string {
  const d = process.env.MCP_CACHE_DIR?.trim();
  return resolve(d || DEFAULT_DIR);
}

function summarize(p: unknown): Record<string, unknown> {
  if (!p || typeof p !== 'object') return { type: typeof p };
  const o = p as Record<string, unknown>;
  if (Array.isArray(o.lists)) return { listCount: (o.lists as unknown[]).length };
  if (Array.isArray(o.members)) return { memberCount: (o.members as unknown[]).length };
  if (Array.isArray(o.campaigns)) return { campaignCount: (o.campaigns as unknown[]).length };
  if (Array.isArray(o.segments)) return { segmentCount: (o.segments as unknown[]).length };
  if (Array.isArray(o.tags)) return { tagCount: (o.tags as unknown[]).length };
  if (Array.isArray(o.templates)) return { templateCount: (o.templates as unknown[]).length };
  if (o.exact_matches || o.full_search) return { type: 'search_results' };
  return { keys: Object.keys(o).slice(0, 12) };
}

export function inlineOrSpool(toolSlug: string, payload: unknown): unknown {
  const json = JSON.stringify(payload);
  if (json.length <= spoolThreshold()) return payload;
  const dir = cacheDir();
  mkdirSync(dir, { recursive: true });
  const safe = toolSlug.replace(/[^a-z0-9_-]/gi, '_');
  const file = join(dir, `${safe}_${Date.now()}.json`);
  writeFileSync(file, json, 'utf-8');
  return {
    spooled: true,
    file,
    sizeBytes: Buffer.byteLength(json, 'utf8'),
    summary: summarize(payload),
    hint: 'Large Mailchimp result written to disk. Read `file` with the Read tool for full data.',
  };
}

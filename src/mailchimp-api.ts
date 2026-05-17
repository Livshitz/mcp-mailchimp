import { createHash } from 'node:crypto';

export function requireKey(): { key: string; dc: string } {
  const k = process.env.MAILCHIMP_API_KEY?.trim();
  if (!k) throw new Error('MAILCHIMP_API_KEY is not set');
  const parts = k.split('-');
  const dc = parts[parts.length - 1];
  if (!dc) throw new Error('MAILCHIMP_API_KEY must end with -<dc> (e.g. abc123-us6)');
  return { key: k, dc };
}

export function subscriberHash(email: string): string {
  return createHash('md5').update(email.toLowerCase().trim()).digest('hex');
}

export function isReadOnly(): boolean {
  return process.env.MCP_READONLY === 'true';
}

export async function mcApi<T>(
  path: string,
  opts: { method?: string; body?: unknown; params?: Record<string, string | number | undefined> } = {},
): Promise<T> {
  const { key, dc } = requireKey();
  const url = new URL(`https://${dc}.api.mailchimp.com/3.0${path}`);
  if (opts.params) {
    for (const [k, v] of Object.entries(opts.params)) {
      if (v !== undefined) url.searchParams.set(k, String(v));
    }
  }
  const hasBody = opts.body != null;
  const res = await fetch(url.toString(), {
    method: opts.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${key}`,
      ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(hasBody ? { body: JSON.stringify(opts.body) } : {}),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw Object.assign(new Error(`Mailchimp ${res.status}: ${text}`), { status: res.status });
  }
  if (res.status === 204) return {} as T;
  return res.json() as Promise<T>;
}

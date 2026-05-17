import { json } from 'itty-router';
import { RouterWrapper } from 'edge.libx.js/build/main.js';
import { mcApi, subscriberHash } from './mailchimp-api.ts';
import { slimMembers, slimMember } from './slim.ts';
import { inlineOrSpool } from './spool.ts';
import { qp, truthyFull, writeGuard, errMessage, errStatus } from './helpers.ts';

type Rec = Record<string, unknown>;

export function registerMemberRoutes(base: RouterWrapper) {
  const { router } = base;

  base.describeMCP('/mailchimp/lists/:list_id/members', 'GET', {
    description: 'List members of an audience. Slim by default.',
    params: {
      list_id: { description: 'List ID', type: 'string', required: true },
      count: { description: 'Items per page (default 10, max 1000)', type: 'string' },
      offset: { description: 'Number to skip', type: 'string' },
      status: { description: 'Filter: subscribed, unsubscribed, cleaned, pending, transactional, archived', type: 'string' },
      full: { description: 'Return full payload', type: 'string' },
    },
    annotations: { readOnlyHint: true },
  });
  router.get('/mailchimp/lists/:list_id/members', async (req) => {
    try {
      const params: Rec = { count: qp(req, 'count') ?? '10', offset: qp(req, 'offset') ?? '0' };
      const status = qp(req, 'status');
      if (status) params.status = status;
      const data = await mcApi<Rec>(`/lists/${req.params.list_id}/members`, { params: params as any });
      const out = truthyFull(req) ? data : slimMembers(data as any);
      return json(inlineOrSpool('get_mailchimp_members', out));
    } catch (e) { return json({ ok: false, error: errMessage(e) }, { status: errStatus(e) }); }
  });

  base.describeMCP('/mailchimp/lists/:list_id/member', 'GET', {
    description: 'Get a single member by email address.',
    params: {
      list_id: { description: 'List ID', type: 'string', required: true },
      email: { description: 'Email address (server computes subscriber hash)', type: 'string', required: true },
    },
    annotations: { readOnlyHint: true },
  });
  router.get('/mailchimp/lists/:list_id/member', async (req) => {
    try {
      const email = qp(req, 'email');
      if (!email) return json({ ok: false, error: 'email is required' }, { status: 400 });
      const hash = subscriberHash(email);
      const data = await mcApi<Rec>(`/lists/${req.params.list_id}/members/${hash}`);
      const out = truthyFull(req) ? data : slimMember(data as any);
      return json(inlineOrSpool('get_mailchimp_member', out));
    } catch (e) { return json({ ok: false, error: errMessage(e) }, { status: errStatus(e) }); }
  });

  base.describeMCP('/mailchimp/lists/:list_id/member', 'PUT', {
    description: 'Upsert (create or update) a member by email. Requires email + status at minimum.',
    params: {
      list_id: { description: 'List ID', type: 'string', required: true },
      body: {
        description: '{ email: string, status: "subscribed"|"unsubscribed"|"cleaned"|"pending"|"transactional", merge_fields?: {FNAME?,LNAME?,...}, tags?: string[] }',
        type: 'object',
      },
    },
    annotations: { destructiveHint: false },
  });
  router.put('/mailchimp/lists/:list_id/member', async (req) => {
    try {
      const guard = writeGuard();
      if (guard) return json(guard, { status: 403 });
      const body = (await req.json()) as Rec;
      const email = body.email as string;
      if (!email) return json({ ok: false, error: 'email is required' }, { status: 400 });
      const hash = subscriberHash(email);
      const payload: Rec = { email_address: email, status_if_new: body.status ?? 'subscribed' };
      if (body.status) payload.status = body.status;
      if (body.merge_fields) payload.merge_fields = body.merge_fields;
      if (body.tags) payload.tags = body.tags;
      const data = await mcApi<Rec>(`/lists/${req.params.list_id}/members/${hash}`, { method: 'PUT', body: payload });
      return json(slimMember(data as any));
    } catch (e) { return json({ ok: false, error: errMessage(e) }, { status: errStatus(e) }); }
  });

  base.describeMCP('/mailchimp/lists/:list_id/member', 'PATCH', {
    description: 'Partial update of a member. Only send fields you want to change.',
    params: {
      list_id: { description: 'List ID', type: 'string', required: true },
      body: {
        description: '{ email: string, status?: string, merge_fields?: object, interests?: object }',
        type: 'object',
      },
    },
    annotations: { destructiveHint: false },
  });
  router.patch('/mailchimp/lists/:list_id/member', async (req) => {
    try {
      const guard = writeGuard();
      if (guard) return json(guard, { status: 403 });
      const body = (await req.json()) as Rec;
      const email = body.email as string;
      if (!email) return json({ ok: false, error: 'email is required' }, { status: 400 });
      const hash = subscriberHash(email);
      const { email: _, ...rest } = body;
      const data = await mcApi<Rec>(`/lists/${req.params.list_id}/members/${hash}`, { method: 'PATCH', body: rest });
      return json(slimMember(data as any));
    } catch (e) { return json({ ok: false, error: errMessage(e) }, { status: errStatus(e) }); }
  });

  base.describeMCP('/mailchimp/lists/:list_id/member', 'DELETE', {
    description: 'Archive (soft-delete) a member by email.',
    params: {
      list_id: { description: 'List ID', type: 'string', required: true },
      body: { description: '{ email: string }', type: 'object' },
    },
    annotations: { destructiveHint: true },
  });
  router.delete('/mailchimp/lists/:list_id/member', async (req) => {
    try {
      const guard = writeGuard();
      if (guard) return json(guard, { status: 403 });
      const body = (await req.json()) as Rec;
      const email = body.email as string;
      if (!email) return json({ ok: false, error: 'email is required' }, { status: 400 });
      const hash = subscriberHash(email);
      await mcApi<Rec>(`/lists/${req.params.list_id}/members/${hash}`, { method: 'DELETE' });
      return json({ ok: true, archived: email });
    } catch (e) { return json({ ok: false, error: errMessage(e) }, { status: errStatus(e) }); }
  });

  // --- Search ---
  base.describeMCP('/mailchimp/search-members', 'GET', {
    description: 'Search members across all lists by email or name.',
    params: {
      query: { description: 'Email or name to search', type: 'string', required: true },
      list_id: { description: 'Optional: limit to specific list', type: 'string' },
    },
    annotations: { readOnlyHint: true },
  });
  router.get('/mailchimp/search-members', async (req) => {
    try {
      const query = qp(req, 'query');
      if (!query) return json({ ok: false, error: 'query is required' }, { status: 400 });
      const params: Rec = { query };
      const list_id = qp(req, 'list_id');
      if (list_id) params.list_id = list_id;
      const data = await mcApi<Rec>('/search-members', { params: params as any });
      return json(inlineOrSpool('search_mailchimp_members', data));
    } catch (e) { return json({ ok: false, error: errMessage(e) }, { status: errStatus(e) }); }
  });

  // --- Tags ---
  base.describeMCP('/mailchimp/lists/:list_id/member-tags', 'GET', {
    description: 'List tags on a specific member.',
    params: {
      list_id: { description: 'List ID', type: 'string', required: true },
      email: { description: 'Member email', type: 'string', required: true },
    },
    annotations: { readOnlyHint: true },
  });
  router.get('/mailchimp/lists/:list_id/member-tags', async (req) => {
    try {
      const email = qp(req, 'email');
      if (!email) return json({ ok: false, error: 'email is required' }, { status: 400 });
      const hash = subscriberHash(email);
      const data = await mcApi<Rec>(`/lists/${req.params.list_id}/members/${hash}/tags`);
      return json(data);
    } catch (e) { return json({ ok: false, error: errMessage(e) }, { status: errStatus(e) }); }
  });

  base.describeMCP('/mailchimp/lists/:list_id/member-tags', 'POST', {
    description: 'Add or remove tags on a member. status "active" adds, "inactive" removes. Non-existent tags are auto-created.',
    params: {
      list_id: { description: 'List ID', type: 'string', required: true },
      body: {
        description: '{ email: string, tags: [{ name: string, status: "active"|"inactive" }] }',
        type: 'object',
      },
    },
    annotations: { destructiveHint: false },
  });
  router.post('/mailchimp/lists/:list_id/member-tags', async (req) => {
    try {
      const guard = writeGuard();
      if (guard) return json(guard, { status: 403 });
      const body = (await req.json()) as Rec;
      const email = body.email as string;
      if (!email) return json({ ok: false, error: 'email is required' }, { status: 400 });
      if (!Array.isArray(body.tags)) return json({ ok: false, error: 'tags array is required' }, { status: 400 });
      const hash = subscriberHash(email);
      await mcApi<Rec>(`/lists/${req.params.list_id}/members/${hash}/tags`, {
        method: 'POST',
        body: { tags: body.tags },
      });
      return json({ ok: true, email, tags: body.tags });
    } catch (e) { return json({ ok: false, error: errMessage(e) }, { status: errStatus(e) }); }
  });

  base.describeMCP('/mailchimp/lists/:list_id/tags', 'GET', {
    description: 'Search tags on a list by name prefix.',
    params: {
      list_id: { description: 'List ID', type: 'string', required: true },
      name: { description: 'Tag name to search (partial match)', type: 'string' },
    },
    annotations: { readOnlyHint: true },
  });
  router.get('/mailchimp/lists/:list_id/tags', async (req) => {
    try {
      const name = qp(req, 'name');
      const data = await mcApi<Rec>(`/lists/${req.params.list_id}/tag-search`, {
        params: name ? { name } : {},
      });
      return json(data);
    } catch (e) { return json({ ok: false, error: errMessage(e) }, { status: errStatus(e) }); }
  });

  // --- Member Activity ---
  base.describeMCP('/mailchimp/lists/:list_id/member-activity', 'GET', {
    description: 'Get recent activity (opens, clicks, etc.) for a member.',
    params: {
      list_id: { description: 'List ID', type: 'string', required: true },
      email: { description: 'Member email', type: 'string', required: true },
    },
    annotations: { readOnlyHint: true },
  });
  router.get('/mailchimp/lists/:list_id/member-activity', async (req) => {
    try {
      const email = qp(req, 'email');
      if (!email) return json({ ok: false, error: 'email is required' }, { status: 400 });
      const hash = subscriberHash(email);
      const data = await mcApi<Rec>(`/lists/${req.params.list_id}/members/${hash}/activity`);
      return json(inlineOrSpool('get_mailchimp_member_activity', data));
    } catch (e) { return json({ ok: false, error: errMessage(e) }, { status: errStatus(e) }); }
  });

  // --- Batch ---
  base.describeMCP('/mailchimp/lists/:list_id/batch', 'POST', {
    description: 'Batch subscribe/update up to 500 members at once.',
    params: {
      list_id: { description: 'List ID', type: 'string', required: true },
      body: {
        description: '{ members: [{ email_address, status, merge_fields? }], update_existing?: boolean }',
        type: 'object',
      },
    },
    annotations: { destructiveHint: false },
  });
  router.post('/mailchimp/lists/:list_id/batch', async (req) => {
    try {
      const guard = writeGuard();
      if (guard) return json(guard, { status: 403 });
      const body = (await req.json()) as Rec;
      if (!Array.isArray(body.members)) return json({ ok: false, error: 'members array is required' }, { status: 400 });
      const data = await mcApi<Rec>(`/lists/${req.params.list_id}`, {
        method: 'POST',
        body: { members: body.members, update_existing: body.update_existing ?? false },
      });
      return json(inlineOrSpool('post_mailchimp_batch', data));
    } catch (e) { return json({ ok: false, error: errMessage(e) }, { status: errStatus(e) }); }
  });
}

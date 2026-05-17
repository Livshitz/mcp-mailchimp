import { resolve } from 'node:path';
import { json } from 'itty-router';
import { RouterWrapper } from 'edge.libx.js/build/main.js';
import { augmentMcpWithSkillResource } from './mcp/with-skill-resource.ts';
import { mcApi } from './mailchimp-api.ts';
import { slimLists } from './slim.ts';
import { inlineOrSpool } from './spool.ts';
import { qp, truthyFull, errMessage, errStatus } from './helpers.ts';
import { registerMemberRoutes } from './routes-members.ts';
import { registerCampaignRoutes } from './routes-campaigns.ts';

type Rec = Record<string, unknown>;

export function createMailchimpMcp() {
  const base = RouterWrapper.getNew('', {
    origin: '*',
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
  });
  const { router } = base;

  // --- Ping ---
  base.describeMCP('/mailchimp/ping', 'GET', {
    description: 'Health check — verifies API key and connectivity.',
    params: {},
    annotations: { readOnlyHint: true },
  });
  router.get('/mailchimp/ping', async () => {
    try {
      const data = await mcApi<Rec>('/ping');
      return json(data);
    } catch (e) { return json({ ok: false, error: errMessage(e) }, { status: errStatus(e) }); }
  });

  // --- Lists/Audiences ---
  base.describeMCP('/mailchimp/lists', 'GET', {
    description: 'List all audiences/lists. Returns slim summaries by default; full=true for complete Mailchimp payload.',
    params: {
      count: { description: 'Items per page (default 10, max 1000)', type: 'string' },
      offset: { description: 'Number to skip', type: 'string' },
      full: { description: 'Return full payload', type: 'string' },
    },
    annotations: { readOnlyHint: true },
  });
  router.get('/mailchimp/lists', async (req) => {
    try {
      const count = qp(req, 'count') ?? '10';
      const offset = qp(req, 'offset') ?? '0';
      const data = await mcApi<Rec>('/lists', { params: { count, offset } });
      const out = truthyFull(req) ? data : slimLists(data as any);
      return json(inlineOrSpool('get_mailchimp_lists', out));
    } catch (e) { return json({ ok: false, error: errMessage(e) }, { status: errStatus(e) }); }
  });

  base.describeMCP('/mailchimp/lists/:list_id', 'GET', {
    description: 'Get a single audience/list by ID with full stats.',
    params: { list_id: { description: 'List/audience ID', type: 'string', required: true } },
    annotations: { readOnlyHint: true },
  });
  router.get('/mailchimp/lists/:list_id', async (req) => {
    try {
      const data = await mcApi<Rec>(`/lists/${req.params.list_id}`);
      return json(inlineOrSpool('get_mailchimp_list', data));
    } catch (e) { return json({ ok: false, error: errMessage(e) }, { status: errStatus(e) }); }
  });

  // --- Route modules ---
  registerMemberRoutes(base);
  registerCampaignRoutes(base);

  base.catchNotFound();

  const mcp = base.asMCP({
    name: 'mcp-mailchimp',
    version: '0.1.0',
    instructions:
      'Mailchimp Marketing API. Start with get_mailchimp_lists to find audience IDs. Members: search by email via get_mailchimp_search_members or get_mailchimp_lists_by_list_id_member?email=. Upsert: put_mailchimp_lists_by_list_id_member. Tags: post_mailchimp_lists_by_list_id_member_tags (active=add, inactive=remove). Campaigns: create → set content → test → send. Read-only by default (MCP_READONLY). Large results spooled to disk. Docs: skill://mcp-mailchimp/workflow.',
  });

  augmentMcpWithSkillResource(mcp, {
    serverName: 'mcp-mailchimp',
    repoRootAbs: resolve(import.meta.dirname, '..'),
    skillRelativePath: '.claude/skills/mcp-mailchimp/SKILL.md',
  });

  async function httpFetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/health') return json({ ok: true, service: 'mcp-mailchimp' });
    if (url.pathname === '/mcp' || url.pathname.startsWith('/mcp/')) return mcp.httpHandler(req);
    return base.fetchHandler(req);
  }

  return { mcp, httpFetch, base };
}

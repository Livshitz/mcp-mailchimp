import { json } from 'itty-router';
import { RouterWrapper } from 'edge.libx.js/build/main.js';
import { mcApi } from './mailchimp-api.ts';
import { slimCampaigns, slimSegments, slimTemplates } from './slim.ts';
import { inlineOrSpool } from './spool.ts';
import { qp, truthyFull, writeGuard, errMessage, errStatus } from './helpers.ts';
import { slimMembers } from './slim.ts';

type Rec = Record<string, unknown>;

export function registerCampaignRoutes(base: RouterWrapper) {
  const { router } = base;

  // --- Segments ---
  base.describeMCP('/mailchimp/lists/:list_id/segments', 'GET', {
    description: 'List segments/saved audiences for a list.',
    params: {
      list_id: { description: 'List ID', type: 'string', required: true },
      count: { description: 'Items per page', type: 'string' },
      offset: { description: 'Number to skip', type: 'string' },
    },
    annotations: { readOnlyHint: true },
  });
  router.get('/mailchimp/lists/:list_id/segments', async (req) => {
    try {
      const data = await mcApi<Rec>(`/lists/${req.params.list_id}/segments`, {
        params: { count: qp(req, 'count') ?? '10', offset: qp(req, 'offset') ?? '0' },
      });
      const out = truthyFull(req) ? data : slimSegments(data as any);
      return json(inlineOrSpool('get_mailchimp_segments', out));
    } catch (e) { return json({ ok: false, error: errMessage(e) }, { status: errStatus(e) }); }
  });

  base.describeMCP('/mailchimp/lists/:list_id/segments/:segment_id/members', 'GET', {
    description: 'List members in a segment.',
    params: {
      list_id: { description: 'List ID', type: 'string', required: true },
      segment_id: { description: 'Segment ID', type: 'string', required: true },
      count: { description: 'Items per page', type: 'string' },
      offset: { description: 'Number to skip', type: 'string' },
    },
    annotations: { readOnlyHint: true },
  });
  router.get('/mailchimp/lists/:list_id/segments/:segment_id/members', async (req) => {
    try {
      const data = await mcApi<Rec>(`/lists/${req.params.list_id}/segments/${req.params.segment_id}/members`, {
        params: { count: qp(req, 'count') ?? '10', offset: qp(req, 'offset') ?? '0' },
      });
      const out = truthyFull(req) ? data : slimMembers(data as any);
      return json(inlineOrSpool('get_mailchimp_segment_members', out));
    } catch (e) { return json({ ok: false, error: errMessage(e) }, { status: errStatus(e) }); }
  });

  // --- Campaigns ---
  base.describeMCP('/mailchimp/campaigns', 'GET', {
    description: 'List campaigns. Slim by default.',
    params: {
      count: { description: 'Items per page', type: 'string' },
      offset: { description: 'Number to skip', type: 'string' },
      status: { description: 'Filter: save, paused, schedule, sending, sent', type: 'string' },
      type: { description: 'Filter: regular, plaintext, rss, variate', type: 'string' },
      full: { description: 'Return full payload', type: 'string' },
    },
    annotations: { readOnlyHint: true },
  });
  router.get('/mailchimp/campaigns', async (req) => {
    try {
      const params: Rec = { count: qp(req, 'count') ?? '10', offset: qp(req, 'offset') ?? '0' };
      const status = qp(req, 'status');
      const type = qp(req, 'type');
      if (status) params.status = status;
      if (type) params.type = type;
      const data = await mcApi<Rec>('/campaigns', { params: params as any });
      const out = truthyFull(req) ? data : slimCampaigns(data as any);
      return json(inlineOrSpool('get_mailchimp_campaigns', out));
    } catch (e) { return json({ ok: false, error: errMessage(e) }, { status: errStatus(e) }); }
  });

  base.describeMCP('/mailchimp/campaigns/:campaign_id', 'GET', {
    description: 'Get a single campaign by ID.',
    params: { campaign_id: { description: 'Campaign ID', type: 'string', required: true } },
    annotations: { readOnlyHint: true },
  });
  router.get('/mailchimp/campaigns/:campaign_id', async (req) => {
    try {
      const data = await mcApi<Rec>(`/campaigns/${req.params.campaign_id}`);
      return json(inlineOrSpool('get_mailchimp_campaign', data));
    } catch (e) { return json({ ok: false, error: errMessage(e) }, { status: errStatus(e) }); }
  });

  base.describeMCP('/mailchimp/campaigns', 'POST', {
    description: 'Create a new campaign.',
    params: {
      body: {
        description: '{ type: "regular"|"plaintext", list_id: string, subject_line: string, from_name: string, reply_to: string, segment_id?: number }',
        type: 'object',
      },
    },
    annotations: { destructiveHint: false },
  });
  router.post('/mailchimp/campaigns', async (req) => {
    try {
      const guard = writeGuard();
      if (guard) return json(guard, { status: 403 });
      const body = (await req.json()) as Rec;
      const payload: Rec = {
        type: body.type ?? 'regular',
        recipients: {
          list_id: body.list_id,
          ...(body.segment_id ? { segment_opts: { saved_segment_id: body.segment_id } } : {}),
        },
        settings: {
          subject_line: body.subject_line,
          from_name: body.from_name,
          reply_to: body.reply_to,
        },
      };
      const data = await mcApi<Rec>('/campaigns', { method: 'POST', body: payload });
      return json(data);
    } catch (e) { return json({ ok: false, error: errMessage(e) }, { status: errStatus(e) }); }
  });

  base.describeMCP('/mailchimp/campaigns/:campaign_id/content', 'PUT', {
    description: 'Set campaign email content (HTML and/or plain text).',
    params: {
      campaign_id: { description: 'Campaign ID', type: 'string', required: true },
      body: { description: '{ html: string, plain_text?: string }', type: 'object' },
    },
    annotations: { destructiveHint: false },
  });
  router.put('/mailchimp/campaigns/:campaign_id/content', async (req) => {
    try {
      const guard = writeGuard();
      if (guard) return json(guard, { status: 403 });
      const body = (await req.json()) as Rec;
      await mcApi<Rec>(`/campaigns/${req.params.campaign_id}/content`, { method: 'PUT', body });
      return json({ ok: true, campaign_id: req.params.campaign_id });
    } catch (e) { return json({ ok: false, error: errMessage(e) }, { status: errStatus(e) }); }
  });

  base.describeMCP('/mailchimp/campaigns/:campaign_id/send', 'POST', {
    description: 'Send a campaign immediately. Cannot be undone.',
    params: { campaign_id: { description: 'Campaign ID', type: 'string', required: true } },
    annotations: { destructiveHint: true },
  });
  router.post('/mailchimp/campaigns/:campaign_id/send', async (req) => {
    try {
      const guard = writeGuard();
      if (guard) return json(guard, { status: 403 });
      await mcApi<Rec>(`/campaigns/${req.params.campaign_id}/actions/send`, { method: 'POST' });
      return json({ ok: true, sent: req.params.campaign_id });
    } catch (e) { return json({ ok: false, error: errMessage(e) }, { status: errStatus(e) }); }
  });

  base.describeMCP('/mailchimp/campaigns/:campaign_id/test', 'POST', {
    description: 'Send a test email for a campaign.',
    params: {
      campaign_id: { description: 'Campaign ID', type: 'string', required: true },
      body: { description: '{ test_emails: string[], send_type?: "html"|"plaintext" }', type: 'object' },
    },
    annotations: { destructiveHint: false },
  });
  router.post('/mailchimp/campaigns/:campaign_id/test', async (req) => {
    try {
      const guard = writeGuard();
      if (guard) return json(guard, { status: 403 });
      const body = (await req.json()) as Rec;
      await mcApi<Rec>(`/campaigns/${req.params.campaign_id}/actions/test`, {
        method: 'POST',
        body: { test_emails: body.test_emails, send_type: body.send_type ?? 'html' },
      });
      return json({ ok: true, tested: req.params.campaign_id });
    } catch (e) { return json({ ok: false, error: errMessage(e) }, { status: errStatus(e) }); }
  });

  // --- Templates ---
  base.describeMCP('/mailchimp/templates', 'GET', {
    description: 'List email templates.',
    params: {
      count: { description: 'Items per page', type: 'string' },
      offset: { description: 'Number to skip', type: 'string' },
      type: { description: 'Filter: user, base, gallery', type: 'string' },
      full: { description: 'Return full payload', type: 'string' },
    },
    annotations: { readOnlyHint: true },
  });
  router.get('/mailchimp/templates', async (req) => {
    try {
      const params: Rec = { count: qp(req, 'count') ?? '10', offset: qp(req, 'offset') ?? '0' };
      const type = qp(req, 'type');
      if (type) params.type = type;
      const data = await mcApi<Rec>('/templates', { params: params as any });
      const out = truthyFull(req) ? data : slimTemplates(data as any);
      return json(inlineOrSpool('get_mailchimp_templates', out));
    } catch (e) { return json({ ok: false, error: errMessage(e) }, { status: errStatus(e) }); }
  });
}

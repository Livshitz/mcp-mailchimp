type Rec = Record<string, unknown>;

export function slimLists(data: { lists?: Rec[]; total_items?: number }) {
  return {
    total_items: data.total_items,
    lists: (data.lists ?? []).map((l) => ({
      id: l.id,
      name: l.name,
      member_count: (l.stats as Rec)?.member_count,
      unsubscribe_count: (l.stats as Rec)?.unsubscribe_count,
      campaign_count: (l.stats as Rec)?.campaign_count,
    })),
  };
}

export function slimMembers(data: { members?: Rec[]; total_items?: number }) {
  return {
    total_items: data.total_items,
    members: (data.members ?? []).map(slimMember),
  };
}

export function slimMember(m: Rec) {
  return {
    id: m.id,
    email_address: m.email_address,
    status: m.status,
    merge_fields: m.merge_fields,
    tags: (m.tags as Rec[] | undefined)?.map((t) => t.name),
    last_changed: m.last_changed,
    list_id: m.list_id,
  };
}

export function slimCampaigns(data: { campaigns?: Rec[]; total_items?: number }) {
  return {
    total_items: data.total_items,
    campaigns: (data.campaigns ?? []).map((c) => {
      const settings = (c.settings ?? {}) as Rec;
      const recipients = (c.recipients ?? {}) as Rec;
      return {
        id: c.id,
        type: c.type,
        status: c.status,
        subject_line: settings.subject_line,
        from_name: settings.from_name,
        list_id: recipients.list_id,
        send_time: c.send_time,
        create_time: c.create_time,
        emails_sent: c.emails_sent,
      };
    }),
  };
}

export function slimSegments(data: { segments?: Rec[]; total_items?: number }) {
  return {
    total_items: data.total_items,
    segments: (data.segments ?? []).map((s) => ({
      id: s.id,
      name: s.name,
      member_count: s.member_count,
      type: s.type,
      created_at: s.created_at,
      updated_at: s.updated_at,
    })),
  };
}

export function slimTemplates(data: { templates?: Rec[]; total_items?: number }) {
  return {
    total_items: data.total_items,
    templates: (data.templates ?? []).map((t) => ({
      id: t.id,
      name: t.name,
      type: t.type,
      active: t.active,
      date_created: t.date_created,
    })),
  };
}

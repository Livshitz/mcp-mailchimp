# mcp-mailchimp Workflow

## Auth
Set `MAILCHIMP_API_KEY` env var. Key format: `abc123-us6` — the suffix after `-` is your datacenter.

## Response Caching
Large responses spooled to `.mcp-mailchimp/cache/`. Tool returns `{ spooled, file, sizeBytes, summary }`. Use `Read` on `file` for full data.

## Read-Only Mode
Set `MCP_READONLY=true` to block all write operations (upsert, delete, tag, campaign create/send).

## Tool Reference

### Audiences
| Tool | When to use |
|------|-------------|
| `get_mailchimp_ping` | Verify API key works |
| `get_mailchimp_lists` | List all audiences — start here to get list IDs |
| `get_mailchimp_lists_by_list_id` | Full stats for one audience |

### Members
| Tool | When to use |
|------|-------------|
| `get_mailchimp_lists_by_list_id_members` | Browse members (paginated, filterable by status) |
| `get_mailchimp_lists_by_list_id_member?email=` | Look up one member by email |
| `put_mailchimp_lists_by_list_id_member` | Upsert — create or update a member |
| `patch_mailchimp_lists_by_list_id_member` | Partial update (change status, merge fields) |
| `delete_mailchimp_lists_by_list_id_member` | Archive a member (soft delete) |
| `get_mailchimp_search_members?query=` | Search by email or name across all lists |
| `post_mailchimp_lists_by_list_id_batch` | Batch subscribe/update up to 500 members |

### Tags
| Tool | When to use |
|------|-------------|
| `get_mailchimp_lists_by_list_id_member_tags?email=` | List tags on a member |
| `post_mailchimp_lists_by_list_id_member_tags` | Add/remove tags: `{ tags: [{name, status: "active"\|"inactive"}] }` |
| `get_mailchimp_lists_by_list_id_tags?name=` | Search tags on a list |

### Segments
| Tool | When to use |
|------|-------------|
| `get_mailchimp_lists_by_list_id_segments` | List segments for an audience |
| `get_mailchimp_lists_by_list_id_segments_by_segment_id_members` | Members in a segment |

### Campaigns
| Tool | When to use |
|------|-------------|
| `get_mailchimp_campaigns` | List campaigns (filterable by status/type) |
| `get_mailchimp_campaigns_by_campaign_id` | Full campaign details |
| `post_mailchimp_campaigns` | Create a campaign |
| `put_mailchimp_campaigns_by_campaign_id_content` | Set HTML/text content |
| `post_mailchimp_campaigns_by_campaign_id_test` | Send test email |
| `post_mailchimp_campaigns_by_campaign_id_send` | Send campaign (irreversible!) |

### Other
| Tool | When to use |
|------|-------------|
| `get_mailchimp_templates` | Browse email templates |
| `get_mailchimp_lists_by_list_id_member_activity?email=` | Recent opens/clicks for a member |

## Common Flows

1. **Find a subscriber**: `get_mailchimp_search_members?query=jane@example.com` or `get_mailchimp_lists_by_list_id_member?email=jane@example.com`
2. **Tag management**: Get tags → add/remove with `post_mailchimp_lists_by_list_id_member_tags`
3. **Campaign workflow**: Create → set content → send test → send live
4. **Bulk import**: Use `post_mailchimp_lists_by_list_id_batch` with up to 500 members, `update_existing: true` to upsert

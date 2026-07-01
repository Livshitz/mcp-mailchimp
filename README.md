# mcp-mailchimp

MCP server for the Mailchimp Marketing API v3 — audiences, members, tags, segments, campaigns, and templates.

## Usage

```bash
bun run src/mcp/cli.ts --stdio     # stdio mode (for MCP integration)
bun run src/mcp/cli.ts --port 3855 # HTTP mode
```

## Add to your MCP host

Wire the server into an MCP host (Claude Code, Cursor, …) by adding it to your `.mcp.json` (or run `claude mcp add`), launching it from your local clone:

```json
{ "mcpServers": { "mailchimp": { "command": "bun", "args": ["run", "/abs/path/to/mcp-mailchimp/src/mcp/cli.ts", "--stdio"], "env": { "MAILCHIMP_API_KEY": "abc123-us6" } } } }
```

> npm package coming soon — run from source for now.

## Env Vars

| Variable | Required | Description |
|----------|----------|-------------|
| `MAILCHIMP_API_KEY` | Yes | API key (format: `abc123-us6` — suffix is the datacenter) |
| `MCP_READONLY` | No | Set `true` to block all write operations |
| `MCP_CACHE_DIR` | No | Cache directory (default: `.mcp-mailchimp/cache`) |
| `MCP_MAILCHIMP_SPOOL_THRESHOLD` | No | Chars before spooling to disk (default: 12000) |

## Tools

**Audiences (read-only):**
- `GET /mailchimp/ping` — health check
- `GET /mailchimp/lists` — list all audiences
- `GET /mailchimp/lists/:list_id` — single audience with stats

**Members:**
- `GET /mailchimp/lists/:list_id/members` — list members (filterable by status)
- `GET /mailchimp/lists/:list_id/member?email=` — get single member by email
- `PUT /mailchimp/lists/:list_id/member` — upsert member (create or update)
- `PATCH /mailchimp/lists/:list_id/member` — partial update
- `DELETE /mailchimp/lists/:list_id/member` — archive (soft delete)
- `GET /mailchimp/search-members?query=` — search by email or name across all lists
- `POST /mailchimp/lists/:list_id/batch` — batch subscribe/update up to 500 members

**Tags:**
- `GET /mailchimp/lists/:list_id/member-tags?email=` — list tags on a member
- `POST /mailchimp/lists/:list_id/member-tags` — add/remove tags (`"active"` = add, `"inactive"` = remove)
- `GET /mailchimp/lists/:list_id/tags?name=` — search tags on a list

**Segments:**
- `GET /mailchimp/lists/:list_id/segments` — list segments
- `GET /mailchimp/lists/:list_id/segments/:segment_id/members` — members in a segment

**Campaigns:**
- `GET /mailchimp/campaigns` — list campaigns (filterable by status/type)
- `GET /mailchimp/campaigns/:campaign_id` — single campaign details
- `POST /mailchimp/campaigns` — create campaign
- `PUT /mailchimp/campaigns/:campaign_id/content` — set HTML/text content
- `POST /mailchimp/campaigns/:campaign_id/test` — send test email
- `POST /mailchimp/campaigns/:campaign_id/send` — send live (irreversible)

**Templates:**
- `GET /mailchimp/templates` — list email templates

**Activity:**
- `GET /mailchimp/lists/:list_id/member-activity?email=` — recent opens/clicks for a member

## Common Flows

**Find a subscriber:**
1. `GET /mailchimp/search-members?query=jane@example.com`

**Tag management:**
1. `GET /mailchimp/lists/:id/member-tags?email=jane@example.com`
2. `POST /mailchimp/lists/:id/member-tags` with `{ email, tags: [{ name: "VIP", status: "active" }] }`

**Campaign workflow:**
1. `POST /mailchimp/campaigns` — create
2. `PUT /mailchimp/campaigns/:id/content` — set HTML
3. `POST /mailchimp/campaigns/:id/test` — send test
4. `POST /mailchimp/campaigns/:id/send` — send live

**Bulk import:**
1. `POST /mailchimp/lists/:id/batch` with `{ members: [...], update_existing: true }`

## Notes

- Member lookups accept email — the server computes the MD5 subscriber hash internally
- Default responses use slim payloads; pass `full=true` for complete Mailchimp JSON
- Large results spool to `.mcp-mailchimp/cache/` with file path in response
- Write operations (upsert, delete, tags, campaigns) are gated by `MCP_READONLY`
- Pagination: `count` (default 10, max 1000) + `offset`

## Architecture

Built on `edge.libx.js` RouterWrapper + `describeMCP`. Dual-mode: stdio or HTTP. Routes split into `routes-members.ts` (members, search, tags, activity, batch) and `routes-campaigns.ts` (segments, campaigns, templates).

# MCP Agent Configuration Example

Drop-in [`mcp.json`](./mcp.json) configuration for connecting Claude Desktop, Cursor, Windsurf, or custom MCP hosts to the **crosdat** Clinical Knowledge MCP server (`@crosdat/mcp`) over stdio.

## Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `CROSDAT_API_KEY` | Yes | — | Server-side `ck_live_*` or `ck_test_*` licensee key from [portal.crosdat.com](https://portal.crosdat.com) |
| `CROSDAT_API_BASE_URL` | No | `https://api.crosdat.com/api/v1` | crosdat Clinical API gateway base URL |

## Remote Streamable-HTTP (`2025-06-18`) Alternative

Hosted MCP clients that support Streamable-HTTP can connect directly without spawning a local stdio process:

```json
{
  "url": "https://api.crosdat.com/api/v1/mcp",
  "transport": "streamable-http",
  "protocolVersion": "2025-06-18",
  "headers": {
    "Authorization": "Bearer ck_test_replace_with_your_server_key"
  }
}
```

The server exposes 21 deterministic clinical/discovery/safety tools, 4 read-only `crosdat://catalog/*` resources, and 5 safety-guarded clinical workflow prompts. See [`../../packages/mcp/README.md`](../../packages/mcp/README.md) for the full contract.

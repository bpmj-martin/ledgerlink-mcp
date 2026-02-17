# Next Steps — LedgerLink MCP

## Immediate (Next Session)
1. **Create QuickBooks developer account** — https://developer.intuit.com, create app, note Client ID + Secret, set redirect URI to `http://localhost:3847/callback`
2. **Test OAuth flow** — `QB_CLIENT_ID=xxx QB_CLIENT_SECRET=xxx npm run auth` — verify tokens saved
3. **Test with MCP Inspector** — `npx @modelcontextprotocol/inspector npx tsx src/index.ts` — call every tool against sandbox
4. **Test with Claude Desktop** — add to `claude_desktop_config.json`, try natural language queries

## Before Launch
- Error handling hardening (Step 9) — graceful auth errors, rate limit messages
- Write README with quick start, demo GIF, tool list
- `npm publish` (Step 10)
- Smithery.yaml config + marketplace listing (Step 11)
- GitHub repo with `mcp-server` topic

## Polish
- Refine report formatter for complex multi-section QB reports
- Add update/delete operations for bills, expenses
- Consider the AccountingClient interface (from Part 5) if Xero port is next

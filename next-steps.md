# Next Steps — LedgerLink MCP

## Immediate (Next Session)
1. **Create QuickBooks developer account** — https://developer.intuit.com, create app, note Client ID + Secret, set redirect URI to `http://localhost:3847/callback`
2. **Build Step 3: Basic MCP server skeleton** — `src/index.ts` with a hello world tool, test with MCP Inspector
3. **Build Step 4: OAuth integration** — `src/auth/token-store.ts` + `src/auth/oauth.ts` + `bin/cli.ts`

## After That
4. Build Step 5: First real tool (list_invoices) — QB client + invoice operations + MCP tool
5. Build Step 6: Expand all remaining tools (customers, bills, payments, reports, etc.)
6. Test end-to-end with MCP Inspector and Claude Desktop

## Before Launch
- Error handling hardening (Step 9)
- Package for npm distribution (Step 10)
- List on Smithery.ai + marketplaces (Step 11)
- Write README with quick start guide

# LedgerLink MCP — Build Log

> Architectural decisions, interesting problems, and the "why" behind every choice.
> Use this to explain the project in interviews, create build content, and remember what you learned.

---

## Why This Project Exists

AI assistants can read files, search the web, run code — but they can't touch your business data. LedgerLink MCP bridges that gap for QuickBooks Online, the accounting platform used by 7M+ businesses.

**The insight:** MCP (Model Context Protocol) is Anthropic's open standard for connecting AI to external tools. The ecosystem is early and hungry for real integrations. Most MCP servers connect to developer tools (GitHub, databases). Very few connect to business tools where non-technical users actually are.

**The bet:** Build the best QuickBooks MCP server, open-source it, and become the default. First-mover advantage in a protocol that's becoming industry standard.

---

## Architecture Decisions

### 1. TypeScript over Python
- **Chose:** TypeScript 5.x + Node.js
- **Why:** The MCP SDK is TypeScript-first. Most MCP servers in the ecosystem are TypeScript. npm distribution means `npx ledgerlink-mcp` just works — no Python environment needed for end users.
- **Trade-off:** Marv's more comfortable with Python, but meeting the ecosystem where it is matters more than personal preference.

### 2. stdio Transport (not HTTP)
- **Chose:** stdio as primary transport
- **Why:** Claude Desktop, Cursor, and most MCP clients communicate over stdio — they spawn your server as a child process and talk over stdin/stdout. HTTP transport exists but is for hosted/remote deployments (Phase 2).
- **Key detail:** This means `console.log` is off-limits for debugging — stdout IS the protocol. All logging goes to `console.error` (stderr).

### 3. Hand-rolled OAuth over intuit-oauth SDK
- **Chose:** Direct HTTP calls for OAuth using native `fetch`
- **Why:** The `intuit-oauth` package is heavy, poorly maintained, and adds complexity we don't need. OAuth 2.0 Authorization Code flow is straightforward — four HTTP calls total (authorize URL, token exchange, refresh, revoke). Fewer dependencies = fewer things that break.
- **Trade-off:** We write ~100 lines of auth code instead of importing a package. Worth it for control and understanding.

### 4. Zod for Input Validation
- **Chose:** Zod schemas for every MCP tool
- **Why:** MCP SDK natively supports Zod — you define the schema once and get TypeScript types + JSON Schema (for the AI) + runtime validation all from the same definition. The AI sees the schema and knows exactly what parameters are available.
- **Interesting:** This is how the AI "learns" your tools — the Zod schema becomes the tool's documentation.

### 5. Token Storage in ~/.ledgerlink/
- **Chose:** File-based token storage in user's home directory
- **Why:** MCP servers run locally. No database needed. Tokens in `~/.ledgerlink/tokens.json` with chmod 600 (owner-only read/write). Same pattern as `~/.aws/credentials` or `~/.docker/config.json`.
- **Security note:** Client ID/Secret come from environment variables, not stored in the token file. This keeps secrets out of the filesystem where possible.

### 6. One File Per Entity (not one mega-file)
- **Chose:** Separate files for each QuickBooks entity (invoices.ts, customers.ts, etc.)
- **Why:** Each entity has its own API patterns, field mappings, and quirks. Separation means you can work on invoices without touching customers. Also makes the codebase navigable for contributors.
- **Pattern:** For each entity: `src/quickbooks/{entity}.ts` (API calls) → `src/tools/{entity}-tools.ts` (MCP registration) → imported in `src/index.ts`.

### 7. Error Handling: Return, Don't Throw
- **Chose:** MCP tools return error content instead of throwing exceptions
- **Why:** MCP protocol expects tools to return `{ content: [...], isError: true }` — the AI sees the error message and can reason about it ("the token expired, tell the user to re-auth"). Thrown exceptions crash the server or produce opaque errors the AI can't help with.

### 8. Query Builder with Sanitization
- **Chose:** Custom query builder instead of raw string concatenation
- **Why:** QuickBooks uses a SQL-like query language (`SELECT * FROM Invoice WHERE...`). User input flows into these queries (customer names, date filters). Without sanitization, a customer named `O'Brien` breaks the query — or worse, enables injection. The query builder escapes values automatically.

---

## Interesting Technical Details

### How MCP Actually Works
The AI doesn't call your API directly. The flow is:
1. AI assistant discovers your server's tools (via `listTools`)
2. User says "show me unpaid invoices"
3. AI decides which tool to call and with what parameters
4. MCP client sends a JSON-RPC request over stdio to your server
5. Your server calls QuickBooks API, formats the response
6. Response goes back through stdio → AI → user sees natural language summary

**The AI never sees raw API responses.** Your formatting layer determines what the AI works with.

### QuickBooks API Quirks
- **No status field on invoices.** You determine paid/unpaid by checking `Balance > 0`. Overdue = unpaid + past due date. This is weird but it's how QB works.
- **Updates require SyncToken.** Every QB entity has a version number. To update, you must send the current SyncToken. If someone else edited the record, your update fails. This prevents race conditions but means every update needs a read first.
- **SQL-like but not SQL.** The query language looks like SQL but doesn't support JOINs, subqueries, or OR conditions. It's its own thing.
- **Rate limit: 500 req/min per company.** Generous compared to Xero (60/min) but still needs a sliding window tracker for batch operations.

### The OAuth Dance for Local Tools
OAuth was designed for web apps with servers. MCP servers run locally. The workaround:
1. Start a temporary HTTP server on localhost:3847
2. Open the user's browser to Intuit's auth page
3. User logs in and authorizes
4. Intuit redirects to localhost:3847/callback with an auth code
5. Exchange code for tokens, save them, kill the temporary server

This is the same pattern used by `gh auth login`, `gcloud auth login`, etc. Standard for CLI tools.

### Why Reports Are Special
Most QB API calls return JSON entities (an invoice, a customer). Reports return a nested matrix structure — rows within rows, columns with headers, summary rows. Parsing this into something an AI can reason about requires a dedicated formatter. A P&L report is ~200 lines of nested JSON that needs to become "Revenue: $50,000 | Expenses: $30,000 | Net: $20,000".

---

## Build Timeline

| Step | What | Status |
|------|------|--------|
| 1 | Environment + QB dev account | Done |
| 2 | Project scaffolding | Done |
| 3 | Basic MCP server skeleton | |
| 4 | OAuth integration | |
| 5 | First real tool (invoices) | |
| 6 | All remaining tools | |
| 7 | MCP Inspector testing | |
| 8 | Claude Desktop testing | |
| 9 | Error handling hardening | |
| 10 | npm packaging + distribution | |
| 11 | Marketplace listings | |

---

## Content Angles (for blog/Twitter after shipping)

1. **"I built an MCP server that lets Claude manage my QuickBooks"** — demo-first, show the conversation
2. **"What I learned building a production MCP server"** — technical deep-dive on the protocol, OAuth for local tools, QB API quirks
3. **"The MCP ecosystem is wide open — here's what to build"** — thought leadership, position as someone who sees the opportunity
4. **"From zero to npm: shipping an open-source AI tool"** — the build journey, good for developer audience
5. **"Why accounting is the killer app for AI assistants"** — business angle, good for non-technical audience

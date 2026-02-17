# Project: LedgerLink MCP

## Overview
MCP server for QuickBooks Online — lets AI assistants manage invoices, customers, expenses, and reports via natural language. 32 tools across 10 entities, 5 read-only resources.

## Current State
- **Status:** In Progress
- **Last session:** 2026-02-17
- **Working on:** Core build complete (Steps 3-6). Next: QB dev account setup, then test with MCP Inspector + Claude Desktop.

## Recent Changes
- 2026-02-17: Project scaffolded — package.json, tsconfig, tsup, directory structure, git init, deps installed
- 2026-02-17: Built full MCP server — OAuth flow, QB client with rate limiting, 32 tools, 5 resources, CLI auth command. TypeScript compiles clean, tsup build succeeds.

## Architecture
- Entry point: `src/index.ts` (MCP server) + `bin/cli.ts` (CLI for auth)
- Key modules:
  - `src/auth/` — OAuth 2.0 flow + token storage (~/.ledgerlink/)
  - `src/quickbooks/` — QB API client + entity operations (10 files)
  - `src/tools/` — MCP tool registrations (10 files, 32 tools total)
  - `src/resources/` — 5 MCP resources (company, accounts, customers, vendors, items)
  - `src/utils/` — Rate limiter (450 req/min), query builder with sanitization, report formatter
- External deps: `@modelcontextprotocol/sdk`, `zod`, `open`
- Transport: stdio (Claude Desktop) + Streamable HTTP (future hosted)

## Tech Stack
- TypeScript 5.x / Node.js 24
- MCP SDK (`@modelcontextprotocol/sdk`) — imports from `sdk/server/mcp.js` and `sdk/server/stdio.js`
- Zod for schema validation
- QuickBooks Online REST API v3

## Build Steps (from SPEC.md)
- [x] Step 1: Environment setup
- [x] Step 2: Project scaffolding
- [x] Step 3: Basic MCP server skeleton
- [x] Step 4: OAuth 2.0 integration
- [x] Step 5: First real tool (invoices)
- [x] Step 6: All remaining tools (32 total)
- [ ] Step 7: Test with MCP Inspector (needs QB dev account)
- [ ] Step 8: Test with Claude Desktop
- [ ] Step 9: Error handling hardening
- [ ] Step 10: Packaging for distribution (npm publish)
- [ ] Step 11: MCP marketplace listings (Smithery, etc.)

## Known Issues
- Need QuickBooks developer account credentials to test (Steps 7+)
- Report formatter handles basic Section/Data rows — may need refinement for complex reports

## Setup
```bash
cd ~/Projects/cli-tools/ledgerlink-mcp
npm install
cp .env.example .env  # Fill in QB credentials
npm run auth           # One-time OAuth flow
npm run dev            # Start MCP server
```

## Environment
- TypeScript 5.x via tsup/tsx
- Node.js 24 (>=20 required)

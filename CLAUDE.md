# Project: LedgerLink MCP

## Overview
MCP server for QuickBooks Online — lets AI assistants manage invoices, customers, expenses, and reports via natural language.

## Current State
- **Status:** Starting
- **Last session:** 2026-02-17
- **Working on:** Project scaffolding — ready to begin Step 3 (basic MCP server skeleton)

## Recent Changes
- 2026-02-17: Project scaffolded — package.json, tsconfig, tsup, directory structure, git init, deps installed

## Architecture
- Entry point: `src/index.ts` (MCP server) + `bin/cli.ts` (CLI for auth)
- Key modules:
  - `src/auth/` — OAuth 2.0 flow + token storage
  - `src/quickbooks/` — QB API client + entity operations (invoices, customers, bills, etc.)
  - `src/tools/` — MCP tool registrations (one file per entity)
  - `src/resources/` — MCP resource definitions
  - `src/utils/` — Rate limiter, query builder, formatters
- External deps: `@modelcontextprotocol/sdk`, `zod`, `open`
- Transport: stdio (Claude Desktop) + Streamable HTTP (future hosted)

## Tech Stack
- TypeScript 5.x / Node.js 24
- MCP SDK for server protocol
- Zod for schema validation
- QuickBooks Online REST API v3

## Build Steps (from SPEC.md)
- [x] Step 1: Environment setup (Node.js, QB dev account needed)
- [x] Step 2: Project scaffolding
- [ ] Step 3: Basic MCP server skeleton (hello world tool)
- [ ] Step 4: QuickBooks OAuth 2.0 integration
- [ ] Step 5: First real tool — list invoices
- [ ] Step 6: Expand — all remaining tools
- [ ] Step 7: Test with MCP Inspector
- [ ] Step 8: Test with Claude Desktop
- [ ] Step 9: Error handling and edge cases
- [ ] Step 10: Packaging for distribution
- [ ] Step 11: MCP marketplace listings

## Known Issues
- Need QuickBooks developer account credentials before Step 4
- MCP SDK package name may be `@modelcontextprotocol/sdk` or split into `/server` — verify at build time

## Setup
```bash
cd ~/Projects/cli-tools/ledgerlink-mcp
npm install
cp .env.example .env  # Fill in QB credentials
npm run dev            # Start MCP server
npm run auth           # One-time OAuth flow
```

## Environment
- TypeScript 5.x via tsup/tsx
- Node.js 24 (>=20 required)

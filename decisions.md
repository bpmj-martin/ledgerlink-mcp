# Decisions Log — LedgerLink MCP

---

## 2026-02-17 — Project Kickoff
**Choice:** Place in `~/Projects/cli-tools/ledgerlink-mcp/`, TypeScript + Node.js, `@modelcontextprotocol/sdk`
**Why:** It's an npm-distributed CLI tool; TypeScript is the MCP ecosystem standard; unified SDK package is what's currently on npm
**Alternatives rejected:** Python (less MCP ecosystem support), split SDK packages (not yet stable on npm)

## 2026-02-17 — MIT License, Open Source First
**Choice:** Open source the MCP server, monetize via hosted version later
**Why:** MCP ecosystem rewards open source — drives adoption and marketplace listings. Hosted tier ($19/mo) is the revenue path.

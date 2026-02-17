# QuickBooks MCP Server — Full Technical Spec & Build Guide

> **Last updated:** 2026-02-17
> **Status:** Draft spec — ready to build

---

## Table of Contents

- [Part 1: Product Spec](#part-1-product-spec)
- [Part 2: Technical Architecture](#part-2-technical-architecture)
- [Part 3: Project Structure](#part-3-project-structure)
- [Part 4: Step-by-Step Build Guide](#part-4-step-by-step-build-guide)
- [Part 5: After QuickBooks — Xero Port](#part-5-after-quickbooks--xero-port)

---

# Part 1: Product Spec

## Product Name Suggestions

| Name | Notes |
|------|-------|
| **LedgerLink MCP** | Clean, professional, implies connection to accounting |
| **BooksBridge** | Bridges AI → QuickBooks |
| **QuickLedger MCP** | Direct, descriptive |
| **Tally** | Short, memorable, accounting-adjacent |
| **FinConnect MCP** | Finance + Connect |

**Recommended: `LedgerLink MCP`** — brandable, not trademarked, domain likely available, works for multi-platform (QuickBooks + Xero later).

## What It Does

LedgerLink MCP is an MCP (Model Context Protocol) server that lets AI assistants (Claude, GPT, etc.) read and write data in QuickBooks Online. Instead of clicking through QuickBooks UI, users talk to their AI assistant in natural language:

- *"Create an invoice for Acme Corp for $5,000 for consulting services"*
- *"Show me all unpaid invoices over 30 days"*
- *"What's my P&L for last quarter?"*
- *"Add a new customer: Jane Smith, jane@example.com"*
- *"List all bills due this week"*

### Capabilities (Tools Exposed)

**Invoicing:**
- Create, read, list, update, delete, send invoices
- List overdue invoices
- Void invoices

**Customers:**
- Create, read, search, update customers

**Expenses & Purchases:**
- List, read, create expenses/purchases
- Categorize expenses

**Bills:**
- Create, read, list, update, delete bills

**Payments:**
- Record payments, list payments

**Reports:**
- Profit & Loss
- Balance Sheet
- Cash Flow Statement
- Accounts Receivable Aging
- Accounts Payable Aging

**Chart of Accounts:**
- List accounts, get account details, create accounts

**Items (Products/Services):**
- List, create, update items

**Vendors:**
- Create, list, search, update vendors

**Company Info:**
- Get company profile and preferences

## Target User Persona

**Primary:** Small business owners and freelancers who:
- Already use QuickBooks Online
- Use AI assistants (Claude Desktop, Cursor, etc.)
- Want to manage finances conversationally
- Are not developers themselves

**Secondary:** Developers and agencies building AI-powered accounting workflows for clients.

**Tertiary:** Accountants/bookkeepers managing multiple client books.

## Pricing Model

| Tier | Price | What You Get |
|------|-------|-------------|
| **Free / Open Source** | $0 | Self-host, full source on GitHub, community support |
| **Pro (Hosted)** | $19/mo | Managed hosting, no setup, automatic token refresh, email support |
| **Team** | $49/mo | Multi-company, audit logs, priority support |

**Recommended approach:** Open-source the MCP server (MIT license) to drive adoption. Monetize via hosted version and/or premium features. Open source is how MCP servers get traction — the ecosystem rewards it.

## Distribution

1. **npm** — `npm install -g ledgerlink-mcp` (primary)
2. **GitHub** — Public repo with releases
3. **Smithery.ai** — MCP marketplace listing (sign in at smithery.ai/new, point to GitHub repo)
4. **LobeHub** — MCP plugin directory
5. **Claude Desktop config** — Direct stdio integration
6. **Docker** — For self-hosted deployments

---

# Part 2: Technical Architecture

## Tech Stack

| Component | Technology |
|-----------|-----------|
| Language | TypeScript 5.x |
| Runtime | Node.js 20+ |
| MCP SDK | `@modelcontextprotocol/sdk` (latest) — split into `@modelcontextprotocol/server` |
| Schema validation | `zod` |
| QuickBooks API | REST API v3 (JSON over HTTPS) |
| OAuth library | `intuit-oauth` (Intuit's official Node SDK) or hand-rolled with `node-fetch` |
| Transport | stdio (primary for Claude Desktop) + Streamable HTTP (for hosted) |
| Build | `tsc` + `tsup` for bundling |
| Testing | `vitest` + MCP Inspector |

## QuickBooks OAuth 2.0 Flow

QuickBooks uses standard OAuth 2.0 Authorization Code flow:

### Key Details
- **Authorization URL:** `https://appcenter.intuit.com/connect/oauth2`
- **Token URL:** `https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer`
- **Scopes:** `com.intuit.quickbooks.accounting` (read/write accounting data)
- **Access token lifetime:** 1 hour
- **Refresh token lifetime:** 100 days (rolling — resets on each use)
- **Sandbox base URL:** `https://sandbox-quickbooks.api.intuit.com`
- **Production base URL:** `https://quickbooks.api.intuit.com`
- **API version path:** `/v3/company/{realmId}/`

### Flow for MCP Server

Since MCP servers typically run locally via stdio, the OAuth flow works like this:

1. User runs a one-time setup command: `ledgerlink-mcp auth`
2. This starts a local HTTP server on `http://localhost:3847/callback`
3. Opens browser to Intuit authorization URL
4. User logs in and authorizes
5. Intuit redirects to localhost callback with auth code
6. Server exchanges code for access + refresh tokens
7. Tokens stored in `~/.ledgerlink/tokens.json` (encrypted at rest)
8. MCP server reads tokens on startup, auto-refreshes as needed

### Token Storage

```
~/.ledgerlink/
├── tokens.json       # { accessToken, refreshToken, realmId, expiresAt }
├── config.json       # { environment: "sandbox"|"production", clientId, clientSecret }
```

**Security:** Tokens file should be chmod 600. Client secret stored in config (user provides from Intuit developer portal). For hosted version, use proper secrets management.

## MCP Tools — Complete Specification

### Invoices

#### `list_invoices`
- **Description:** List invoices with optional filters
- **Parameters:**
  - `status` (optional): `"Unpaid"` | `"Paid"` | `"Overdue"` | `"Draft"`
  - `customer_name` (optional): Filter by customer display name
  - `date_from` (optional): Start date (YYYY-MM-DD)
  - `date_to` (optional): End date (YYYY-MM-DD)
  - `limit` (optional): Max results (default 100, max 1000)
- **Returns:** Array of invoice summaries (id, number, customer, amount, balance, due date, status)
- **QB API:** `GET /v3/company/{realmId}/query?query=SELECT * FROM Invoice WHERE ...`

#### `get_invoice`
- **Description:** Get full details of a specific invoice
- **Parameters:**
  - `invoice_id` (required): QuickBooks Invoice ID
- **Returns:** Full invoice object (line items, customer, dates, amounts, etc.)
- **QB API:** `GET /v3/company/{realmId}/invoice/{id}`

#### `create_invoice`
- **Description:** Create a new invoice
- **Parameters:**
  - `customer_id` (required): QuickBooks Customer ID
  - `line_items` (required): Array of `{ description: string, amount: number, quantity?: number, item_id?: string }`
  - `due_date` (optional): YYYY-MM-DD
  - `email` (optional): Email to send invoice to
  - `memo` (optional): Customer memo
  - `terms` (optional): Payment terms (e.g., "Net 30")
- **Returns:** Created invoice with ID
- **QB API:** `POST /v3/company/{realmId}/invoice`

#### `send_invoice`
- **Description:** Email an invoice to the customer
- **Parameters:**
  - `invoice_id` (required): QuickBooks Invoice ID
  - `email` (optional): Override recipient email
- **Returns:** Confirmation
- **QB API:** `POST /v3/company/{realmId}/invoice/{id}/send`

#### `update_invoice`
- **Description:** Update an existing invoice
- **Parameters:**
  - `invoice_id` (required): Invoice ID
  - `line_items` (optional): Replacement line items
  - `due_date` (optional): New due date
  - `memo` (optional): Updated memo
- **Returns:** Updated invoice
- **QB API:** `POST /v3/company/{realmId}/invoice` (full update — must include SyncToken)

#### `void_invoice`
- **Description:** Void an invoice
- **Parameters:**
  - `invoice_id` (required): Invoice ID
- **Returns:** Confirmation
- **QB API:** `POST /v3/company/{realmId}/invoice?operation=void`

### Customers

#### `list_customers`
- **Description:** List all customers
- **Parameters:**
  - `search` (optional): Search by display name
  - `active` (optional): Filter active/inactive (default: true)
  - `limit` (optional): Max results
- **Returns:** Array of customer summaries
- **QB API:** `GET /v3/company/{realmId}/query?query=SELECT * FROM Customer WHERE ...`

#### `get_customer`
- **Description:** Get full customer details
- **Parameters:**
  - `customer_id` (required): Customer ID
- **Returns:** Full customer object
- **QB API:** `GET /v3/company/{realmId}/customer/{id}`

#### `create_customer`
- **Description:** Create a new customer
- **Parameters:**
  - `display_name` (required): Customer name
  - `email` (optional): Primary email
  - `phone` (optional): Primary phone
  - `company_name` (optional): Company name
  - `billing_address` (optional): `{ line1, city, state, zip, country }`
- **Returns:** Created customer with ID
- **QB API:** `POST /v3/company/{realmId}/customer`

#### `update_customer`
- **Description:** Update customer details
- **Parameters:**
  - `customer_id` (required): Customer ID
  - `display_name`, `email`, `phone`, `company_name`, `billing_address` (all optional)
- **Returns:** Updated customer
- **QB API:** `POST /v3/company/{realmId}/customer` (full update with SyncToken)

### Expenses / Purchases

#### `list_expenses`
- **Description:** List expenses (Purchase entities)
- **Parameters:**
  - `date_from` (optional): Start date
  - `date_to` (optional): End date
  - `account_id` (optional): Filter by expense account
  - `vendor_name` (optional): Filter by vendor
  - `limit` (optional): Max results
- **Returns:** Array of expense summaries
- **QB API:** `GET /v3/company/{realmId}/query?query=SELECT * FROM Purchase WHERE ...`

#### `get_expense`
- **Description:** Get full expense details
- **Parameters:**
  - `expense_id` (required): Purchase ID
- **Returns:** Full purchase object
- **QB API:** `GET /v3/company/{realmId}/purchase/{id}`

#### `create_expense`
- **Description:** Create an expense
- **Parameters:**
  - `account_id` (required): Bank/credit card account paying from
  - `payment_type` (required): `"Cash"` | `"Check"` | `"CreditCard"`
  - `line_items` (required): Array of `{ amount: number, account_id: string, description?: string }`
  - `vendor_id` (optional): Vendor reference
  - `date` (optional): Transaction date
  - `memo` (optional): Memo
- **Returns:** Created expense
- **QB API:** `POST /v3/company/{realmId}/purchase`

### Bills

#### `list_bills`
- **Description:** List bills (accounts payable)
- **Parameters:**
  - `status` (optional): `"Unpaid"` | `"Paid"` | `"Overdue"`
  - `vendor_name` (optional): Filter by vendor
  - `due_before` (optional): Due before date
  - `limit` (optional): Max results
- **Returns:** Array of bill summaries
- **QB API:** `GET /v3/company/{realmId}/query?query=SELECT * FROM Bill WHERE ...`

#### `get_bill`
- **Description:** Get full bill details
- **Parameters:**
  - `bill_id` (required): Bill ID
- **Returns:** Full bill object
- **QB API:** `GET /v3/company/{realmId}/bill/{id}`

#### `create_bill`
- **Description:** Create a new bill
- **Parameters:**
  - `vendor_id` (required): Vendor ID
  - `line_items` (required): Array of `{ amount: number, account_id: string, description?: string }`
  - `due_date` (optional): Due date
  - `memo` (optional): Memo
- **Returns:** Created bill
- **QB API:** `POST /v3/company/{realmId}/bill`

### Payments

#### `list_payments`
- **Description:** List received payments
- **Parameters:**
  - `date_from` (optional): Start date
  - `date_to` (optional): End date
  - `customer_name` (optional): Filter by customer
  - `limit` (optional): Max results
- **Returns:** Array of payment summaries
- **QB API:** `GET /v3/company/{realmId}/query?query=SELECT * FROM Payment WHERE ...`

#### `record_payment`
- **Description:** Record a payment against an invoice
- **Parameters:**
  - `customer_id` (required): Customer ID
  - `amount` (required): Payment amount
  - `invoice_id` (optional): Invoice to apply payment to
  - `payment_method` (optional): Check, CreditCard, Cash, etc.
  - `date` (optional): Payment date
  - `memo` (optional): Memo
- **Returns:** Created payment
- **QB API:** `POST /v3/company/{realmId}/payment`

### Reports

#### `get_profit_and_loss`
- **Description:** Generate Profit & Loss report
- **Parameters:**
  - `start_date` (required): Start date (YYYY-MM-DD)
  - `end_date` (required): End date (YYYY-MM-DD)
  - `summarize_by` (optional): `"Total"` | `"Month"` | `"Week"` | `"Days"`
- **Returns:** Formatted P&L report (income, expenses, net income)
- **QB API:** `GET /v3/company/{realmId}/reports/ProfitAndLoss`

#### `get_balance_sheet`
- **Description:** Generate Balance Sheet report
- **Parameters:**
  - `as_of_date` (optional): Date for snapshot (default: today)
- **Returns:** Formatted balance sheet (assets, liabilities, equity)
- **QB API:** `GET /v3/company/{realmId}/reports/BalanceSheet`

#### `get_cash_flow`
- **Description:** Generate Cash Flow Statement
- **Parameters:**
  - `start_date` (required): Start date
  - `end_date` (required): End date
- **Returns:** Formatted cash flow statement
- **QB API:** `GET /v3/company/{realmId}/reports/CashFlow`

#### `get_aging_receivables`
- **Description:** Accounts Receivable Aging report
- **Parameters:**
  - `as_of_date` (optional): Date for report
- **Returns:** Aging buckets by customer
- **QB API:** `GET /v3/company/{realmId}/reports/AgedReceivables`

#### `get_aging_payables`
- **Description:** Accounts Payable Aging report
- **Parameters:**
  - `as_of_date` (optional): Date for report
- **Returns:** Aging buckets by vendor
- **QB API:** `GET /v3/company/{realmId}/reports/AgedPayables`

### Chart of Accounts

#### `list_accounts`
- **Description:** List all accounts in Chart of Accounts
- **Parameters:**
  - `account_type` (optional): Filter by type (Bank, Expense, Income, etc.)
  - `active` (optional): Filter active/inactive
- **Returns:** Array of account summaries
- **QB API:** `GET /v3/company/{realmId}/query?query=SELECT * FROM Account WHERE ...`

#### `create_account`
- **Description:** Create a new account
- **Parameters:**
  - `name` (required): Account name
  - `account_type` (required): Bank, Expense, Income, CreditCard, etc.
  - `account_sub_type` (optional): Sub-type
  - `description` (optional): Description
- **Returns:** Created account
- **QB API:** `POST /v3/company/{realmId}/account`

### Vendors

#### `list_vendors`
- **Description:** List vendors
- **Parameters:**
  - `search` (optional): Search by name
  - `active` (optional): Filter active/inactive
  - `limit` (optional): Max results
- **Returns:** Array of vendor summaries
- **QB API:** `GET /v3/company/{realmId}/query?query=SELECT * FROM Vendor WHERE ...`

#### `create_vendor`
- **Description:** Create a new vendor
- **Parameters:**
  - `display_name` (required): Vendor name
  - `email` (optional): Email
  - `phone` (optional): Phone
  - `company_name` (optional): Company name
- **Returns:** Created vendor
- **QB API:** `POST /v3/company/{realmId}/vendor`

### Items (Products/Services)

#### `list_items`
- **Description:** List products and services
- **Parameters:**
  - `search` (optional): Search by name
  - `type` (optional): `"Service"` | `"Inventory"` | `"NonInventory"`
  - `active` (optional): Active only
- **Returns:** Array of item summaries
- **QB API:** `GET /v3/company/{realmId}/query?query=SELECT * FROM Item WHERE ...`

#### `create_item`
- **Description:** Create a new product or service
- **Parameters:**
  - `name` (required): Item name
  - `type` (required): `"Service"` | `"Inventory"` | `"NonInventory"`
  - `unit_price` (optional): Sales price
  - `income_account_id` (required): Income account for sales
  - `description` (optional): Sales description
- **Returns:** Created item
- **QB API:** `POST /v3/company/{realmId}/item`

### Company

#### `get_company_info`
- **Description:** Get company profile and settings
- **Parameters:** None
- **Returns:** Company name, address, fiscal year, currency, industry, etc.
- **QB API:** `GET /v3/company/{realmId}/companyinfo/{realmId}`

## MCP Resources

Resources provide read-only data that AI can reference:

| URI Pattern | Description |
|------------|-------------|
| `quickbooks://company/info` | Company profile |
| `quickbooks://accounts/list` | Chart of accounts |
| `quickbooks://customers/list` | Customer directory |
| `quickbooks://vendors/list` | Vendor directory |
| `quickbooks://items/list` | Products & services catalog |

These are registered via `server.registerResource()` and give the AI context without needing explicit tool calls.

## Error Handling Patterns

### QuickBooks API Errors

```typescript
// Wrap every QB API call
async function qbRequest<T>(method: string, path: string, body?: object): Promise<T> {
  const response = await fetch(`${baseUrl}/v3/company/${realmId}${path}`, {
    method,
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (response.status === 401) {
    // Token expired — refresh and retry once
    await refreshTokens();
    return qbRequest(method, path, body);
  }

  if (!response.ok) {
    const error = await response.json();
    const qbError = error?.Fault?.Error?.[0];
    throw new Error(
      `QuickBooks Error ${qbError?.code}: ${qbError?.Message} — ${qbError?.Detail}`
    );
  }

  return response.json();
}
```

### MCP Tool Error Response Pattern

```typescript
// Return errors as content, not thrown exceptions
return {
  content: [{
    type: 'text',
    text: `Error: ${error.message}\n\nSuggestion: ${getSuggestion(error)}`,
  }],
  isError: true,
};
```

### Key Error Scenarios

| Scenario | Handling |
|----------|----------|
| Token expired | Auto-refresh, retry once |
| Refresh token expired | Return auth error, ask user to re-authenticate |
| Rate limited (429) | Exponential backoff with retry |
| Invalid input | Validate with Zod before API call, return friendly message |
| Entity not found | Return clear "not found" with search suggestions |
| Network error | Retry once, then return connection error |
| Duplicate entity | Detect and return existing match |

## Rate Limiting

QuickBooks API limits: **500 requests per minute** per realm (company).

Strategy:
- Track request timestamps in a sliding window
- If approaching limit (>450/min), add delays between requests
- For batch operations (e.g., "create 50 invoices"), queue and throttle
- Return informative message if rate limited: "QuickBooks rate limit reached. Waiting 60 seconds..."

---

# Part 3: Project Structure

```
ledgerlink-mcp/
├── package.json
├── tsconfig.json
├── tsup.config.ts
├── README.md
├── LICENSE                    # MIT
├── .gitignore
├── .env.example
├── smithery.yaml              # Smithery marketplace config
├── bin/
│   └── cli.ts                 # CLI entrypoint (auth command, etc.)
├── src/
│   ├── index.ts               # Main entrypoint — creates McpServer, registers tools, connects transport
│   ├── server.ts              # McpServer setup and tool registration
│   ├── auth/
│   │   ├── oauth.ts           # OAuth 2.0 flow (authorize, token exchange, refresh)
│   │   └── token-store.ts     # Read/write tokens from ~/.ledgerlink/tokens.json
│   ├── quickbooks/
│   │   ├── client.ts          # HTTP client wrapper (auth headers, error handling, retry)
│   │   ├── types.ts           # TypeScript types for QB entities (Invoice, Customer, etc.)
│   │   ├── invoices.ts        # Invoice API operations
│   │   ├── customers.ts       # Customer API operations
│   │   ├── expenses.ts        # Purchase/Expense API operations
│   │   ├── bills.ts           # Bill API operations
│   │   ├── payments.ts        # Payment API operations
│   │   ├── reports.ts         # Report API operations
│   │   ├── accounts.ts        # Chart of Accounts operations
│   │   ├── vendors.ts         # Vendor API operations
│   │   ├── items.ts           # Item (Product/Service) operations
│   │   └── company.ts         # Company info operations
│   ├── tools/
│   │   ├── invoice-tools.ts   # MCP tool definitions for invoices
│   │   ├── customer-tools.ts  # MCP tool definitions for customers
│   │   ├── expense-tools.ts   # MCP tool definitions for expenses
│   │   ├── bill-tools.ts      # MCP tool definitions for bills
│   │   ├── payment-tools.ts   # MCP tool definitions for payments
│   │   ├── report-tools.ts    # MCP tool definitions for reports
│   │   ├── account-tools.ts   # MCP tool definitions for accounts
│   │   ├── vendor-tools.ts    # MCP tool definitions for vendors
│   │   ├── item-tools.ts      # MCP tool definitions for items
│   │   └── company-tools.ts   # MCP tool definitions for company
│   ├── resources/
│   │   └── index.ts           # MCP resource definitions
│   └── utils/
│       ├── rate-limiter.ts    # Request rate limiting
│       ├── formatters.ts      # Format QB responses for human-readable output
│       └── query-builder.ts   # Build QBO query strings safely
├── tests/
│   ├── tools/
│   │   └── invoice-tools.test.ts
│   ├── quickbooks/
│   │   └── client.test.ts
│   └── fixtures/
│       └── invoice-response.json
└── docs/
    ├── setup.md
    └── tools.md
```

## package.json

```json
{
  "name": "ledgerlink-mcp",
  "version": "0.1.0",
  "description": "MCP server for QuickBooks Online — manage invoices, customers, expenses, and reports via AI",
  "keywords": ["mcp", "quickbooks", "accounting", "ai", "invoice", "model-context-protocol"],
  "license": "MIT",
  "author": "Your Name",
  "type": "module",
  "main": "dist/index.js",
  "bin": {
    "ledgerlink-mcp": "dist/cli.js"
  },
  "files": ["dist"],
  "scripts": {
    "build": "tsup",
    "dev": "tsx src/index.ts",
    "start": "node dist/index.js",
    "auth": "tsx bin/cli.ts auth",
    "test": "vitest",
    "lint": "eslint src/",
    "prepublishOnly": "npm run build"
  },
  "dependencies": {
    "@modelcontextprotocol/server": "^1.12.0",
    "zod": "^3.23.0",
    "open": "^10.1.0"
  },
  "devDependencies": {
    "@types/node": "^20.11.0",
    "tsup": "^8.0.0",
    "tsx": "^4.7.0",
    "typescript": "^5.5.0",
    "vitest": "^2.0.0",
    "eslint": "^9.0.0",
    "@typescript-eslint/eslint-plugin": "^8.0.0"
  },
  "engines": {
    "node": ">=20.0.0"
  }
}
```

> **Note:** The MCP SDK recently split into `@modelcontextprotocol/server` and `@modelcontextprotocol/client`. Check npm for the latest package names at build time. If the split hasn't happened yet in your version, use `@modelcontextprotocol/sdk` instead.

## tsconfig.json

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "outDir": "dist",
    "rootDir": ".",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "include": ["src/**/*", "bin/**/*"],
  "exclude": ["node_modules", "dist", "tests"]
}
```

## tsup.config.ts

```typescript
import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    cli: 'bin/cli.ts',
  },
  format: ['esm'],
  target: 'node20',
  dts: true,
  clean: true,
  sourcemap: true,
  banner: {
    js: '#!/usr/bin/env node',
  },
});
```

---

# Part 4: Step-by-Step Build Guide

> **How to use this guide:** Work through each step in order. Each step is ~30-60 minutes. You can do 1-2 steps per session. Use Claude Code to help write the actual code — this guide tells you what to build and why.

---

## Step 1: Environment Setup

**What:** Install prerequisites and create your QuickBooks developer account.
**Why:** You need Node.js to run the server, TypeScript to write it, and a QuickBooks sandbox to test against.

### 1.1 Install Node.js

```bash
# Check if you have Node.js 20+
node --version

# If not, install via nvm (recommended)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.0/install.sh | bash
source ~/.bashrc
nvm install 20
nvm use 20
```

### 1.2 Create QuickBooks Developer Account

1. Go to **https://developer.intuit.com**
2. Click "Sign Up" (free)
3. Once logged in, go to **Dashboard → Create an app**
4. Choose **QuickBooks Online and Payments**
5. Name it "LedgerLink MCP Dev"
6. Note your **Client ID** and **Client Secret** (under Keys & credentials)
7. Set **Redirect URI** to `http://localhost:3847/callback`
8. Go to **Sandbox** tab — you automatically get a sandbox company with sample data

### 1.3 Verify Sandbox

1. In the developer portal, go to **Sandbox** in the left nav
2. Click **Go to company** on your sandbox company
3. Browse around — you'll see sample invoices, customers, etc.
4. Note the **Company ID** (also called Realm ID) — visible in the URL

---

## Step 2: Project Scaffolding

**What:** Initialize the project with all config files and dependencies.
**Why:** Get the boilerplate out of the way so you can focus on actual code.

### 2.1 Create Project

```bash
mkdir ledgerlink-mcp
cd ledgerlink-mcp
git init

# Initialize package.json
npm init -y
```

### 2.2 Edit package.json

Replace the contents of `package.json` with the one from Part 3 above.

### 2.3 Install Dependencies

```bash
# Production deps
npm install @modelcontextprotocol/server zod open

# Dev deps
npm install -D @types/node tsup tsx typescript vitest
```

> **If `@modelcontextprotocol/server` doesn't exist yet**, use `npm install @modelcontextprotocol/sdk` instead and adjust imports.

### 2.4 Create Config Files

Create `tsconfig.json` with the contents from Part 3.

Create `.gitignore`:
```
node_modules/
dist/
.env
*.tgz
```

Create `.env.example`:
```
QB_CLIENT_ID=your_client_id_here
QB_CLIENT_SECRET=your_client_secret_here
QB_REDIRECT_URI=http://localhost:3847/callback
QB_ENVIRONMENT=sandbox
```

### 2.5 Create Directory Structure

```bash
mkdir -p src/{auth,quickbooks,tools,resources,utils}
mkdir -p bin tests/{tools,quickbooks,fixtures} docs
```

### 2.6 Verify

```bash
npx tsc --version  # Should show 5.x
ls src/             # Should show your directories
```

---

## Step 3: Basic MCP Server Skeleton

**What:** Build the simplest possible MCP server with one "hello world" tool.
**Why:** Confirm the MCP SDK works, understand the pattern, then layer QuickBooks on top.

### 3.1 Create `src/index.ts`

```typescript
import { McpServer } from '@modelcontextprotocol/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio.js';
import { z } from 'zod';

// Create the MCP server
const server = new McpServer({
  name: 'ledgerlink-mcp',
  version: '0.1.0',
});

// Register a simple test tool
server.registerTool(
  'hello',
  {
    title: 'Hello World',
    description: 'A test tool that greets you',
    inputSchema: z.object({
      name: z.string().describe('Name to greet'),
    }),
  },
  async ({ name }) => {
    return {
      content: [{ type: 'text', text: `Hello, ${name}! LedgerLink MCP is running.` }],
    };
  }
);

// Connect to stdio transport (used by Claude Desktop, MCP Inspector, etc.)
const transport = new StdioServerTransport();
await server.connect(transport);
console.error('LedgerLink MCP server started on stdio');
```

> **Note:** `console.error` for logs (not `console.log`) because stdout is reserved for MCP protocol messages in stdio mode.

### 3.2 Test It

```bash
# Run directly with tsx
npx tsx src/index.ts
```

The server will start and wait for MCP messages on stdin. Press Ctrl+C to stop.

### 3.3 Test with MCP Inspector

MCP Inspector is the official testing tool for MCP servers.

```bash
# Run MCP Inspector against your server
npx @modelcontextprotocol/inspector npx tsx src/index.ts
```

This opens a web UI (usually http://localhost:5173) where you can:
1. See your server's capabilities
2. Call the `hello` tool
3. Inspect request/response JSON

**Try it:** Enter a name, click execute, see the response.

### 3.4 Build and Verify

```bash
# Build with tsup
npx tsup src/index.ts --format esm --target node20

# Run built version
node dist/index.js
```

---

## Step 4: QuickBooks OAuth 2.0 Integration

**What:** Build the auth flow so your server can talk to QuickBooks.
**Why:** Every QB API call needs an access token. This step gets you authenticated.

### 4.1 Create Token Store (`src/auth/token-store.ts`)

```typescript
import { readFileSync, writeFileSync, mkdirSync, existsSync, chmodSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';

export interface TokenData {
  accessToken: string;
  refreshToken: string;
  realmId: string;
  expiresAt: number; // Unix timestamp in ms
  refreshTokenExpiresAt: number;
}

const CONFIG_DIR = join(homedir(), '.ledgerlink');
const TOKEN_FILE = join(CONFIG_DIR, 'tokens.json');

export function ensureConfigDir(): void {
  if (!existsSync(CONFIG_DIR)) {
    mkdirSync(CONFIG_DIR, { recursive: true });
  }
}

export function saveTokens(tokens: TokenData): void {
  ensureConfigDir();
  writeFileSync(TOKEN_FILE, JSON.stringify(tokens, null, 2));
  chmodSync(TOKEN_FILE, 0o600);
}

export function loadTokens(): TokenData | null {
  if (!existsSync(TOKEN_FILE)) return null;
  const data = readFileSync(TOKEN_FILE, 'utf-8');
  return JSON.parse(data);
}

export function isTokenExpired(tokens: TokenData): boolean {
  // Consider expired 5 minutes early to avoid edge cases
  return Date.now() > tokens.expiresAt - 5 * 60 * 1000;
}

export function isRefreshTokenExpired(tokens: TokenData): boolean {
  return Date.now() > tokens.refreshTokenExpiresAt;
}
```

### 4.2 Create OAuth Flow (`src/auth/oauth.ts`)

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from 'http';
import open from 'open';
import { saveTokens, type TokenData } from './token-store.js';

// QuickBooks OAuth endpoints
const AUTH_URL = 'https://appcenter.intuit.com/connect/oauth2';
const TOKEN_URL = 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer';
const SCOPES = 'com.intuit.quickbooks.accounting';

export interface OAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export function getAuthorizationUrl(config: OAuthConfig): string {
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: 'code',
    scope: SCOPES,
    state: Math.random().toString(36).substring(7),
  });
  return `${AUTH_URL}?${params.toString()}`;
}

export async function exchangeCodeForTokens(
  code: string,
  realmId: string,
  config: OAuthConfig
): Promise<TokenData> {
  const basicAuth = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64');

  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      'Accept': 'application/json',
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: config.redirectUri,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Token exchange failed: ${error}`);
  }

  const data = await response.json();
  const now = Date.now();

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    realmId,
    expiresAt: now + data.expires_in * 1000,
    refreshTokenExpiresAt: now + data.x_refresh_token_expires_in * 1000,
  };
}

export async function refreshAccessToken(
  refreshToken: string,
  config: OAuthConfig
): Promise<{ accessToken: string; refreshToken: string; expiresIn: number; refreshTokenExpiresIn: number }> {
  const basicAuth = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64');

  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      'Accept': 'application/json',
    },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Token refresh failed: ${error}`);
  }

  const data = await response.json();
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresIn: data.expires_in,
    refreshTokenExpiresIn: data.x_refresh_token_expires_in,
  };
}

/**
 * Run interactive OAuth flow: starts local server, opens browser, waits for callback.
 */
export async function runAuthFlow(config: OAuthConfig): Promise<TokenData> {
  return new Promise((resolve, reject) => {
    const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
      const url = new URL(req.url!, `http://localhost:3847`);

      if (url.pathname === '/callback') {
        const code = url.searchParams.get('code');
        const realmId = url.searchParams.get('realmId');
        const error = url.searchParams.get('error');

        if (error) {
          res.writeHead(400, { 'Content-Type': 'text/html' });
          res.end(`<h1>Authorization failed</h1><p>${error}</p>`);
          server.close();
          reject(new Error(`OAuth error: ${error}`));
          return;
        }

        if (!code || !realmId) {
          res.writeHead(400, { 'Content-Type': 'text/html' });
          res.end('<h1>Missing code or realmId</h1>');
          server.close();
          reject(new Error('Missing code or realmId in callback'));
          return;
        }

        try {
          const tokens = await exchangeCodeForTokens(code, realmId, config);
          saveTokens(tokens);

          res.writeHead(200, { 'Content-Type': 'text/html' });
          res.end(`
            <h1>LedgerLink MCP Authorized!</h1>
            <p>Connected to QuickBooks company (Realm ID: ${realmId})</p>
            <p>You can close this window and return to your terminal.</p>
          `);

          server.close();
          resolve(tokens);
        } catch (err) {
          res.writeHead(500, { 'Content-Type': 'text/html' });
          res.end(`<h1>Error</h1><p>${err}</p>`);
          server.close();
          reject(err);
        }
      }
    });

    server.listen(3847, () => {
      const authUrl = getAuthorizationUrl(config);
      console.error('Opening browser for QuickBooks authorization...');
      console.error(`If browser doesn't open, visit: ${authUrl}`);
      open(authUrl);
    });
  });
}
```

### 4.3 Create CLI Entrypoint (`bin/cli.ts`)

```typescript
import { runAuthFlow, type OAuthConfig } from '../src/auth/oauth.js';
import { loadTokens } from '../src/auth/token-store.js';

const command = process.argv[2];

if (command === 'auth') {
  const config: OAuthConfig = {
    clientId: process.env.QB_CLIENT_ID || '',
    clientSecret: process.env.QB_CLIENT_SECRET || '',
    redirectUri: process.env.QB_REDIRECT_URI || 'http://localhost:3847/callback',
  };

  if (!config.clientId || !config.clientSecret) {
    console.error('Error: Set QB_CLIENT_ID and QB_CLIENT_SECRET environment variables');
    console.error('Get these from https://developer.intuit.com → Your App → Keys & credentials');
    process.exit(1);
  }

  try {
    const tokens = await runAuthFlow(config);
    console.error(`\nAuthenticated! Realm ID: ${tokens.realmId}`);
    console.error(`Tokens saved to ~/.ledgerlink/tokens.json`);
  } catch (err) {
    console.error('Auth failed:', err);
    process.exit(1);
  }
} else if (command === 'status') {
  const tokens = loadTokens();
  if (!tokens) {
    console.error('Not authenticated. Run: ledgerlink-mcp auth');
  } else {
    console.error(`Realm ID: ${tokens.realmId}`);
    console.error(`Token expires: ${new Date(tokens.expiresAt).toISOString()}`);
    console.error(`Refresh token expires: ${new Date(tokens.refreshTokenExpiresAt).toISOString()}`);
  }
} else {
  console.error('Usage: ledgerlink-mcp <auth|status>');
}
```

### 4.4 Test Auth

```bash
# Set environment variables
export QB_CLIENT_ID="your_client_id"
export QB_CLIENT_SECRET="your_client_secret"

# Run auth flow
npx tsx bin/cli.ts auth
```

Browser opens → log in to Intuit → authorize → callback saves tokens.

```bash
# Verify
npx tsx bin/cli.ts status
cat ~/.ledgerlink/tokens.json
```

---

## Step 5: First Real Tool — List Invoices

**What:** Build the QuickBooks HTTP client and your first real tool.
**Why:** This is the core pattern. Once you have one tool working end-to-end, the rest follow the same structure.

### 5.1 Create QB Client (`src/quickbooks/client.ts`)

```typescript
import { loadTokens, saveTokens, isTokenExpired, isRefreshTokenExpired, type TokenData } from '../auth/token-store.js';
import { refreshAccessToken } from '../auth/oauth.js';

const SANDBOX_BASE = 'https://sandbox-quickbooks.api.intuit.com';
const PRODUCTION_BASE = 'https://quickbooks.api.intuit.com';

export class QuickBooksClient {
  private tokens: TokenData;
  private baseUrl: string;
  private clientId: string;
  private clientSecret: string;

  constructor() {
    const tokens = loadTokens();
    if (!tokens) {
      throw new Error('Not authenticated. Run: ledgerlink-mcp auth');
    }
    this.tokens = tokens;
    this.baseUrl = (process.env.QB_ENVIRONMENT === 'production') ? PRODUCTION_BASE : SANDBOX_BASE;
    this.clientId = process.env.QB_CLIENT_ID || '';
    this.clientSecret = process.env.QB_CLIENT_SECRET || '';
  }

  private async ensureValidToken(): Promise<void> {
    if (isRefreshTokenExpired(this.tokens)) {
      throw new Error('Refresh token expired. Please re-authenticate: ledgerlink-mcp auth');
    }

    if (isTokenExpired(this.tokens)) {
      const refreshed = await refreshAccessToken(this.tokens.refreshToken, {
        clientId: this.clientId,
        clientSecret: this.clientSecret,
        redirectUri: '',
      });

      this.tokens = {
        ...this.tokens,
        accessToken: refreshed.accessToken,
        refreshToken: refreshed.refreshToken,
        expiresAt: Date.now() + refreshed.expiresIn * 1000,
        refreshTokenExpiresAt: Date.now() + refreshed.refreshTokenExpiresIn * 1000,
      };
      saveTokens(this.tokens);
    }
  }

  async request<T>(method: string, path: string, body?: object): Promise<T> {
    await this.ensureValidToken();

    const url = `${this.baseUrl}/v3/company/${this.tokens.realmId}${path}`;

    const response = await fetch(url, {
      method,
      headers: {
        'Authorization': `Bearer ${this.tokens.accessToken}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (response.status === 401) {
      // Force refresh and retry once
      this.tokens.expiresAt = 0;
      await this.ensureValidToken();
      return this.request(method, path, body);
    }

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      const qbError = (errorBody as any)?.Fault?.Error?.[0];
      const message = qbError
        ? `QuickBooks Error ${qbError.code}: ${qbError.Message} — ${qbError.Detail}`
        : `HTTP ${response.status}: ${response.statusText}`;
      throw new Error(message);
    }

    return response.json() as Promise<T>;
  }

  async query<T>(entityQuery: string): Promise<T> {
    const encoded = encodeURIComponent(entityQuery);
    return this.request('GET', `/query?query=${encoded}`);
  }

  get realmId(): string {
    return this.tokens.realmId;
  }
}
```

### 5.2 Create Invoice Operations (`src/quickbooks/invoices.ts`)

```typescript
import { QuickBooksClient } from './client.js';

export interface InvoiceSummary {
  id: string;
  docNumber: string;
  customerName: string;
  totalAmount: number;
  balance: number;
  dueDate: string;
  txnDate: string;
  emailStatus: string;
}

export async function listInvoices(
  client: QuickBooksClient,
  options: {
    status?: string;
    customerName?: string;
    dateFrom?: string;
    dateTo?: string;
    limit?: number;
  } = {}
): Promise<InvoiceSummary[]> {
  const conditions: string[] = [];

  if (options.dateFrom) conditions.push(`TxnDate >= '${options.dateFrom}'`);
  if (options.dateTo) conditions.push(`TxnDate <= '${options.dateTo}'`);
  if (options.customerName) {
    conditions.push(`CustomerRef.name LIKE '%${options.customerName}%'`);
  }
  // Note: QB doesn't support direct status filter in query — we filter in code
  const limit = options.limit || 100;

  let query = `SELECT * FROM Invoice`;
  if (conditions.length > 0) {
    query += ` WHERE ${conditions.join(' AND ')}`;
  }
  query += ` MAXRESULTS ${limit}`;

  const result = await client.query<any>(query);
  const invoices = result?.QueryResponse?.Invoice || [];

  return invoices
    .filter((inv: any) => {
      if (!options.status) return true;
      const balance = inv.Balance || 0;
      const total = inv.TotalAmt || 0;
      switch (options.status) {
        case 'Paid': return balance === 0;
        case 'Unpaid': return balance > 0;
        case 'Overdue': return balance > 0 && new Date(inv.DueDate) < new Date();
        default: return true;
      }
    })
    .map((inv: any) => ({
      id: inv.Id,
      docNumber: inv.DocNumber || 'N/A',
      customerName: inv.CustomerRef?.name || 'Unknown',
      totalAmount: inv.TotalAmt,
      balance: inv.Balance,
      dueDate: inv.DueDate,
      txnDate: inv.TxnDate,
      emailStatus: inv.EmailStatus || 'N/A',
    }));
}

export async function getInvoice(client: QuickBooksClient, invoiceId: string) {
  const result = await client.request<any>('GET', `/invoice/${invoiceId}`);
  return result.Invoice;
}

export async function createInvoice(
  client: QuickBooksClient,
  data: {
    customerId: string;
    lineItems: Array<{ description: string; amount: number; quantity?: number; itemId?: string }>;
    dueDate?: string;
    memo?: string;
  }
) {
  const lines = data.lineItems.map((item, i) => ({
    LineNum: i + 1,
    Amount: item.amount * (item.quantity || 1),
    DetailType: 'SalesItemLineDetail',
    Description: item.description,
    SalesItemLineDetail: {
      ...(item.itemId ? { ItemRef: { value: item.itemId } } : {}),
      Qty: item.quantity || 1,
      UnitPrice: item.amount,
    },
  }));

  const body: any = {
    CustomerRef: { value: data.customerId },
    Line: lines,
  };
  if (data.dueDate) body.DueDate = data.dueDate;
  if (data.memo) body.CustomerMemo = { value: data.memo };

  const result = await client.request<any>('POST', '/invoice', body);
  return result.Invoice;
}

export async function sendInvoice(client: QuickBooksClient, invoiceId: string, email?: string) {
  const path = email
    ? `/invoice/${invoiceId}/send?sendTo=${encodeURIComponent(email)}`
    : `/invoice/${invoiceId}/send`;
  const result = await client.request<any>('POST', path);
  return result.Invoice;
}
```

### 5.3 Create Invoice Tools (`src/tools/invoice-tools.ts`)

```typescript
import { McpServer } from '@modelcontextprotocol/server/mcp.js';
import { z } from 'zod';
import { QuickBooksClient } from '../quickbooks/client.js';
import { listInvoices, getInvoice, createInvoice, sendInvoice } from '../quickbooks/invoices.js';

export function registerInvoiceTools(server: McpServer, client: QuickBooksClient) {

  server.registerTool(
    'list_invoices',
    {
      title: 'List Invoices',
      description: 'List invoices from QuickBooks. Filter by status, customer, date range.',
      inputSchema: z.object({
        status: z.enum(['Unpaid', 'Paid', 'Overdue']).optional().describe('Filter by payment status'),
        customer_name: z.string().optional().describe('Filter by customer name (partial match)'),
        date_from: z.string().optional().describe('Start date (YYYY-MM-DD)'),
        date_to: z.string().optional().describe('End date (YYYY-MM-DD)'),
        limit: z.number().optional().describe('Max results (default 100)'),
      }),
    },
    async (params) => {
      try {
        const invoices = await listInvoices(client, {
          status: params.status,
          customerName: params.customer_name,
          dateFrom: params.date_from,
          dateTo: params.date_to,
          limit: params.limit,
        });

        if (invoices.length === 0) {
          return { content: [{ type: 'text', text: 'No invoices found matching your criteria.' }] };
        }

        const summary = invoices.map(inv =>
          `#${inv.docNumber} | ${inv.customerName} | $${inv.totalAmount.toFixed(2)} | Balance: $${inv.balance.toFixed(2)} | Due: ${inv.dueDate}`
        ).join('\n');

        const total = invoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
        const totalBalance = invoices.reduce((sum, inv) => sum + inv.balance, 0);

        return {
          content: [{
            type: 'text',
            text: `Found ${invoices.length} invoices:\n\n${summary}\n\nTotal: $${total.toFixed(2)} | Outstanding: $${totalBalance.toFixed(2)}`,
          }],
        };
      } catch (error: any) {
        return { content: [{ type: 'text', text: `Error: ${error.message}` }], isError: true };
      }
    }
  );

  server.registerTool(
    'get_invoice',
    {
      title: 'Get Invoice Details',
      description: 'Get full details of a specific QuickBooks invoice by ID',
      inputSchema: z.object({
        invoice_id: z.string().describe('QuickBooks Invoice ID'),
      }),
    },
    async ({ invoice_id }) => {
      try {
        const invoice = await getInvoice(client, invoice_id);
        return {
          content: [{
            type: 'text',
            text: JSON.stringify(invoice, null, 2),
          }],
        };
      } catch (error: any) {
        return { content: [{ type: 'text', text: `Error: ${error.message}` }], isError: true };
      }
    }
  );

  server.registerTool(
    'create_invoice',
    {
      title: 'Create Invoice',
      description: 'Create a new invoice in QuickBooks',
      inputSchema: z.object({
        customer_id: z.string().describe('QuickBooks Customer ID'),
        line_items: z.array(z.object({
          description: z.string().describe('Line item description'),
          amount: z.number().describe('Unit price'),
          quantity: z.number().optional().describe('Quantity (default 1)'),
          item_id: z.string().optional().describe('QuickBooks Item ID (optional)'),
        })).describe('Invoice line items'),
        due_date: z.string().optional().describe('Due date (YYYY-MM-DD)'),
        memo: z.string().optional().describe('Customer memo'),
      }),
    },
    async (params) => {
      try {
        const invoice = await createInvoice(client, {
          customerId: params.customer_id,
          lineItems: params.line_items.map(li => ({
            description: li.description,
            amount: li.amount,
            quantity: li.quantity,
            itemId: li.item_id,
          })),
          dueDate: params.due_date,
          memo: params.memo,
        });

        return {
          content: [{
            type: 'text',
            text: `Invoice #${invoice.DocNumber} created!\nID: ${invoice.Id}\nTotal: $${invoice.TotalAmt}\nCustomer: ${invoice.CustomerRef.name}`,
          }],
        };
      } catch (error: any) {
        return { content: [{ type: 'text', text: `Error creating invoice: ${error.message}` }], isError: true };
      }
    }
  );

  server.registerTool(
    'send_invoice',
    {
      title: 'Send Invoice',
      description: 'Email an invoice to the customer',
      inputSchema: z.object({
        invoice_id: z.string().describe('QuickBooks Invoice ID'),
        email: z.string().optional().describe('Override recipient email address'),
      }),
    },
    async ({ invoice_id, email }) => {
      try {
        const invoice = await sendInvoice(client, invoice_id, email);
        return {
          content: [{
            type: 'text',
            text: `Invoice #${invoice.DocNumber} sent to ${invoice.BillEmail?.Address || 'customer'}`,
          }],
        };
      } catch (error: any) {
        return { content: [{ type: 'text', text: `Error sending invoice: ${error.message}` }], isError: true };
      }
    }
  );
}
```

### 5.4 Update `src/index.ts`

```typescript
import { McpServer } from '@modelcontextprotocol/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio.js';
import { QuickBooksClient } from './quickbooks/client.js';
import { registerInvoiceTools } from './tools/invoice-tools.js';

const server = new McpServer({
  name: 'ledgerlink-mcp',
  version: '0.1.0',
});

// Initialize QuickBooks client (reads tokens from ~/.ledgerlink/)
let client: QuickBooksClient;
try {
  client = new QuickBooksClient();
} catch (error: any) {
  console.error(`Auth error: ${error.message}`);
  console.error('Run: QB_CLIENT_ID=xxx QB_CLIENT_SECRET=xxx npx tsx bin/cli.ts auth');
  process.exit(1);
}

// Register all tools
registerInvoiceTools(server, client);

// Start server
const transport = new StdioServerTransport();
await server.connect(transport);
console.error('LedgerLink MCP server started');
```

### 5.5 Test with MCP Inspector

```bash
export QB_CLIENT_ID="your_id"
export QB_CLIENT_SECRET="your_secret"
npx @modelcontextprotocol/inspector npx tsx src/index.ts
```

In the Inspector UI:
1. You should see `list_invoices`, `get_invoice`, `create_invoice`, `send_invoice`
2. Call `list_invoices` with no params → see sandbox invoices
3. Call `get_invoice` with an ID from the list
4. Try `create_invoice` with a customer ID from your sandbox

---

## Step 6: Expand — More Tools

**What:** Add all remaining tools following the same pattern from Step 5.
**Why:** Each tool follows the exact same pattern: QB API function → MCP tool registration.

### The Pattern

For each entity (customers, expenses, bills, etc.):

1. **Create `src/quickbooks/{entity}.ts`** → Functions that call the QB API
2. **Create `src/tools/{entity}-tools.ts`** → MCP tool registrations that call those functions
3. **Register in `src/index.ts`** → Import and call `register{Entity}Tools(server, client)`

### 6.1 Customers (`src/quickbooks/customers.ts`)

```typescript
import { QuickBooksClient } from './client.js';

export async function listCustomers(client: QuickBooksClient, options: { search?: string; active?: boolean; limit?: number } = {}) {
  const conditions: string[] = [];
  if (options.search) conditions.push(`DisplayName LIKE '%${options.search}%'`);
  if (options.active !== undefined) conditions.push(`Active = ${options.active}`);

  let query = 'SELECT * FROM Customer';
  if (conditions.length) query += ` WHERE ${conditions.join(' AND ')}`;
  query += ` MAXRESULTS ${options.limit || 100}`;

  const result = await client.query<any>(query);
  return (result?.QueryResponse?.Customer || []).map((c: any) => ({
    id: c.Id,
    displayName: c.DisplayName,
    email: c.PrimaryEmailAddr?.Address,
    phone: c.PrimaryPhone?.FreeFormNumber,
    balance: c.Balance,
    active: c.Active,
  }));
}

export async function getCustomer(client: QuickBooksClient, customerId: string) {
  const result = await client.request<any>('GET', `/customer/${customerId}`);
  return result.Customer;
}

export async function createCustomer(client: QuickBooksClient, data: {
  displayName: string; email?: string; phone?: string; companyName?: string;
  billingAddress?: { line1?: string; city?: string; state?: string; zip?: string; country?: string };
}) {
  const body: any = { DisplayName: data.displayName };
  if (data.email) body.PrimaryEmailAddr = { Address: data.email };
  if (data.phone) body.PrimaryPhone = { FreeFormNumber: data.phone };
  if (data.companyName) body.CompanyName = data.companyName;
  if (data.billingAddress) {
    body.BillAddr = {
      Line1: data.billingAddress.line1,
      City: data.billingAddress.city,
      CountrySubDivisionCode: data.billingAddress.state,
      PostalCode: data.billingAddress.zip,
      Country: data.billingAddress.country,
    };
  }
  const result = await client.request<any>('POST', '/customer', body);
  return result.Customer;
}
```

### 6.2 Reports (`src/quickbooks/reports.ts`)

```typescript
import { QuickBooksClient } from './client.js';

export async function getProfitAndLoss(client: QuickBooksClient, startDate: string, endDate: string, summarizeBy?: string) {
  const params = new URLSearchParams({
    start_date: startDate,
    end_date: endDate,
    ...(summarizeBy ? { summarize_column_by: summarizeBy } : {}),
  });
  return client.request<any>('GET', `/reports/ProfitAndLoss?${params}`);
}

export async function getBalanceSheet(client: QuickBooksClient, asOfDate?: string) {
  const params = asOfDate ? `?as_of=${asOfDate}` : '';
  return client.request<any>('GET', `/reports/BalanceSheet${params}`);
}

export async function getCashFlow(client: QuickBooksClient, startDate: string, endDate: string) {
  const params = new URLSearchParams({ start_date: startDate, end_date: endDate });
  return client.request<any>('GET', `/reports/CashFlow?${params}`);
}

export async function getAgingReceivables(client: QuickBooksClient, asOfDate?: string) {
  const params = asOfDate ? `?report_date=${asOfDate}` : '';
  return client.request<any>('GET', `/reports/AgedReceivables${params}`);
}

export async function getAgingPayables(client: QuickBooksClient, asOfDate?: string) {
  const params = asOfDate ? `?report_date=${asOfDate}` : '';
  return client.request<any>('GET', `/reports/AgedPayables${params}`);
}
```

### 6.3 Continue the Pattern

Implement the same pattern for:
- `src/quickbooks/bills.ts` + `src/tools/bill-tools.ts`
- `src/quickbooks/payments.ts` + `src/tools/payment-tools.ts`
- `src/quickbooks/expenses.ts` + `src/tools/expense-tools.ts`
- `src/quickbooks/accounts.ts` + `src/tools/account-tools.ts`
- `src/quickbooks/vendors.ts` + `src/tools/vendor-tools.ts`
- `src/quickbooks/items.ts` + `src/tools/item-tools.ts`
- `src/quickbooks/company.ts` + `src/tools/company-tools.ts`

Each follows the identical structure. **Use Claude Code to generate these** — say "Create the bills module following the same pattern as invoices" and it will handle it.

### 6.4 Updated `src/index.ts`

```typescript
import { McpServer } from '@modelcontextprotocol/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio.js';
import { QuickBooksClient } from './quickbooks/client.js';
import { registerInvoiceTools } from './tools/invoice-tools.js';
import { registerCustomerTools } from './tools/customer-tools.js';
import { registerReportTools } from './tools/report-tools.js';
import { registerBillTools } from './tools/bill-tools.js';
import { registerPaymentTools } from './tools/payment-tools.js';
import { registerExpenseTools } from './tools/expense-tools.js';
import { registerAccountTools } from './tools/account-tools.js';
import { registerVendorTools } from './tools/vendor-tools.js';
import { registerItemTools } from './tools/item-tools.js';
import { registerCompanyTools } from './tools/company-tools.js';

const server = new McpServer({
  name: 'ledgerlink-mcp',
  version: '0.1.0',
});

let client: QuickBooksClient;
try {
  client = new QuickBooksClient();
} catch (error: any) {
  console.error(`Auth error: ${error.message}`);
  process.exit(1);
}

// Register all tool groups
registerInvoiceTools(server, client);
registerCustomerTools(server, client);
registerReportTools(server, client);
registerBillTools(server, client);
registerPaymentTools(server, client);
registerExpenseTools(server, client);
registerAccountTools(server, client);
registerVendorTools(server, client);
registerItemTools(server, client);
registerCompanyTools(server, client);

const transport = new StdioServerTransport();
await server.connect(transport);
console.error('LedgerLink MCP server started with all tools');
```

---

## Step 7: Testing with MCP Inspector

**What:** Systematically test every tool.
**Why:** The Inspector shows you exactly what the AI sees — requests and responses.

```bash
# Start Inspector
npx @modelcontextprotocol/inspector npx tsx src/index.ts
```

### Test Checklist

| Tool | Test Case | Expected Result |
|------|-----------|----------------|
| `list_invoices` | No params | Returns sandbox invoices |
| `list_invoices` | status="Unpaid" | Only unpaid invoices |
| `get_invoice` | Valid ID | Full invoice details |
| `get_invoice` | Invalid ID | Clean error message |
| `create_invoice` | Valid data | New invoice created |
| `create_invoice` | Missing customer_id | Validation error |
| `list_customers` | No params | Returns sandbox customers |
| `create_customer` | Full data | New customer created |
| `get_profit_and_loss` | Last quarter dates | P&L report |
| `get_balance_sheet` | No params | Current balance sheet |

For each tool: verify the response is human-readable and useful to an AI assistant.

---

## Step 8: Testing with Claude Desktop

**What:** Configure Claude Desktop to use your MCP server.
**Why:** This is the actual user experience — talking to Claude and having it use your tools.

### 8.1 Configure Claude Desktop

Edit Claude Desktop's config file:

**macOS:** `~/Library/Application Support/Claude/claude_desktop_config.json`
**Windows:** `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "ledgerlink": {
      "command": "npx",
      "args": ["tsx", "/absolute/path/to/ledgerlink-mcp/src/index.ts"],
      "env": {
        "QB_CLIENT_ID": "your_client_id",
        "QB_CLIENT_SECRET": "your_client_secret",
        "QB_ENVIRONMENT": "sandbox"
      }
    }
  }
}
```

### 8.2 Restart Claude Desktop

Quit and reopen. You should see the hammer icon showing available tools.

### 8.3 Test Conversations

Try these prompts:
- "Show me all unpaid invoices"
- "Create an invoice for customer ID 1 for $500 consulting"
- "What's my profit and loss for January 2024?"
- "List all my customers"
- "Who owes me the most money?"

---

## Step 9: Error Handling and Edge Cases

**What:** Harden the server for production use.
**Why:** Real users will hit weird states. Handle them gracefully.

### 9.1 Add Rate Limiter (`src/utils/rate-limiter.ts`)

```typescript
export class RateLimiter {
  private timestamps: number[] = [];
  private maxRequests: number;
  private windowMs: number;

  constructor(maxRequests = 450, windowMs = 60_000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  async acquire(): Promise<void> {
    const now = Date.now();
    this.timestamps = this.timestamps.filter(t => t > now - this.windowMs);

    if (this.timestamps.length >= this.maxRequests) {
      const waitMs = this.timestamps[0] + this.windowMs - now;
      await new Promise(resolve => setTimeout(resolve, waitMs));
    }

    this.timestamps.push(Date.now());
  }
}
```

### 9.2 Add Input Sanitization

QuickBooks query language is SQL-like — prevent injection:

```typescript
// src/utils/query-builder.ts
export function sanitizeQueryValue(value: string): string {
  return value.replace(/'/g, "\\'").replace(/;/g, '');
}

export function buildQuery(entity: string, conditions: string[], maxResults = 100): string {
  let query = `SELECT * FROM ${entity}`;
  if (conditions.length > 0) {
    query += ` WHERE ${conditions.join(' AND ')}`;
  }
  query += ` MAXRESULTS ${Math.min(maxResults, 1000)}`;
  return query;
}
```

### 9.3 Add Graceful Degradation

In each tool handler, handle specific error types:

```typescript
} catch (error: any) {
  if (error.message.includes('expired')) {
    return {
      content: [{ type: 'text', text: 'Authentication expired. Please run: ledgerlink-mcp auth' }],
      isError: true,
    };
  }
  if (error.message.includes('Rate')) {
    return {
      content: [{ type: 'text', text: 'QuickBooks rate limit hit. Please wait a moment and try again.' }],
      isError: true,
    };
  }
  return {
    content: [{ type: 'text', text: `Error: ${error.message}` }],
    isError: true,
  };
}
```

---

## Step 10: Packaging for Distribution

**What:** Make it installable via npm and downloadable from GitHub.
**Why:** Other people need to actually be able to use it.

### 10.1 Build

```bash
npm run build
```

Verify `dist/` contains `index.js` and `cli.js`.

### 10.2 Test the Built Package

```bash
# Test locally as if installed globally
npm link
ledgerlink-mcp status

# Or test with npx
npx . status
```

### 10.3 Publish to npm

```bash
# Login to npm (one-time)
npm login

# Publish
npm publish

# Users can now run:
# npx ledgerlink-mcp auth
# Or add to Claude Desktop config:
# "command": "npx", "args": ["ledgerlink-mcp"]
```

### 10.4 Create GitHub Release

```bash
# Tag
git tag v0.1.0
git push origin v0.1.0
```

Create a release on GitHub with:
- Pre-built binaries (optional)
- Installation instructions
- Link to npm

### 10.5 README.md

Write a README covering:
1. What it does (with screenshot/demo)
2. Quick start (3 commands to get running)
3. Full tool list
4. Configuration
5. Claude Desktop setup
6. Development

---

## Step 11: Listing on MCP Marketplaces

### Smithery.ai

1. Go to https://smithery.ai/new
2. Sign in with GitHub
3. Point to your GitHub repo
4. Smithery reads your `smithery.yaml` config:

Create `smithery.yaml` in project root:
```yaml
name: ledgerlink-mcp
description: "MCP server for QuickBooks Online — manage invoices, customers, expenses, and reports via AI"
icon: "ledger"
startCommand:
  type: stdio
  configSchema:
    type: object
    properties:
      QB_CLIENT_ID:
        type: string
        description: "QuickBooks OAuth Client ID"
      QB_CLIENT_SECRET:
        type: string
        description: "QuickBooks OAuth Client Secret"
      QB_ENVIRONMENT:
        type: string
        enum: ["sandbox", "production"]
        default: "sandbox"
    required:
      - QB_CLIENT_ID
      - QB_CLIENT_SECRET
  commandFunction: |
    (config) => ({
      command: "npx",
      args: ["ledgerlink-mcp"],
      env: {
        QB_CLIENT_ID: config.QB_CLIENT_ID,
        QB_CLIENT_SECRET: config.QB_CLIENT_SECRET,
        QB_ENVIRONMENT: config.QB_ENVIRONMENT || "sandbox"
      }
    })
```

### LobeHub

1. Fork the LobeHub MCP plugins repository
2. Add your server entry following their template
3. Submit a PR

### GitHub MCP Registry

GitHub now has an MCP registry. Add the `mcp-server` topic to your repo and ensure your README follows their format.

---

# Part 5: After QuickBooks — Xero Port

## Architecture for Multi-Platform

The key insight: **separate MCP tool definitions from accounting API implementations.**

```
src/
├── tools/           # MCP tools — SAME for both platforms
│   └── invoice-tools.ts   # Calls AccountingClient interface
├── interfaces/
│   └── accounting-client.ts  # Abstract interface
├── quickbooks/      # QuickBooks implementation
│   └── qb-client.ts        # Implements AccountingClient
├── xero/            # Xero implementation
│   └── xero-client.ts      # Implements AccountingClient
```

Define an `AccountingClient` interface:

```typescript
interface AccountingClient {
  listInvoices(options: ListInvoicesOptions): Promise<InvoiceSummary[]>;
  createInvoice(data: CreateInvoiceData): Promise<Invoice>;
  getInvoice(id: string): Promise<Invoice>;
  // ... etc
}
```

Then `QuickBooksClient` and `XeroClient` both implement this interface. The MCP tools don't know which accounting system they're talking to.

## Key Differences: QuickBooks vs Xero

| Aspect | QuickBooks | Xero |
|--------|-----------|------|
| **Auth** | OAuth 2.0 (1h access, 100d refresh) | OAuth 2.0 (30min access, 60d refresh) |
| **API style** | REST + SQL-like queries | Pure REST |
| **Base URL** | `quickbooks.api.intuit.com/v3/company/{realmId}` | `api.xero.com/api.xro/2.0` |
| **Tenant ID** | `realmId` in URL path | `xero-tenant-id` header |
| **Query language** | Intuit SQL-like (`SELECT * FROM Invoice WHERE...`) | URL query params + `where` filter |
| **Rate limits** | 500/min per company | 60/min per tenant (much stricter!) |
| **Pagination** | `MAXRESULTS` + `STARTPOSITION` | `page` parameter |
| **Invoice status** | Balance-based (Balance > 0 = unpaid) | Explicit status field (DRAFT, SUBMITTED, AUTHORISED, PAID, VOIDED) |
| **Line items** | Flexible — can be item-based or description-only | Must reference AccountCode |
| **Reports** | Built-in report endpoints | Separate report endpoints, different structure |
| **Sandbox** | Free sandbox company with sample data | Demo company (read-only) + paid dev account for write |
| **Node SDK** | `intuit-oauth` (official) | `xero-node` (official, well-maintained) |

## Estimated Effort to Port

| Component | Effort | Notes |
|-----------|--------|-------|
| Auth/OAuth | 2-3 hours | Different endpoints, shorter token life |
| API client | 3-4 hours | Different URL structure, headers, query style |
| Entity mappings | 6-8 hours | Map Xero's entity structure to shared interface |
| Report formatting | 3-4 hours | Different report response structure |
| Rate limiting | 1-2 hours | Much stricter — needs more sophisticated throttling |
| Testing | 4-6 hours | New sandbox, different test data |
| **Total** | **~20-25 hours** | ~3-4 days of focused work |

The refactoring to the abstract interface (if not done upfront) adds another 4-6 hours. **Recommendation:** Build the interface from the start, even if you only implement QuickBooks first. It's much easier to add Xero later if the abstraction exists.

---

## Quick Reference: QB API Endpoints

| Entity | Create | Read | Update | Delete | Query |
|--------|--------|------|--------|--------|-------|
| Invoice | POST /invoice | GET /invoice/{id} | POST /invoice | POST /invoice?operation=delete | GET /query?query=SELECT * FROM Invoice |
| Customer | POST /customer | GET /customer/{id} | POST /customer | — | GET /query?query=SELECT * FROM Customer |
| Bill | POST /bill | GET /bill/{id} | POST /bill | POST /bill?operation=delete | GET /query?query=SELECT * FROM Bill |
| Payment | POST /payment | GET /payment/{id} | POST /payment | POST /payment?operation=delete | GET /query?query=SELECT * FROM Payment |
| Purchase | POST /purchase | GET /purchase/{id} | POST /purchase | POST /purchase?operation=delete | GET /query?query=SELECT * FROM Purchase |
| Vendor | POST /vendor | GET /vendor/{id} | POST /vendor | — | GET /query?query=SELECT * FROM Vendor |
| Item | POST /item | GET /item/{id} | POST /item | — | GET /query?query=SELECT * FROM Item |
| Account | POST /account | GET /account/{id} | POST /account | — | GET /query?query=SELECT * FROM Account |
| Company | — | GET /companyinfo/{realmId} | — | — | — |

**All paths prefixed with:** `/v3/company/{realmId}`

**Reports (GET only):**
- `/reports/ProfitAndLoss?start_date=X&end_date=Y`
- `/reports/BalanceSheet`
- `/reports/CashFlow?start_date=X&end_date=Y`
- `/reports/AgedReceivables`
- `/reports/AgedPayables`

---

*This spec was researched and written on 2026-02-17. Check the MCP SDK docs and QuickBooks API docs for any updates before building.*

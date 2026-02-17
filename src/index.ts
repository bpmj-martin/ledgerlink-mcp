import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { QuickBooksClient } from './quickbooks/client.js';
import { registerInvoiceTools } from './tools/invoice-tools.js';
import { registerCustomerTools } from './tools/customer-tools.js';
import { registerBillTools } from './tools/bill-tools.js';
import { registerPaymentTools } from './tools/payment-tools.js';
import { registerExpenseTools } from './tools/expense-tools.js';
import { registerReportTools } from './tools/report-tools.js';
import { registerAccountTools } from './tools/account-tools.js';
import { registerVendorTools } from './tools/vendor-tools.js';
import { registerItemTools } from './tools/item-tools.js';
import { registerCompanyTools } from './tools/company-tools.js';
import { registerResources } from './resources/index.js';

const server = new McpServer({
  name: 'ledgerlink-mcp',
  version: '0.1.0',
});

// Initialize QuickBooks client — reads tokens from ~/.ledgerlink/
let client: QuickBooksClient;
try {
  client = new QuickBooksClient();
} catch (error: any) {
  console.error(`Auth error: ${error.message}`);
  console.error(
    'Run: QB_CLIENT_ID=xxx QB_CLIENT_SECRET=xxx npx tsx bin/cli.ts auth',
  );
  process.exit(1);
}

// Register all tool groups
registerInvoiceTools(server, client);
registerCustomerTools(server, client);
registerBillTools(server, client);
registerPaymentTools(server, client);
registerExpenseTools(server, client);
registerReportTools(server, client);
registerAccountTools(server, client);
registerVendorTools(server, client);
registerItemTools(server, client);
registerCompanyTools(server, client);

// Register read-only resources
registerResources(server, client);

// stdout = MCP protocol, stderr = logs
const transport = new StdioServerTransport();
await server.connect(transport);
console.error('LedgerLink MCP server started — 30 tools registered');

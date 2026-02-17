import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { QuickBooksClient } from '../quickbooks/client.js';
import { listAccounts } from '../quickbooks/accounts.js';
import { listCustomers } from '../quickbooks/customers.js';
import { listVendors } from '../quickbooks/vendors.js';
import { listItems } from '../quickbooks/items.js';
import { getCompanyInfo } from '../quickbooks/company.js';

/**
 * MCP Resources give the AI read-only context without explicit tool calls.
 * The AI can reference these to understand the user's QB setup.
 */
export function registerResources(
  server: McpServer,
  client: QuickBooksClient,
) {
  server.resource('company-info', 'quickbooks://company/info', async () => {
    const info = await getCompanyInfo(client);
    return {
      contents: [
        {
          uri: 'quickbooks://company/info',
          mimeType: 'application/json',
          text: JSON.stringify(info, null, 2),
        },
      ],
    };
  });

  server.resource(
    'accounts-list',
    'quickbooks://accounts/list',
    async () => {
      const accounts = await listAccounts(client);
      return {
        contents: [
          {
            uri: 'quickbooks://accounts/list',
            mimeType: 'application/json',
            text: JSON.stringify(accounts, null, 2),
          },
        ],
      };
    },
  );

  server.resource(
    'customers-list',
    'quickbooks://customers/list',
    async () => {
      const customers = await listCustomers(client);
      return {
        contents: [
          {
            uri: 'quickbooks://customers/list',
            mimeType: 'application/json',
            text: JSON.stringify(customers, null, 2),
          },
        ],
      };
    },
  );

  server.resource(
    'vendors-list',
    'quickbooks://vendors/list',
    async () => {
      const vendors = await listVendors(client);
      return {
        contents: [
          {
            uri: 'quickbooks://vendors/list',
            mimeType: 'application/json',
            text: JSON.stringify(vendors, null, 2),
          },
        ],
      };
    },
  );

  server.resource('items-list', 'quickbooks://items/list', async () => {
    const items = await listItems(client);
    return {
      contents: [
        {
          uri: 'quickbooks://items/list',
          mimeType: 'application/json',
          text: JSON.stringify(items, null, 2),
        },
      ],
    };
  });
}

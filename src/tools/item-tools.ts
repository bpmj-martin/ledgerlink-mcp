import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { QuickBooksClient } from '../quickbooks/client.js';
import { listItems, getItem, createItem } from '../quickbooks/items.js';
import { formatCurrency } from '../utils/formatters.js';

export function registerItemTools(
  server: McpServer,
  client: QuickBooksClient,
) {
  server.tool(
    'list_items',
    'List products and services from QuickBooks. Search by name, filter by type.',
    {
      search: z
        .string()
        .optional()
        .describe('Search by item name (partial match)'),
      type: z
        .enum(['Service', 'Inventory', 'NonInventory'])
        .optional()
        .describe('Filter by item type'),
      active: z
        .boolean()
        .optional()
        .describe('Filter active (true) or inactive (false) items'),
    },
    async (params) => {
      try {
        const items = await listItems(client, params);

        if (items.length === 0) {
          return {
            content: [
              { type: 'text' as const, text: 'No items found.' },
            ],
          };
        }

        const summary = items
          .map(
            (item) =>
              `ID: ${item.id} | ${item.name} | ${item.type} | ${item.unitPrice !== undefined ? formatCurrency(item.unitPrice) : 'no price'}`,
          )
          .join('\n');

        return {
          content: [
            {
              type: 'text' as const,
              text: `Found ${items.length} items:\n\n${summary}`,
            },
          ],
        };
      } catch (error: any) {
        return {
          content: [{ type: 'text' as const, text: `Error: ${error.message}` }],
          isError: true,
        };
      }
    },
  );

  server.tool(
    'get_item',
    'Get full details of a specific product or service by ID.',
    { item_id: z.string().describe('QuickBooks Item ID') },
    async ({ item_id }) => {
      try {
        const item = await getItem(client, item_id);
        return {
          content: [
            { type: 'text' as const, text: JSON.stringify(item, null, 2) },
          ],
        };
      } catch (error: any) {
        return {
          content: [{ type: 'text' as const, text: `Error: ${error.message}` }],
          isError: true,
        };
      }
    },
  );

  server.tool(
    'create_item',
    'Create a new product or service in QuickBooks.',
    {
      name: z.string().describe('Item name'),
      type: z
        .enum(['Service', 'Inventory', 'NonInventory'])
        .describe('Item type'),
      unit_price: z.number().optional().describe('Sales price'),
      income_account_id: z
        .string()
        .describe('Income account ID for sales revenue'),
      description: z.string().optional().describe('Sales description'),
    },
    async (params) => {
      try {
        const item = await createItem(client, {
          name: params.name,
          type: params.type,
          unitPrice: params.unit_price,
          incomeAccountId: params.income_account_id,
          description: params.description,
        });

        return {
          content: [
            {
              type: 'text' as const,
              text: `Item created!\nID: ${item.Id}\nName: ${item.Name}\nType: ${item.Type}`,
            },
          ],
        };
      } catch (error: any) {
        return {
          content: [
            {
              type: 'text' as const,
              text: `Error creating item: ${error.message}`,
            },
          ],
          isError: true,
        };
      }
    },
  );
}

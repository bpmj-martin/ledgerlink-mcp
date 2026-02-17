import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { QuickBooksClient } from '../quickbooks/client.js';
import {
  listVendors,
  getVendor,
  createVendor,
} from '../quickbooks/vendors.js';
import { formatCurrency } from '../utils/formatters.js';

export function registerVendorTools(
  server: McpServer,
  client: QuickBooksClient,
) {
  server.tool(
    'list_vendors',
    'List vendors from QuickBooks. Search by name, filter active/inactive.',
    {
      search: z
        .string()
        .optional()
        .describe('Search by vendor name (partial match)'),
      active: z
        .boolean()
        .optional()
        .describe('Filter active (true) or inactive (false) vendors'),
      limit: z.number().optional().describe('Max results (default 100)'),
    },
    async (params) => {
      try {
        const vendors = await listVendors(client, params);

        if (vendors.length === 0) {
          return {
            content: [
              { type: 'text' as const, text: 'No vendors found.' },
            ],
          };
        }

        const summary = vendors
          .map(
            (v) =>
              `ID: ${v.id} | ${v.displayName} | ${v.email || 'no email'} | Balance: ${formatCurrency(v.balance)}`,
          )
          .join('\n');

        return {
          content: [
            {
              type: 'text' as const,
              text: `Found ${vendors.length} vendors:\n\n${summary}`,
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
    'get_vendor',
    'Get full details of a specific vendor by ID.',
    { vendor_id: z.string().describe('QuickBooks Vendor ID') },
    async ({ vendor_id }) => {
      try {
        const vendor = await getVendor(client, vendor_id);
        return {
          content: [
            { type: 'text' as const, text: JSON.stringify(vendor, null, 2) },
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
    'create_vendor',
    'Create a new vendor in QuickBooks.',
    {
      display_name: z.string().describe('Vendor display name'),
      email: z.string().optional().describe('Email'),
      phone: z.string().optional().describe('Phone'),
      company_name: z.string().optional().describe('Company name'),
    },
    async (params) => {
      try {
        const vendor = await createVendor(client, {
          displayName: params.display_name,
          email: params.email,
          phone: params.phone,
          companyName: params.company_name,
        });

        return {
          content: [
            {
              type: 'text' as const,
              text: `Vendor created!\nID: ${vendor.Id}\nName: ${vendor.DisplayName}`,
            },
          ],
        };
      } catch (error: any) {
        return {
          content: [
            {
              type: 'text' as const,
              text: `Error creating vendor: ${error.message}`,
            },
          ],
          isError: true,
        };
      }
    },
  );
}

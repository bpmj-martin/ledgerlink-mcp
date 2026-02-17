import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { QuickBooksClient } from '../quickbooks/client.js';
import {
  listCustomers,
  getCustomer,
  createCustomer,
  updateCustomer,
} from '../quickbooks/customers.js';
import { formatCurrency } from '../utils/formatters.js';

export function registerCustomerTools(
  server: McpServer,
  client: QuickBooksClient,
) {
  server.tool(
    'list_customers',
    'List customers from QuickBooks. Search by name, filter active/inactive.',
    {
      search: z
        .string()
        .optional()
        .describe('Search by customer name (partial match)'),
      active: z
        .boolean()
        .optional()
        .describe('Filter active (true) or inactive (false) customers'),
      limit: z.number().optional().describe('Max results (default 100)'),
    },
    async (params) => {
      try {
        const customers = await listCustomers(client, params);

        if (customers.length === 0) {
          return {
            content: [
              { type: 'text' as const, text: 'No customers found.' },
            ],
          };
        }

        const summary = customers
          .map(
            (c) =>
              `ID: ${c.id} | ${c.displayName} | ${c.email || 'no email'} | Balance: ${formatCurrency(c.balance)}`,
          )
          .join('\n');

        return {
          content: [
            {
              type: 'text' as const,
              text: `Found ${customers.length} customers:\n\n${summary}`,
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
    'get_customer',
    'Get full details of a specific QuickBooks customer by ID.',
    { customer_id: z.string().describe('QuickBooks Customer ID') },
    async ({ customer_id }) => {
      try {
        const customer = await getCustomer(client, customer_id);
        return {
          content: [
            { type: 'text' as const, text: JSON.stringify(customer, null, 2) },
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
    'create_customer',
    'Create a new customer in QuickBooks.',
    {
      display_name: z.string().describe('Customer display name'),
      email: z.string().optional().describe('Primary email'),
      phone: z.string().optional().describe('Primary phone'),
      company_name: z.string().optional().describe('Company name'),
      billing_address: z
        .object({
          line1: z.string().optional(),
          city: z.string().optional(),
          state: z.string().optional(),
          zip: z.string().optional(),
          country: z.string().optional(),
        })
        .optional()
        .describe('Billing address'),
    },
    async (params) => {
      try {
        const customer = await createCustomer(client, {
          displayName: params.display_name,
          email: params.email,
          phone: params.phone,
          companyName: params.company_name,
          billingAddress: params.billing_address,
        });

        return {
          content: [
            {
              type: 'text' as const,
              text: `Customer created!\nID: ${customer.Id}\nName: ${customer.DisplayName}`,
            },
          ],
        };
      } catch (error: any) {
        return {
          content: [
            {
              type: 'text' as const,
              text: `Error creating customer: ${error.message}`,
            },
          ],
          isError: true,
        };
      }
    },
  );

  server.tool(
    'update_customer',
    'Update an existing QuickBooks customer.',
    {
      customer_id: z.string().describe('QuickBooks Customer ID'),
      display_name: z.string().optional().describe('New display name'),
      email: z.string().optional().describe('New email'),
      phone: z.string().optional().describe('New phone'),
      company_name: z.string().optional().describe('New company name'),
    },
    async (params) => {
      try {
        const customer = await updateCustomer(client, params.customer_id, {
          displayName: params.display_name,
          email: params.email,
          phone: params.phone,
          companyName: params.company_name,
        });

        return {
          content: [
            {
              type: 'text' as const,
              text: `Customer updated!\nID: ${customer.Id}\nName: ${customer.DisplayName}`,
            },
          ],
        };
      } catch (error: any) {
        return {
          content: [
            {
              type: 'text' as const,
              text: `Error updating customer: ${error.message}`,
            },
          ],
          isError: true,
        };
      }
    },
  );
}

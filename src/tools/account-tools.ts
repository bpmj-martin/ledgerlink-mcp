import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { QuickBooksClient } from '../quickbooks/client.js';
import {
  listAccounts,
  getAccount,
  createAccount,
} from '../quickbooks/accounts.js';
import { formatCurrency } from '../utils/formatters.js';

export function registerAccountTools(
  server: McpServer,
  client: QuickBooksClient,
) {
  server.tool(
    'list_accounts',
    'List accounts from the Chart of Accounts. Filter by type (Bank, Expense, Income, etc.).',
    {
      account_type: z
        .string()
        .optional()
        .describe(
          'Filter by account type: Bank, Expense, Income, CreditCard, Other Current Asset, etc.',
        ),
      active: z
        .boolean()
        .optional()
        .describe('Filter active (true) or inactive (false) accounts'),
    },
    async (params) => {
      try {
        const accounts = await listAccounts(client, {
          accountType: params.account_type,
          active: params.active,
        });

        if (accounts.length === 0) {
          return {
            content: [
              { type: 'text' as const, text: 'No accounts found.' },
            ],
          };
        }

        const summary = accounts
          .map(
            (a) =>
              `ID: ${a.id} | ${a.name} | ${a.accountType}${a.accountSubType ? ` (${a.accountSubType})` : ''} | Balance: ${formatCurrency(a.currentBalance)}`,
          )
          .join('\n');

        return {
          content: [
            {
              type: 'text' as const,
              text: `Found ${accounts.length} accounts:\n\n${summary}`,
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
    'get_account',
    'Get full details of a specific account by ID.',
    { account_id: z.string().describe('QuickBooks Account ID') },
    async ({ account_id }) => {
      try {
        const account = await getAccount(client, account_id);
        return {
          content: [
            { type: 'text' as const, text: JSON.stringify(account, null, 2) },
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
    'create_account',
    'Create a new account in the Chart of Accounts.',
    {
      name: z.string().describe('Account name'),
      account_type: z
        .string()
        .describe(
          'Account type: Bank, Expense, Income, CreditCard, Other Current Asset, etc.',
        ),
      account_sub_type: z
        .string()
        .optional()
        .describe('Account sub-type'),
      description: z.string().optional().describe('Account description'),
    },
    async (params) => {
      try {
        const account = await createAccount(client, {
          name: params.name,
          accountType: params.account_type,
          accountSubType: params.account_sub_type,
          description: params.description,
        });

        return {
          content: [
            {
              type: 'text' as const,
              text: `Account created!\nID: ${account.Id}\nName: ${account.Name}\nType: ${account.AccountType}`,
            },
          ],
        };
      } catch (error: any) {
        return {
          content: [
            {
              type: 'text' as const,
              text: `Error creating account: ${error.message}`,
            },
          ],
          isError: true,
        };
      }
    },
  );
}

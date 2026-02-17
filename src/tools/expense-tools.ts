import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { QuickBooksClient } from '../quickbooks/client.js';
import {
  listExpenses,
  getExpense,
  createExpense,
} from '../quickbooks/expenses.js';
import { formatCurrency } from '../utils/formatters.js';

export function registerExpenseTools(
  server: McpServer,
  client: QuickBooksClient,
) {
  server.tool(
    'list_expenses',
    'List expenses (purchases) from QuickBooks. Filter by date range or vendor.',
    {
      date_from: z
        .string()
        .optional()
        .describe('Start date (YYYY-MM-DD)'),
      date_to: z.string().optional().describe('End date (YYYY-MM-DD)'),
      vendor_name: z
        .string()
        .optional()
        .describe('Filter by vendor name (partial match)'),
      limit: z.number().optional().describe('Max results (default 100)'),
    },
    async (params) => {
      try {
        const expenses = await listExpenses(client, {
          dateFrom: params.date_from,
          dateTo: params.date_to,
          vendorName: params.vendor_name,
          limit: params.limit,
        });

        if (expenses.length === 0) {
          return {
            content: [
              { type: 'text' as const, text: 'No expenses found.' },
            ],
          };
        }

        const summary = expenses
          .map(
            (e) =>
              `ID: ${e.id} | ${e.vendorName || 'N/A'} | ${formatCurrency(e.totalAmount)} | ${e.paymentType} | ${e.txnDate}`,
          )
          .join('\n');

        const total = expenses.reduce((sum, e) => sum + e.totalAmount, 0);

        return {
          content: [
            {
              type: 'text' as const,
              text: `Found ${expenses.length} expenses:\n\n${summary}\n\nTotal: ${formatCurrency(total)}`,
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
    'get_expense',
    'Get full details of a specific expense (purchase) by ID.',
    { expense_id: z.string().describe('QuickBooks Purchase ID') },
    async ({ expense_id }) => {
      try {
        const expense = await getExpense(client, expense_id);
        return {
          content: [
            { type: 'text' as const, text: JSON.stringify(expense, null, 2) },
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
    'create_expense',
    'Create a new expense (purchase) in QuickBooks.',
    {
      account_id: z
        .string()
        .describe('Bank or credit card account ID to pay from'),
      payment_type: z
        .enum(['Cash', 'Check', 'CreditCard'])
        .describe('Payment type'),
      line_items: z
        .array(
          z.object({
            amount: z.number().describe('Line amount'),
            account_id: z.string().describe('Expense account ID'),
            description: z.string().optional().describe('Line description'),
          }),
        )
        .describe('Expense line items'),
      vendor_id: z.string().optional().describe('Vendor ID'),
      date: z
        .string()
        .optional()
        .describe('Transaction date (YYYY-MM-DD)'),
      memo: z.string().optional().describe('Private memo'),
    },
    async (params) => {
      try {
        const expense = await createExpense(client, {
          accountId: params.account_id,
          paymentType: params.payment_type,
          lineItems: params.line_items.map((li) => ({
            amount: li.amount,
            accountId: li.account_id,
            description: li.description,
          })),
          vendorId: params.vendor_id,
          date: params.date,
          memo: params.memo,
        });

        return {
          content: [
            {
              type: 'text' as const,
              text: `Expense created!\nID: ${expense.Id}\nTotal: ${formatCurrency(expense.TotalAmt)}\nType: ${expense.PaymentType}`,
            },
          ],
        };
      } catch (error: any) {
        return {
          content: [
            {
              type: 'text' as const,
              text: `Error creating expense: ${error.message}`,
            },
          ],
          isError: true,
        };
      }
    },
  );
}

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { QuickBooksClient } from '../quickbooks/client.js';
import { listBills, getBill, createBill } from '../quickbooks/bills.js';
import { formatCurrency } from '../utils/formatters.js';

export function registerBillTools(
  server: McpServer,
  client: QuickBooksClient,
) {
  server.tool(
    'list_bills',
    'List bills (accounts payable) from QuickBooks. Filter by status, vendor, or due date.',
    {
      status: z
        .enum(['Unpaid', 'Paid', 'Overdue'])
        .optional()
        .describe('Filter by payment status'),
      vendor_name: z
        .string()
        .optional()
        .describe('Filter by vendor name (partial match)'),
      due_before: z
        .string()
        .optional()
        .describe('Show bills due before this date (YYYY-MM-DD)'),
      limit: z.number().optional().describe('Max results (default 100)'),
    },
    async (params) => {
      try {
        const bills = await listBills(client, {
          status: params.status,
          vendorName: params.vendor_name,
          dueBefore: params.due_before,
          limit: params.limit,
        });

        if (bills.length === 0) {
          return {
            content: [
              { type: 'text' as const, text: 'No bills found matching your criteria.' },
            ],
          };
        }

        const summary = bills
          .map(
            (b) =>
              `ID: ${b.id} | ${b.vendorName} | ${formatCurrency(b.totalAmount)} | Balance: ${formatCurrency(b.balance)} | Due: ${b.dueDate}`,
          )
          .join('\n');

        const totalBalance = bills.reduce((sum, b) => sum + b.balance, 0);

        return {
          content: [
            {
              type: 'text' as const,
              text: `Found ${bills.length} bills:\n\n${summary}\n\nTotal outstanding: ${formatCurrency(totalBalance)}`,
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
    'get_bill',
    'Get full details of a specific QuickBooks bill by ID.',
    { bill_id: z.string().describe('QuickBooks Bill ID') },
    async ({ bill_id }) => {
      try {
        const bill = await getBill(client, bill_id);
        return {
          content: [
            { type: 'text' as const, text: JSON.stringify(bill, null, 2) },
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
    'create_bill',
    'Create a new bill (accounts payable) in QuickBooks.',
    {
      vendor_id: z.string().describe('QuickBooks Vendor ID'),
      line_items: z
        .array(
          z.object({
            amount: z.number().describe('Line amount'),
            account_id: z.string().describe('Expense account ID'),
            description: z.string().optional().describe('Line description'),
          }),
        )
        .describe('Bill line items'),
      due_date: z
        .string()
        .optional()
        .describe('Due date (YYYY-MM-DD)'),
      memo: z.string().optional().describe('Private memo'),
    },
    async (params) => {
      try {
        const bill = await createBill(client, {
          vendorId: params.vendor_id,
          lineItems: params.line_items.map((li) => ({
            amount: li.amount,
            accountId: li.account_id,
            description: li.description,
          })),
          dueDate: params.due_date,
          memo: params.memo,
        });

        return {
          content: [
            {
              type: 'text' as const,
              text: `Bill created!\nID: ${bill.Id}\nVendor: ${bill.VendorRef.name}\nTotal: ${formatCurrency(bill.TotalAmt)}`,
            },
          ],
        };
      } catch (error: any) {
        return {
          content: [
            {
              type: 'text' as const,
              text: `Error creating bill: ${error.message}`,
            },
          ],
          isError: true,
        };
      }
    },
  );
}

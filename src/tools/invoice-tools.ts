import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { QuickBooksClient } from '../quickbooks/client.js';
import {
  listInvoices,
  getInvoice,
  createInvoice,
  sendInvoice,
  voidInvoice,
} from '../quickbooks/invoices.js';
import { formatCurrency } from '../utils/formatters.js';

export function registerInvoiceTools(
  server: McpServer,
  client: QuickBooksClient,
) {
  server.tool(
    'list_invoices',
    'List invoices from QuickBooks. Filter by status, customer, or date range.',
    {
      status: z
        .enum(['Unpaid', 'Paid', 'Overdue'])
        .optional()
        .describe('Filter by payment status'),
      customer_name: z
        .string()
        .optional()
        .describe('Filter by customer name (partial match)'),
      date_from: z
        .string()
        .optional()
        .describe('Start date (YYYY-MM-DD)'),
      date_to: z.string().optional().describe('End date (YYYY-MM-DD)'),
      limit: z.number().optional().describe('Max results (default 100)'),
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
          return {
            content: [
              {
                type: 'text' as const,
                text: 'No invoices found matching your criteria.',
              },
            ],
          };
        }

        const summary = invoices
          .map(
            (inv) =>
              `#${inv.docNumber} | ${inv.customerName} | ${formatCurrency(inv.totalAmount)} | Balance: ${formatCurrency(inv.balance)} | Due: ${inv.dueDate}`,
          )
          .join('\n');

        const total = invoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
        const totalBalance = invoices.reduce(
          (sum, inv) => sum + inv.balance,
          0,
        );

        return {
          content: [
            {
              type: 'text' as const,
              text: `Found ${invoices.length} invoices:\n\n${summary}\n\nTotal: ${formatCurrency(total)} | Outstanding: ${formatCurrency(totalBalance)}`,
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
    'get_invoice',
    'Get full details of a specific QuickBooks invoice by ID.',
    { invoice_id: z.string().describe('QuickBooks Invoice ID') },
    async ({ invoice_id }) => {
      try {
        const invoice = await getInvoice(client, invoice_id);
        return {
          content: [
            { type: 'text' as const, text: JSON.stringify(invoice, null, 2) },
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
    'create_invoice',
    'Create a new invoice in QuickBooks.',
    {
      customer_id: z.string().describe('QuickBooks Customer ID'),
      line_items: z
        .array(
          z.object({
            description: z.string().describe('Line item description'),
            amount: z.number().describe('Unit price'),
            quantity: z
              .number()
              .optional()
              .describe('Quantity (default 1)'),
            item_id: z
              .string()
              .optional()
              .describe('QuickBooks Item ID (optional)'),
          }),
        )
        .describe('Invoice line items'),
      due_date: z
        .string()
        .optional()
        .describe('Due date (YYYY-MM-DD)'),
      memo: z.string().optional().describe('Customer memo'),
    },
    async (params) => {
      try {
        const invoice = await createInvoice(client, {
          customerId: params.customer_id,
          lineItems: params.line_items.map((li) => ({
            description: li.description,
            amount: li.amount,
            quantity: li.quantity,
            itemId: li.item_id,
          })),
          dueDate: params.due_date,
          memo: params.memo,
        });

        return {
          content: [
            {
              type: 'text' as const,
              text: `Invoice #${invoice.DocNumber} created!\nID: ${invoice.Id}\nTotal: ${formatCurrency(invoice.TotalAmt)}\nCustomer: ${invoice.CustomerRef.name}`,
            },
          ],
        };
      } catch (error: any) {
        return {
          content: [
            {
              type: 'text' as const,
              text: `Error creating invoice: ${error.message}`,
            },
          ],
          isError: true,
        };
      }
    },
  );

  server.tool(
    'send_invoice',
    'Email an invoice to the customer.',
    {
      invoice_id: z.string().describe('QuickBooks Invoice ID'),
      email: z
        .string()
        .optional()
        .describe('Override recipient email address'),
    },
    async ({ invoice_id, email }) => {
      try {
        const invoice = await sendInvoice(client, invoice_id, email);
        return {
          content: [
            {
              type: 'text' as const,
              text: `Invoice #${invoice.DocNumber} sent to ${invoice.BillEmail?.Address || 'customer'}`,
            },
          ],
        };
      } catch (error: any) {
        return {
          content: [
            {
              type: 'text' as const,
              text: `Error sending invoice: ${error.message}`,
            },
          ],
          isError: true,
        };
      }
    },
  );

  server.tool(
    'void_invoice',
    'Void an invoice. This cannot be undone.',
    { invoice_id: z.string().describe('QuickBooks Invoice ID to void') },
    async ({ invoice_id }) => {
      try {
        const invoice = await voidInvoice(client, invoice_id);
        return {
          content: [
            {
              type: 'text' as const,
              text: `Invoice #${invoice.DocNumber} has been voided.`,
            },
          ],
        };
      } catch (error: any) {
        return {
          content: [
            {
              type: 'text' as const,
              text: `Error voiding invoice: ${error.message}`,
            },
          ],
          isError: true,
        };
      }
    },
  );
}

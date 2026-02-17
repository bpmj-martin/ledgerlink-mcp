import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { QuickBooksClient } from '../quickbooks/client.js';
import { listPayments, recordPayment } from '../quickbooks/payments.js';
import { formatCurrency } from '../utils/formatters.js';

export function registerPaymentTools(
  server: McpServer,
  client: QuickBooksClient,
) {
  server.tool(
    'list_payments',
    'List received payments from QuickBooks. Filter by date range or customer.',
    {
      date_from: z
        .string()
        .optional()
        .describe('Start date (YYYY-MM-DD)'),
      date_to: z.string().optional().describe('End date (YYYY-MM-DD)'),
      customer_name: z
        .string()
        .optional()
        .describe('Filter by customer name (partial match)'),
      limit: z.number().optional().describe('Max results (default 100)'),
    },
    async (params) => {
      try {
        const payments = await listPayments(client, {
          dateFrom: params.date_from,
          dateTo: params.date_to,
          customerName: params.customer_name,
          limit: params.limit,
        });

        if (payments.length === 0) {
          return {
            content: [
              { type: 'text' as const, text: 'No payments found.' },
            ],
          };
        }

        const summary = payments
          .map(
            (p) =>
              `ID: ${p.id} | ${p.customerName} | ${formatCurrency(p.totalAmount)} | Date: ${p.txnDate} | Method: ${p.paymentMethod || 'N/A'}`,
          )
          .join('\n');

        const total = payments.reduce((sum, p) => sum + p.totalAmount, 0);

        return {
          content: [
            {
              type: 'text' as const,
              text: `Found ${payments.length} payments:\n\n${summary}\n\nTotal received: ${formatCurrency(total)}`,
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
    'record_payment',
    'Record a payment received from a customer. Optionally apply to a specific invoice.',
    {
      customer_id: z.string().describe('QuickBooks Customer ID'),
      amount: z.number().describe('Payment amount'),
      invoice_id: z
        .string()
        .optional()
        .describe('Invoice ID to apply payment to'),
      payment_method: z
        .string()
        .optional()
        .describe('Payment method (Check, CreditCard, Cash, etc.)'),
      date: z
        .string()
        .optional()
        .describe('Payment date (YYYY-MM-DD, defaults to today)'),
      memo: z.string().optional().describe('Private memo'),
    },
    async (params) => {
      try {
        const payment = await recordPayment(client, {
          customerId: params.customer_id,
          amount: params.amount,
          invoiceId: params.invoice_id,
          paymentMethod: params.payment_method,
          date: params.date,
          memo: params.memo,
        });

        return {
          content: [
            {
              type: 'text' as const,
              text: `Payment recorded!\nID: ${payment.Id}\nAmount: ${formatCurrency(payment.TotalAmt)}\nCustomer: ${payment.CustomerRef.name}`,
            },
          ],
        };
      } catch (error: any) {
        return {
          content: [
            {
              type: 'text' as const,
              text: `Error recording payment: ${error.message}`,
            },
          ],
          isError: true,
        };
      }
    },
  );
}

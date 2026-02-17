import { QuickBooksClient } from './client.js';
import { buildQuery, sanitizeQueryValue } from '../utils/query-builder.js';
import type { InvoiceSummary } from './types.js';

export async function listInvoices(
  client: QuickBooksClient,
  options: {
    status?: string;
    customerName?: string;
    dateFrom?: string;
    dateTo?: string;
    limit?: number;
  } = {},
): Promise<InvoiceSummary[]> {
  const conditions: string[] = [];

  if (options.dateFrom) conditions.push(`TxnDate >= '${options.dateFrom}'`);
  if (options.dateTo) conditions.push(`TxnDate <= '${options.dateTo}'`);
  if (options.customerName) {
    conditions.push(
      `CustomerRef.name LIKE '%${sanitizeQueryValue(options.customerName)}%'`,
    );
  }

  const query = buildQuery('Invoice', conditions, options.limit || 100);
  const result = await client.query<any>(query);
  const invoices = result?.QueryResponse?.Invoice || [];

  // QB has no status field — we derive it from Balance and DueDate
  return invoices
    .filter((inv: any) => {
      if (!options.status) return true;
      const balance = inv.Balance || 0;
      switch (options.status) {
        case 'Paid':
          return balance === 0;
        case 'Unpaid':
          return balance > 0;
        case 'Overdue':
          return balance > 0 && new Date(inv.DueDate) < new Date();
        default:
          return true;
      }
    })
    .map((inv: any) => ({
      id: inv.Id,
      docNumber: inv.DocNumber || 'N/A',
      customerName: inv.CustomerRef?.name || 'Unknown',
      totalAmount: inv.TotalAmt,
      balance: inv.Balance,
      dueDate: inv.DueDate,
      txnDate: inv.TxnDate,
      emailStatus: inv.EmailStatus || 'N/A',
    }));
}

export async function getInvoice(client: QuickBooksClient, invoiceId: string) {
  const result = await client.request<any>('GET', `/invoice/${invoiceId}`);
  return result.Invoice;
}

export async function createInvoice(
  client: QuickBooksClient,
  data: {
    customerId: string;
    lineItems: Array<{
      description: string;
      amount: number;
      quantity?: number;
      itemId?: string;
    }>;
    dueDate?: string;
    memo?: string;
  },
) {
  const lines = data.lineItems.map((item, i) => ({
    LineNum: i + 1,
    Amount: item.amount * (item.quantity || 1),
    DetailType: 'SalesItemLineDetail',
    Description: item.description,
    SalesItemLineDetail: {
      ...(item.itemId ? { ItemRef: { value: item.itemId } } : {}),
      Qty: item.quantity || 1,
      UnitPrice: item.amount,
    },
  }));

  const body: any = {
    CustomerRef: { value: data.customerId },
    Line: lines,
  };
  if (data.dueDate) body.DueDate = data.dueDate;
  if (data.memo) body.CustomerMemo = { value: data.memo };

  const result = await client.request<any>('POST', '/invoice', body);
  return result.Invoice;
}

export async function sendInvoice(
  client: QuickBooksClient,
  invoiceId: string,
  email?: string,
) {
  const path = email
    ? `/invoice/${invoiceId}/send?sendTo=${encodeURIComponent(email)}`
    : `/invoice/${invoiceId}/send`;
  const result = await client.request<any>('POST', path);
  return result.Invoice;
}

export async function voidInvoice(
  client: QuickBooksClient,
  invoiceId: string,
) {
  // Void requires the full object with SyncToken
  const invoice = await getInvoice(client, invoiceId);
  const result = await client.request<any>(
    'POST',
    '/invoice?operation=void',
    { Id: invoice.Id, SyncToken: invoice.SyncToken },
  );
  return result.Invoice;
}

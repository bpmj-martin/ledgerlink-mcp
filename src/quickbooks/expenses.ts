import { QuickBooksClient } from './client.js';
import { buildQuery, sanitizeQueryValue } from '../utils/query-builder.js';
import type { ExpenseSummary } from './types.js';

export async function listExpenses(
  client: QuickBooksClient,
  options: {
    dateFrom?: string;
    dateTo?: string;
    vendorName?: string;
    limit?: number;
  } = {},
): Promise<ExpenseSummary[]> {
  const conditions: string[] = [];

  if (options.dateFrom) conditions.push(`TxnDate >= '${options.dateFrom}'`);
  if (options.dateTo) conditions.push(`TxnDate <= '${options.dateTo}'`);
  // QB Purchase entity doesn't support VendorRef filter in query directly
  // We filter in code if vendorName is provided

  const query = buildQuery('Purchase', conditions, options.limit || 100);
  const result = await client.query<any>(query);
  const purchases = result?.QueryResponse?.Purchase || [];

  return purchases
    .filter((p: any) => {
      if (!options.vendorName) return true;
      const name = p.EntityRef?.name || '';
      return name.toLowerCase().includes(options.vendorName.toLowerCase());
    })
    .map((p: any) => ({
      id: p.Id,
      paymentType: p.PaymentType,
      totalAmount: p.TotalAmt,
      txnDate: p.TxnDate,
      accountName: p.AccountRef?.name,
      vendorName: p.EntityRef?.name,
      memo: p.PrivateNote,
    }));
}

export async function getExpense(
  client: QuickBooksClient,
  expenseId: string,
) {
  const result = await client.request<any>('GET', `/purchase/${expenseId}`);
  return result.Purchase;
}

export async function createExpense(
  client: QuickBooksClient,
  data: {
    accountId: string;
    paymentType: string;
    lineItems: Array<{
      amount: number;
      accountId: string;
      description?: string;
    }>;
    vendorId?: string;
    date?: string;
    memo?: string;
  },
) {
  const lines = data.lineItems.map((item, i) => ({
    LineNum: i + 1,
    Amount: item.amount,
    DetailType: 'AccountBasedExpenseLineDetail',
    Description: item.description,
    AccountBasedExpenseLineDetail: {
      AccountRef: { value: item.accountId },
    },
  }));

  const body: any = {
    AccountRef: { value: data.accountId },
    PaymentType: data.paymentType,
    Line: lines,
  };
  if (data.vendorId) body.EntityRef = { value: data.vendorId, type: 'Vendor' };
  if (data.date) body.TxnDate = data.date;
  if (data.memo) body.PrivateNote = data.memo;

  const result = await client.request<any>('POST', '/purchase', body);
  return result.Purchase;
}

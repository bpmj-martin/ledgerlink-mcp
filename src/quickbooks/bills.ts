import { QuickBooksClient } from './client.js';
import { buildQuery, sanitizeQueryValue } from '../utils/query-builder.js';
import type { BillSummary } from './types.js';

export async function listBills(
  client: QuickBooksClient,
  options: {
    status?: string;
    vendorName?: string;
    dueBefore?: string;
    limit?: number;
  } = {},
): Promise<BillSummary[]> {
  const conditions: string[] = [];

  if (options.vendorName) {
    conditions.push(
      `VendorRef.name LIKE '%${sanitizeQueryValue(options.vendorName)}%'`,
    );
  }
  if (options.dueBefore) {
    conditions.push(`DueDate <= '${options.dueBefore}'`);
  }

  const query = buildQuery('Bill', conditions, options.limit || 100);
  const result = await client.query<any>(query);
  const bills = result?.QueryResponse?.Bill || [];

  return bills
    .filter((bill: any) => {
      if (!options.status) return true;
      const balance = bill.Balance || 0;
      switch (options.status) {
        case 'Paid':
          return balance === 0;
        case 'Unpaid':
          return balance > 0;
        case 'Overdue':
          return balance > 0 && new Date(bill.DueDate) < new Date();
        default:
          return true;
      }
    })
    .map((bill: any) => ({
      id: bill.Id,
      vendorName: bill.VendorRef?.name || 'Unknown',
      totalAmount: bill.TotalAmt,
      balance: bill.Balance,
      dueDate: bill.DueDate,
      txnDate: bill.TxnDate,
    }));
}

export async function getBill(client: QuickBooksClient, billId: string) {
  const result = await client.request<any>('GET', `/bill/${billId}`);
  return result.Bill;
}

export async function createBill(
  client: QuickBooksClient,
  data: {
    vendorId: string;
    lineItems: Array<{
      amount: number;
      accountId: string;
      description?: string;
    }>;
    dueDate?: string;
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
    VendorRef: { value: data.vendorId },
    Line: lines,
  };
  if (data.dueDate) body.DueDate = data.dueDate;
  if (data.memo) body.PrivateNote = data.memo;

  const result = await client.request<any>('POST', '/bill', body);
  return result.Bill;
}

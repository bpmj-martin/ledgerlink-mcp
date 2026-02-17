import { QuickBooksClient } from './client.js';
import { buildQuery, sanitizeQueryValue } from '../utils/query-builder.js';
import type { PaymentSummary } from './types.js';

export async function listPayments(
  client: QuickBooksClient,
  options: {
    dateFrom?: string;
    dateTo?: string;
    customerName?: string;
    limit?: number;
  } = {},
): Promise<PaymentSummary[]> {
  const conditions: string[] = [];

  if (options.dateFrom) conditions.push(`TxnDate >= '${options.dateFrom}'`);
  if (options.dateTo) conditions.push(`TxnDate <= '${options.dateTo}'`);
  if (options.customerName) {
    conditions.push(
      `CustomerRef.name LIKE '%${sanitizeQueryValue(options.customerName)}%'`,
    );
  }

  const query = buildQuery('Payment', conditions, options.limit || 100);
  const result = await client.query<any>(query);

  return (result?.QueryResponse?.Payment || []).map((p: any) => ({
    id: p.Id,
    customerName: p.CustomerRef?.name || 'Unknown',
    totalAmount: p.TotalAmt,
    txnDate: p.TxnDate,
    paymentMethod: p.PaymentMethodRef?.name,
  }));
}

export async function getPayment(
  client: QuickBooksClient,
  paymentId: string,
) {
  const result = await client.request<any>('GET', `/payment/${paymentId}`);
  return result.Payment;
}

export async function recordPayment(
  client: QuickBooksClient,
  data: {
    customerId: string;
    amount: number;
    invoiceId?: string;
    paymentMethod?: string;
    date?: string;
    memo?: string;
  },
) {
  const body: any = {
    CustomerRef: { value: data.customerId },
    TotalAmt: data.amount,
  };

  if (data.invoiceId) {
    body.Line = [
      {
        Amount: data.amount,
        LinkedTxn: [{ TxnId: data.invoiceId, TxnType: 'Invoice' }],
      },
    ];
  }
  if (data.paymentMethod)
    body.PaymentMethodRef = { name: data.paymentMethod };
  if (data.date) body.TxnDate = data.date;
  if (data.memo) body.PrivateNote = data.memo;

  const result = await client.request<any>('POST', '/payment', body);
  return result.Payment;
}

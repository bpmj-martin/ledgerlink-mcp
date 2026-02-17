import { QuickBooksClient } from './client.js';

export async function getProfitAndLoss(
  client: QuickBooksClient,
  startDate: string,
  endDate: string,
  summarizeBy?: string,
) {
  const params = new URLSearchParams({
    start_date: startDate,
    end_date: endDate,
  });
  if (summarizeBy) params.set('summarize_column_by', summarizeBy);

  return client.request<any>('GET', `/reports/ProfitAndLoss?${params}`);
}

export async function getBalanceSheet(
  client: QuickBooksClient,
  asOfDate?: string,
) {
  const params = asOfDate ? `?as_of=${asOfDate}` : '';
  return client.request<any>('GET', `/reports/BalanceSheet${params}`);
}

export async function getCashFlow(
  client: QuickBooksClient,
  startDate: string,
  endDate: string,
) {
  const params = new URLSearchParams({
    start_date: startDate,
    end_date: endDate,
  });
  return client.request<any>('GET', `/reports/CashFlow?${params}`);
}

export async function getAgingReceivables(
  client: QuickBooksClient,
  asOfDate?: string,
) {
  const params = asOfDate ? `?report_date=${asOfDate}` : '';
  return client.request<any>('GET', `/reports/AgedReceivables${params}`);
}

export async function getAgingPayables(
  client: QuickBooksClient,
  asOfDate?: string,
) {
  const params = asOfDate ? `?report_date=${asOfDate}` : '';
  return client.request<any>('GET', `/reports/AgedPayables${params}`);
}

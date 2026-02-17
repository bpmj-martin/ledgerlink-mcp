import { QuickBooksClient } from './client.js';
import { buildQuery } from '../utils/query-builder.js';
import type { AccountSummary } from './types.js';

export async function listAccounts(
  client: QuickBooksClient,
  options: { accountType?: string; active?: boolean } = {},
): Promise<AccountSummary[]> {
  const conditions: string[] = [];

  if (options.accountType) {
    conditions.push(`AccountType = '${options.accountType}'`);
  }
  if (options.active !== undefined) {
    conditions.push(`Active = ${options.active}`);
  }

  const query = buildQuery('Account', conditions, 1000);
  const result = await client.query<any>(query);

  return (result?.QueryResponse?.Account || []).map((a: any) => ({
    id: a.Id,
    name: a.Name,
    accountType: a.AccountType,
    accountSubType: a.AccountSubType,
    currentBalance: a.CurrentBalance,
    active: a.Active,
  }));
}

export async function getAccount(
  client: QuickBooksClient,
  accountId: string,
) {
  const result = await client.request<any>('GET', `/account/${accountId}`);
  return result.Account;
}

export async function createAccount(
  client: QuickBooksClient,
  data: {
    name: string;
    accountType: string;
    accountSubType?: string;
    description?: string;
  },
) {
  const body: any = {
    Name: data.name,
    AccountType: data.accountType,
  };
  if (data.accountSubType) body.AccountSubType = data.accountSubType;
  if (data.description) body.Description = data.description;

  const result = await client.request<any>('POST', '/account', body);
  return result.Account;
}

import { QuickBooksClient } from './client.js';
import { buildQuery, sanitizeQueryValue } from '../utils/query-builder.js';
import type { ItemSummary } from './types.js';

export async function listItems(
  client: QuickBooksClient,
  options: { search?: string; type?: string; active?: boolean } = {},
): Promise<ItemSummary[]> {
  const conditions: string[] = [];

  if (options.search) {
    conditions.push(
      `Name LIKE '%${sanitizeQueryValue(options.search)}%'`,
    );
  }
  if (options.type) {
    conditions.push(`Type = '${options.type}'`);
  }
  if (options.active !== undefined) {
    conditions.push(`Active = ${options.active}`);
  }

  const query = buildQuery('Item', conditions, 1000);
  const result = await client.query<any>(query);

  return (result?.QueryResponse?.Item || []).map((item: any) => ({
    id: item.Id,
    name: item.Name,
    type: item.Type,
    unitPrice: item.UnitPrice,
    description: item.Description,
    active: item.Active,
  }));
}

export async function getItem(client: QuickBooksClient, itemId: string) {
  const result = await client.request<any>('GET', `/item/${itemId}`);
  return result.Item;
}

export async function createItem(
  client: QuickBooksClient,
  data: {
    name: string;
    type: string;
    unitPrice?: number;
    incomeAccountId: string;
    description?: string;
  },
) {
  const body: any = {
    Name: data.name,
    Type: data.type,
    IncomeAccountRef: { value: data.incomeAccountId },
  };
  if (data.unitPrice !== undefined) body.UnitPrice = data.unitPrice;
  if (data.description) body.Description = data.description;

  const result = await client.request<any>('POST', '/item', body);
  return result.Item;
}

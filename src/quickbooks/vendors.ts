import { QuickBooksClient } from './client.js';
import { buildQuery, sanitizeQueryValue } from '../utils/query-builder.js';
import type { VendorSummary } from './types.js';

export async function listVendors(
  client: QuickBooksClient,
  options: { search?: string; active?: boolean; limit?: number } = {},
): Promise<VendorSummary[]> {
  const conditions: string[] = [];

  if (options.search) {
    conditions.push(
      `DisplayName LIKE '%${sanitizeQueryValue(options.search)}%'`,
    );
  }
  if (options.active !== undefined) {
    conditions.push(`Active = ${options.active}`);
  }

  const query = buildQuery('Vendor', conditions, options.limit || 100);
  const result = await client.query<any>(query);

  return (result?.QueryResponse?.Vendor || []).map((v: any) => ({
    id: v.Id,
    displayName: v.DisplayName,
    email: v.PrimaryEmailAddr?.Address,
    phone: v.PrimaryPhone?.FreeFormNumber,
    balance: v.Balance,
    active: v.Active,
  }));
}

export async function getVendor(client: QuickBooksClient, vendorId: string) {
  const result = await client.request<any>('GET', `/vendor/${vendorId}`);
  return result.Vendor;
}

export async function createVendor(
  client: QuickBooksClient,
  data: {
    displayName: string;
    email?: string;
    phone?: string;
    companyName?: string;
  },
) {
  const body: any = { DisplayName: data.displayName };
  if (data.email) body.PrimaryEmailAddr = { Address: data.email };
  if (data.phone) body.PrimaryPhone = { FreeFormNumber: data.phone };
  if (data.companyName) body.CompanyName = data.companyName;

  const result = await client.request<any>('POST', '/vendor', body);
  return result.Vendor;
}

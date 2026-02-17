import { QuickBooksClient } from './client.js';
import { buildQuery, sanitizeQueryValue } from '../utils/query-builder.js';
import type { CustomerSummary } from './types.js';

export async function listCustomers(
  client: QuickBooksClient,
  options: { search?: string; active?: boolean; limit?: number } = {},
): Promise<CustomerSummary[]> {
  const conditions: string[] = [];
  if (options.search) {
    conditions.push(
      `DisplayName LIKE '%${sanitizeQueryValue(options.search)}%'`,
    );
  }
  if (options.active !== undefined) {
    conditions.push(`Active = ${options.active}`);
  }

  const query = buildQuery('Customer', conditions, options.limit || 100);
  const result = await client.query<any>(query);

  return (result?.QueryResponse?.Customer || []).map((c: any) => ({
    id: c.Id,
    displayName: c.DisplayName,
    email: c.PrimaryEmailAddr?.Address,
    phone: c.PrimaryPhone?.FreeFormNumber,
    balance: c.Balance,
    active: c.Active,
  }));
}

export async function getCustomer(
  client: QuickBooksClient,
  customerId: string,
) {
  const result = await client.request<any>('GET', `/customer/${customerId}`);
  return result.Customer;
}

export async function createCustomer(
  client: QuickBooksClient,
  data: {
    displayName: string;
    email?: string;
    phone?: string;
    companyName?: string;
    billingAddress?: {
      line1?: string;
      city?: string;
      state?: string;
      zip?: string;
      country?: string;
    };
  },
) {
  const body: any = { DisplayName: data.displayName };
  if (data.email) body.PrimaryEmailAddr = { Address: data.email };
  if (data.phone) body.PrimaryPhone = { FreeFormNumber: data.phone };
  if (data.companyName) body.CompanyName = data.companyName;
  if (data.billingAddress) {
    body.BillAddr = {
      Line1: data.billingAddress.line1,
      City: data.billingAddress.city,
      CountrySubDivisionCode: data.billingAddress.state,
      PostalCode: data.billingAddress.zip,
      Country: data.billingAddress.country,
    };
  }

  const result = await client.request<any>('POST', '/customer', body);
  return result.Customer;
}

export async function updateCustomer(
  client: QuickBooksClient,
  customerId: string,
  data: {
    displayName?: string;
    email?: string;
    phone?: string;
    companyName?: string;
  },
) {
  // Updates require current SyncToken — read first, then update
  const current = await getCustomer(client, customerId);
  const body: any = { Id: current.Id, SyncToken: current.SyncToken };

  if (data.displayName) body.DisplayName = data.displayName;
  if (data.email) body.PrimaryEmailAddr = { Address: data.email };
  if (data.phone) body.PrimaryPhone = { FreeFormNumber: data.phone };
  if (data.companyName) body.CompanyName = data.companyName;

  const result = await client.request<any>('POST', '/customer', body);
  return result.Customer;
}

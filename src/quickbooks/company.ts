import { QuickBooksClient } from './client.js';

export async function getCompanyInfo(client: QuickBooksClient) {
  const result = await client.request<any>(
    'GET',
    `/companyinfo/${client.realmId}`,
  );
  return result.CompanyInfo;
}

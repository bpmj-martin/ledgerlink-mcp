import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { QuickBooksClient } from '../quickbooks/client.js';
import { getCompanyInfo } from '../quickbooks/company.js';

export function registerCompanyTools(
  server: McpServer,
  client: QuickBooksClient,
) {
  server.tool(
    'get_company_info',
    'Get the connected QuickBooks company profile — name, address, fiscal year, currency, industry.',
    {},
    async () => {
      try {
        const info = await getCompanyInfo(client);

        const summary = [
          `Company: ${info.CompanyName}`,
          info.LegalName ? `Legal Name: ${info.LegalName}` : null,
          info.CompanyAddr
            ? `Address: ${[info.CompanyAddr.Line1, info.CompanyAddr.City, info.CompanyAddr.CountrySubDivisionCode, info.CompanyAddr.PostalCode].filter(Boolean).join(', ')}`
            : null,
          info.Country ? `Country: ${info.Country}` : null,
          info.FiscalYearStartMonth
            ? `Fiscal Year Start: Month ${info.FiscalYearStartMonth}`
            : null,
          info.CompanyStartDate
            ? `Company Start Date: ${info.CompanyStartDate}`
            : null,
          `Realm ID: ${info.Id}`,
        ]
          .filter(Boolean)
          .join('\n');

        return {
          content: [{ type: 'text' as const, text: summary }],
        };
      } catch (error: any) {
        return {
          content: [{ type: 'text' as const, text: `Error: ${error.message}` }],
          isError: true,
        };
      }
    },
  );
}

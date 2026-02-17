import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { QuickBooksClient } from '../quickbooks/client.js';
import {
  getProfitAndLoss,
  getBalanceSheet,
  getCashFlow,
  getAgingReceivables,
  getAgingPayables,
} from '../quickbooks/reports.js';
import { formatReportRows } from '../utils/formatters.js';

export function registerReportTools(
  server: McpServer,
  client: QuickBooksClient,
) {
  server.tool(
    'get_profit_and_loss',
    'Generate a Profit & Loss (income statement) report for a date range.',
    {
      start_date: z.string().describe('Start date (YYYY-MM-DD)'),
      end_date: z.string().describe('End date (YYYY-MM-DD)'),
      summarize_by: z
        .enum(['Total', 'Month', 'Week', 'Days'])
        .optional()
        .describe('How to break down the report (default: Total)'),
    },
    async (params) => {
      try {
        const report = await getProfitAndLoss(
          client,
          params.start_date,
          params.end_date,
          params.summarize_by,
        );

        const header = report.Header;
        const rows = report.Rows?.Row || [];
        const formatted = formatReportRows(rows);

        return {
          content: [
            {
              type: 'text' as const,
              text: `${header.ReportName}\n${header.DateMacro || `${header.StartPeriod} to ${header.EndPeriod}`}\n${'='.repeat(50)}\n\n${formatted}`,
            },
          ],
        };
      } catch (error: any) {
        return {
          content: [{ type: 'text' as const, text: `Error: ${error.message}` }],
          isError: true,
        };
      }
    },
  );

  server.tool(
    'get_balance_sheet',
    'Generate a Balance Sheet report showing assets, liabilities, and equity.',
    {
      as_of_date: z
        .string()
        .optional()
        .describe('Snapshot date (YYYY-MM-DD, defaults to today)'),
    },
    async (params) => {
      try {
        const report = await getBalanceSheet(client, params.as_of_date);

        const header = report.Header;
        const rows = report.Rows?.Row || [];
        const formatted = formatReportRows(rows);

        return {
          content: [
            {
              type: 'text' as const,
              text: `${header.ReportName}\nAs of ${header.EndPeriod || 'today'}\n${'='.repeat(50)}\n\n${formatted}`,
            },
          ],
        };
      } catch (error: any) {
        return {
          content: [{ type: 'text' as const, text: `Error: ${error.message}` }],
          isError: true,
        };
      }
    },
  );

  server.tool(
    'get_cash_flow',
    'Generate a Cash Flow Statement for a date range.',
    {
      start_date: z.string().describe('Start date (YYYY-MM-DD)'),
      end_date: z.string().describe('End date (YYYY-MM-DD)'),
    },
    async (params) => {
      try {
        const report = await getCashFlow(
          client,
          params.start_date,
          params.end_date,
        );

        const header = report.Header;
        const rows = report.Rows?.Row || [];
        const formatted = formatReportRows(rows);

        return {
          content: [
            {
              type: 'text' as const,
              text: `${header.ReportName}\n${header.StartPeriod} to ${header.EndPeriod}\n${'='.repeat(50)}\n\n${formatted}`,
            },
          ],
        };
      } catch (error: any) {
        return {
          content: [{ type: 'text' as const, text: `Error: ${error.message}` }],
          isError: true,
        };
      }
    },
  );

  server.tool(
    'get_aging_receivables',
    'Accounts Receivable Aging report — who owes you money and how overdue.',
    {
      as_of_date: z
        .string()
        .optional()
        .describe('Report date (YYYY-MM-DD, defaults to today)'),
    },
    async (params) => {
      try {
        const report = await getAgingReceivables(client, params.as_of_date);

        const header = report.Header;
        const rows = report.Rows?.Row || [];
        const formatted = formatReportRows(rows);

        return {
          content: [
            {
              type: 'text' as const,
              text: `${header.ReportName}\nAs of ${header.EndPeriod || 'today'}\n${'='.repeat(50)}\n\n${formatted}`,
            },
          ],
        };
      } catch (error: any) {
        return {
          content: [{ type: 'text' as const, text: `Error: ${error.message}` }],
          isError: true,
        };
      }
    },
  );

  server.tool(
    'get_aging_payables',
    'Accounts Payable Aging report — what you owe vendors and how overdue.',
    {
      as_of_date: z
        .string()
        .optional()
        .describe('Report date (YYYY-MM-DD, defaults to today)'),
    },
    async (params) => {
      try {
        const report = await getAgingPayables(client, params.as_of_date);

        const header = report.Header;
        const rows = report.Rows?.Row || [];
        const formatted = formatReportRows(rows);

        return {
          content: [
            {
              type: 'text' as const,
              text: `${header.ReportName}\nAs of ${header.EndPeriod || 'today'}\n${'='.repeat(50)}\n\n${formatted}`,
            },
          ],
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

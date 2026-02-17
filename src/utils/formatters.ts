/**
 * Format QB report responses into readable text.
 * QB reports return deeply nested row/column matrices —
 * this flattens them into something an AI can reason about.
 */

export function formatReportRows(
  rows: any[],
  depth = 0,
): string {
  const lines: string[] = [];
  const indent = '  '.repeat(depth);

  for (const row of rows) {
    if (row.type === 'Section' && row.Header) {
      const headerValue = row.Header.ColData?.[0]?.value || '';
      lines.push(`${indent}${headerValue}`);
      if (row.Rows?.Row) {
        lines.push(formatReportRows(row.Rows.Row, depth + 1));
      }
      if (row.Summary?.ColData) {
        const summaryValues = row.Summary.ColData.map((c: any) => c.value).filter(Boolean);
        lines.push(`${indent}  Total: ${summaryValues.join(' | ')}`);
      }
    } else if (row.type === 'Data' && row.ColData) {
      const values = row.ColData.map((c: any) => c.value).filter(Boolean);
      lines.push(`${indent}${values.join(' | ')}`);
    }
  }

  return lines.join('\n');
}

export function formatCurrency(amount: number): string {
  return `$${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return 'N/A';
  return dateStr; // QB dates are already YYYY-MM-DD
}

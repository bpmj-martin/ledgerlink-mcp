/**
 * QB uses a SQL-like query language. User input flows into these queries
 * (customer names, date filters), so we sanitize to prevent injection.
 */

export function sanitizeQueryValue(value: string): string {
  return value.replace(/'/g, "\\'").replace(/;/g, '');
}

export function buildQuery(
  entity: string,
  conditions: string[],
  maxResults = 100,
): string {
  let query = `SELECT * FROM ${entity}`;
  if (conditions.length > 0) {
    query += ` WHERE ${conditions.join(' AND ')}`;
  }
  query += ` MAXRESULTS ${Math.min(maxResults, 1000)}`;
  return query;
}

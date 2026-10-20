export function serializarCSV(rows: readonly (readonly string[])[]): string {
  return rows.map((row) => row.map((value) => {
    // Spreadsheet formulas may start after whitespace or control characters.
    // eslint-disable-next-line no-control-regex
    const safe = /^[\s\x00-\x1f\x7f-\x9f]*[=+@-]/u.test(value) ? `'${value}` : value;
    return `"${safe.replace(/"/g, '""')}"`;
  }).join(';')).join('\r\n');
}

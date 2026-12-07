export function exportRowsToCsv<T extends Record<string, string | number | boolean | null | undefined>>(
  filename: string,
  headers: { key: keyof T; label: string }[],
  rows: T[]
): void {
  if (rows.length === 0) return;

  const escapeCell = (raw: unknown): string => {
    if (raw === null || raw === undefined) return '';
    const str = String(raw);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.map((h) => escapeCell(h.label)).join(','),
    ...rows.map((row) => headers.map((h) => escapeCell(row[h.key])).join(',')),
  ];

  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

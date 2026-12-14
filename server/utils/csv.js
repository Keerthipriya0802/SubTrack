const escapeCell = (value) => {
  let text = value == null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

const toCsv = (headers, rows) => [
  headers.map(escapeCell).join(','),
  ...rows.map((row) => headers.map((header) => escapeCell(row[header])).join(','))
].join('\r\n');

module.exports = { toCsv };

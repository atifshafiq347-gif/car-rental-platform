/**
 * CSV cell encoder that also neutralises spreadsheet formula injection.
 * A customer-controlled value starting with =, +, -, @, tab or CR would
 * otherwise execute as a formula when an admin opens the export in Excel.
 */
export function csvCell(value) {
  let text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

// Excel helpers. The SheetJS library is loaded only when a user imports or exports,
// so it does not slow down the first page load.
const loadXLSX = () => import('xlsx');

/**
 * Reads the vessel sheet of an .xlsx / .xls / .csv file. Uses the sheet named "Vessels"
 * when there is one, otherwise the first sheet. Cells are read as the text Excel shows,
 * so values come through exactly as the user sees them.
 * Returns [{ rowNumber, cells: [...] }] for every row, keeping the real Excel row numbers.
 */
export async function readSheet(file) {
  const XLSX = await loadXLSX();
  const isCsv = /\.csv$/i.test(file.name);
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', raw: isCsv, dense: true });
  const name = wb.SheetNames.find((n) => n.trim().toLowerCase() === 'vessels') || wb.SheetNames[0];
  const ws = wb.Sheets[name];
  if (!ws || !ws['!ref']) return [];

  const firstRow = XLSX.utils.decode_range(ws['!ref']).s.r;
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '', blankrows: true });
  return rows.map((cells, i) => ({ rowNumber: firstRow + i + 1, cells: cells.map((c) => String(c ?? '')) }));
}

/** Builds and downloads an .xlsx file. sheets: [{ name, rows: [[...]], widths: [chars...] }] */
export async function downloadWorkbook(filename, sheets) {
  const XLSX = await loadXLSX();
  const wb = XLSX.utils.book_new();
  for (const { name, rows, widths } of sheets) {
    const ws = XLSX.utils.aoa_to_sheet(rows);
    if (widths) ws['!cols'] = widths.map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, name);
  }
  XLSX.writeFile(wb, filename);
}

export const today = () => new Date().toISOString().slice(0, 10);

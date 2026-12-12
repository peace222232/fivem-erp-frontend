import { readSheet, downloadWorkbook, today } from './excel';

export const MAX_IMPORT_ROWS = 5000;
export const VESSEL_HEADERS = ['Vessel Code', 'Vessel Name', 'IMO Code'];
const WIDTHS = [18, 40, 14];

// Header names we accept, compared without spaces, dots or case ("IMO No." -> "imono").
const HEADER_ALIASES = {
  vesselCode: ['vesselcode', 'code'],
  vesselName: ['vesselname', 'name'],
  imoCode: ['imocode', 'imo', 'imono', 'imonumber'],
};
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Turns an uploaded file into rows for the import API.
 * Finds the header row (within the first 10 rows), so extra columns such as
 * Edit / Delete from a copied web table are simply ignored.
 */
export async function parseVesselFile(file) {
  if (!/\.(xlsx|xls|csv)$/i.test(file.name)) throw new Error('Please choose an Excel file (.xlsx, .xls) or a .csv file.');
  let sheet;
  try {
    sheet = await readSheet(file);
  } catch {
    throw new Error('Could not read this file. Open it in Excel, save it as .xlsx, and try again.');
  }

  let headerIdx = -1;
  let cols = null;
  for (let i = 0; i < Math.min(sheet.length, 10); i++) {
    const cells = sheet[i].cells.map(norm);
    const find = (aliases) => cells.findIndex((c) => aliases.includes(c));
    const found = { vesselCode: find(HEADER_ALIASES.vesselCode), vesselName: find(HEADER_ALIASES.vesselName), imoCode: find(HEADER_ALIASES.imoCode) };
    if (found.vesselCode >= 0 && found.vesselName >= 0) {
      headerIdx = i;
      cols = found;
      break;
    }
  }
  if (headerIdx < 0) {
    throw new Error('Could not find the "Vessel Code" and "Vessel Name" columns in the first rows of the sheet. Please use the template.');
  }

  const cell = (cells, idx) => (idx >= 0 ? (cells[idx] ?? '').trim() : '');
  const rows = [];
  for (const { rowNumber, cells } of sheet.slice(headerIdx + 1)) {
    const row = {
      row: rowNumber,
      vesselCode: cell(cells, cols.vesselCode),
      vesselName: cell(cells, cols.vesselName),
      imoCode: cell(cells, cols.imoCode),
    };
    if (row.vesselCode || row.vesselName || row.imoCode) rows.push(row); // skip empty rows
  }

  if (rows.length === 0) throw new Error('The sheet has headings but no vessel rows.');
  if (rows.length > MAX_IMPORT_ROWS) {
    throw new Error(`The file has ${rows.length} vessel rows. The limit is ${MAX_IMPORT_ROWS} per file; please split it into smaller files.`);
  }
  return rows;
}

export const downloadVesselTemplate = () =>
  downloadWorkbook('vessel-import-template.xlsx', [
    { name: 'Vessels', rows: [VESSEL_HEADERS], widths: WIDTHS },
    {
      name: 'Instructions',
      widths: [100],
      rows: [
        ['How to fill the Vessels sheet'],
        ['1. One vessel per row, under the headings. Do not rename or remove the headings.'],
        ['2. Vessel Code and Vessel Name are required. IMO Code is optional but must be a real 7-digit IMO number.'],
        ['3. Values are imported exactly as typed (saved in CAPITALS). Spaces at the start or end are removed.'],
        ['4. Rows with a problem, codes that repeat with different details, and codes already in Vessel Master are skipped and listed for you.'],
        ['5. Codes that start with 0: format the column as Text first, or Excel removes the leading zeros.'],
        [`6. Up to ${MAX_IMPORT_ROWS} vessels per file.`],
      ],
    },
  ]);

export const downloadVesselList = (vessels) =>
  downloadWorkbook(`vessels-${today()}.xlsx`, [
    {
      name: 'Vessels',
      widths: WIDTHS,
      rows: [VESSEL_HEADERS, ...vessels.map((v) => [v.vesselCode, v.vesselName, v.imoCode || ''])],
    },
  ]);

export const STATUS_LABEL = {
  ready: 'Ready',
  error: 'Error',
  conflict: 'Conflict',
  duplicate: 'Repeated',
  exists: 'Already exists',
};

export const downloadSkippedRows = (rows) =>
  downloadWorkbook(`vessels-skipped-${today()}.xlsx`, [
    {
      name: 'Skipped',
      widths: [8, ...WIDTHS, 15, 70],
      rows: [
        ['Row', ...VESSEL_HEADERS, 'Status', 'Reason'],
        ...rows.map((r) => [r.row, r.vesselCode, r.vesselName, r.imoCode, STATUS_LABEL[r.status] || r.status, r.reason]),
      ],
    },
  ]);

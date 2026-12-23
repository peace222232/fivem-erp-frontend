// Shared bits of Import → Bill of Lading (view only).
import http from '@/api/http';
import { buildBlPdf } from './blPdf';

export const IMPORT_BL_BASE = '/import/bl';
export const importBlPath = (bl) => `${IMPORT_BL_BASE}/${bl.fromBranch.code}/${bl._id}`;

const PORT_NAMES = { INNSA: 'Nhava Sheva', INMUN: 'Mundra', INIXY: 'Kandla', INHZA: 'Hazira', INPAV: 'Pipavav' };

/** Where this branch's import BLs arrive, in words: "Nhava Sheva (INNSA)" or "any UAE port". */
export function arrivesAt(branch) {
  if (branch?.importCountry === 'AE') return 'any UAE port';
  if (branch?.importCountry) return `any ${branch.importCountry} port`;
  const ports = branch?.importPorts || [];
  return ports.length ? ports.map((p) => (PORT_NAMES[p] ? `${PORT_NAMES[p]} (${p})` : p)).join(', ') : 'no port yet';
}

/** Container count with the 20/40 split, e.g. "3 (2 × 20', 1 × 40')". */
export function containerCount(containers = []) {
  if (!containers.length) return '—';
  const n = {};
  for (const c of containers) {
    const s = String(c.size || '').slice(0, 2) || '?';
    n[s] = (n[s] || 0) + 1;
  }
  const split = Object.keys(n)
    .sort()
    .map((s) => `${n[s]} × ${s}'`)
    .join(', ');
  return `${containers.length} (${split})`;
}

/** Downloads an import BL's PDF with the letterhead of the branch that issued it. */
export async function downloadImportBlPdf(from, id) {
  const { data } = await http.get(`/import/bl/${from}/${id}`);
  const doc = await buildBlPdf(data, { company: data.fromBranch?.company ?? null });
  doc.save(`${data.blNo.replace(/\//g, '-')}${data.blType === 'DRAFT' ? ' DRAFT' : ''} BL.pdf`);
}

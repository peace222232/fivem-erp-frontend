// Shared values for the Bill of Lading pages (Split or Merge BL, Bill of Lading, the BL PDF).
import { Badge } from '@/components/ui/badge';

export const BL_BASE = '/bill-of-lading/bl';
export const SPLIT_BASE = '/bill-of-lading/split-merge';
export const SWITCH_BASE = '/bill-of-lading/switch-bl';

export const BL_TYPES = [
  { value: 'DRAFT', label: 'DRAFT' },
  { value: 'RFS', label: 'RFS – Received for Shipment' },
  { value: 'SOB', label: 'SOB – Shipped on Board' },
];
export const BL_STATUSES = ['Accepted', 'Surrender', 'Seaway'];
export const HOLD_STATUSES = ['RELEASE', 'HOLD'];

const TYPE_BADGE = { DRAFT: 'muted', RFS: 'info', SOB: 'success' };

/** BL Type as a small coloured label. */
export const BlTypeBadge = ({ type, className }) => (
  <Badge variant={TYPE_BADGE[type] || 'muted'} className={className}>{type}</Badge>
);

/** HOLD shows red; RELEASE is not shown unless `always` is set. */
export const HoldBadge = ({ hold, always, className }) =>
  hold === 'HOLD' ? (
    <Badge variant="danger" className={className}>HOLD</Badge>
  ) : always ? (
    <Badge variant="success" className={className}>RELEASE</Badge>
  ) : null;

/** A SOB BL can only be changed by Admin. */
export const isLocked = (bl, user) => bl?.blType === 'SOB' && user?.role !== 'Admin';
export const LOCK_TEXT = 'Shipped on Board (SOB): only Admin can change this BL.';

const sumOf = (rows, key) => rows.reduce((s, c) => s + (Number(c[key]) || 0), 0);
/** Totals of the container table: pieces, tare, net and gross weight. */
export const containerTotals = (rows = []) => ({
  pieces: sumOf(rows, 'pieces'),
  tareWeight: sumOf(rows, 'tareWeight'),
  netWeight: sumOf(rows, 'netWeight'),
  grossWeight: sumOf(rows, 'grossWeight'),
});

/** 12500 → "12,500.000" (weights in KGS with three decimals, as BLs print them). */
export const fmtKgs = (n) =>
  Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 3, maximumFractionDigits: 3 });

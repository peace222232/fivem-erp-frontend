import {
  LayoutDashboard, Database, Users, UserCheck, Ship, BadgeIndianRupee, MapPin, Handshake, CalendarCheck, Container, FileText, Anchor, Warehouse, Boxes, PackageOpen, FileSpreadsheet, Receipt, IdCard, Split, ScrollText, ArrowDownToLine, Sailboat, Coins, ArrowLeftRight, ReceiptText, DatabaseBackup, PackageCheck, BellRing, ShipWheel, FileCheck2, PackagePlus, Timer, Repeat, Shuffle, BarChart3, Wallet,
} from 'lucide-react';

export const NAV = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  {
    label: 'Masters',
    base: '/masters',
    icon: Database,
    children: [
      { label: 'Client Master', to: '/masters/clients', icon: Users },
      { label: 'Consignee Master', to: '/masters/consignees', icon: UserCheck },
      { label: 'Vessel Master', to: '/masters/vessels', icon: Ship },
      { label: 'Sales & Pricing Master', to: '/masters/sales-pricing', icon: BadgeIndianRupee },
      { label: 'Port Master', to: '/masters/ports', icon: MapPin },
      { label: 'Agent Master', to: '/masters/agents', icon: Handshake },
      { label: 'Carrier Master', to: '/masters/carriers', icon: Anchor },
      { label: 'Depot Master', to: '/masters/depots', icon: Warehouse },
      { label: 'Container Master', to: '/masters/containers', icon: Boxes },
      { label: 'Income Master', to: '/masters/income', icon: Coins },
      { label: 'Exchange Rate', to: '/masters/exchange-rates', icon: ArrowLeftRight },
    ],
  },
  {
    label: 'Export',
    base: '/export',
    icon: Container,
    children: [
      { label: 'Booking Shipment', to: '/export/booking-shipment', icon: CalendarCheck },
      { label: 'Container Depot Out', to: '/export/container-depot-out', icon: PackageOpen },
      { label: 'Container Port IN', to: '/export/container-port-in', icon: ArrowDownToLine },
      { label: 'Vessel Sailing', to: '/export/vessel-sailing', icon: Sailboat },
    ],
  },
  {
    // Containers of any branch's bookings that tranship at this branch's port.
    label: 'Transhipment',
    base: '/transhipment',
    icon: Repeat,
    children: [
      { label: 'T/S Vessel Arrived', to: '/transhipment/vessel-arrived', icon: ShipWheel },
      { label: 'T/S Vessel Sailing', to: '/transhipment/vessel-sailing', icon: Sailboat },
    ],
  },
  {
    label: 'Bill of Lading',
    base: '/bill-of-lading',
    icon: FileText,
    children: [
      { label: 'Split or Merge BL', to: '/bill-of-lading/split-merge', icon: Split },
      { label: 'Switch BL', to: '/bill-of-lading/switch-bl', icon: Shuffle },
      { label: 'Bill of Lading', to: '/bill-of-lading/bl', icon: ScrollText },
    ],
  },
  {
    // Cargo arriving at this branch on other branches' BLs.
    label: 'Import',
    base: '/import',
    icon: PackageCheck,
    children: [
      { label: 'Bill of Lading', to: '/import/bl', icon: ScrollText },
      { label: 'Cargo Arrival Notice', to: '/import/cargo-arrival-notice', icon: BellRing },
      { label: 'Vessel Arrived', to: '/import/vessel-arrived', icon: ShipWheel },
      { label: 'Import DO', to: '/import/do', icon: FileCheck2 },
      { label: 'Container Depot In', to: '/import/depot-in', icon: PackagePlus },
    ],
  },
  { label: 'Quotations', to: '/quotations', icon: FileSpreadsheet },
  {
    label: 'Bill Process',
    base: '/bill-process',
    icon: Receipt,
    children: [
      { label: 'Export Invoice', to: '/bill-process/export-invoice', icon: ReceiptText },
      { label: 'Import Invoice', to: '/bill-process/import-invoice', icon: ReceiptText },
      { label: 'Switch Invoice', to: '/bill-process/switch-invoice', icon: ReceiptText },
      { label: 'Import Detention', to: '/bill-process/import-detention', icon: Timer },
    ],
  },
  {
    label: 'Reports',
    base: '/reports',
    icon: BarChart3,
    children: [
      { label: 'Income Summary', to: '/reports/income-summary', icon: Wallet },
      { label: 'Booking Report', to: '/reports/booking-report', icon: CalendarCheck },
      { label: 'Inventory Report', to: '/reports/inventory-report', icon: Boxes },
    ],
  },
  // roles: only these roles see the item.
  { label: 'Employees', to: '/employees', icon: IdCard, roles: ['Admin'] },
  { label: 'Backups', to: '/backups', icon: DatabaseBackup, roles: ['Admin'] },
];

const flat = NAV.flatMap((n) => (n.children ? n.children : [n]));
export const titleForPath = (path) => flat.find((n) => path.startsWith(n.to))?.label || 'FIVEM SHIPPING';

import {
  LayoutDashboard, Database, Users, UserCheck, Ship, BadgeIndianRupee, MapPin, Handshake, CalendarCheck, Container, FileText, FileSpreadsheet, Receipt, IdCard,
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
    ],
  },
  {
    label: 'Export',
    base: '/export',
    icon: Container,
    children: [{ label: 'Booking Shipment', to: '/export/booking-shipment', icon: CalendarCheck }],
  },
  { label: 'Bill of Lading', to: '/bill-of-lading', icon: FileText },
  { label: 'Quotations', to: '/quotations', icon: FileSpreadsheet },
  { label: 'Invoices', to: '/invoices', icon: Receipt },
  { label: 'Employees', to: '/employees', icon: IdCard },
];

const flat = NAV.flatMap((n) => (n.children ? n.children : [n]));
export const titleForPath = (path) => flat.find((n) => path.startsWith(n.to))?.label || 'FIVEM SHIPPING';

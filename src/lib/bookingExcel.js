import { downloadWorkbook, today } from './excel';
import { fmtDate, LEGS } from './booking';

const name = (o, key) => (o && o[key]) || '';
const num = (v) => (v === null || v === undefined ? '' : v);

const HEADER = [
  'Booking No', 'Booking Date', 'Ref No', 'DO No', 'DO Validity', 'Booking Party', 'Party Code', 'Attention',
  'Salesperson', 'Rate Agreed By', 'Portnet Ref No', 'Paymode', 'Detn. Tariff',
  ...LEGS.flatMap((l) => [l.label, `${l.label} Agent`]), 'Delivery Agent',
  'Exp. Line Detn.', 'Imp. Line Detn.', 'Exp. Demurrage', 'Imp. Demurrage',
  'Vessel', 'Voyage', 'Gate of Port', 'Line Code', 'Via No', 'Rot No', 'ETA', 'ETD', 'ITA',
  'Cut Off', 'Cut Off Time', 'Doc Cut', 'Doc Cut Time', 'SI Cut', 'SI Cut Time', 'Loadlist Cut', 'Loadlist Cut Time',
  'Carrier', 'Quantity', 'Size', 'Type', 'Cont. Status', 'No. of BL', 'Currency', 'Freight/Cont', 'Weight/Cont',
  'Sales Discount', 'Commodity', 'Class', 'UN No.', 'Commodity Desc.', 'Depot', 'S.A. Code', 'Ship ID', 'SCN Code',
  'Port DO No', 'Shipper Name', 'Feeder Vessel', 'Feeder Voyage', 'Feeder ETD', 'Container Line', 'Line Remarks',
  'Booking Status', 'Status Remarks', 'SRR Note',
];

/** One row per container line (a booking without lines gets one row), like TransVision's Search DO grid. */
export function exportBookings(bookings) {
  const rows = [HEADER];
  for (const b of bookings) {
    const head = [
      b.bookingNo, fmtDate(b.bookingDate), b.refNo || '', b.doNo || '', fmtDate(b.doValidity),
      name(b.bookingParty, 'partyName'), name(b.bookingParty, 'partyCode'), b.attention,
      name(b.salesperson, 'name'), name(b.rateAgreedBy, 'name'), b.portnetRefNo, b.paymode, b.detnTariff,
      ...LEGS.flatMap((l) => [name(b[l.key]?.place, 'name'), name(b[l.key]?.agent, 'agentName')]),
      name(b.deliveryAgent, 'agentName'),
      num(b.exportLineDetention), num(b.importLineDetention), num(b.exportDemurrage), num(b.importDemurrage),
    ];
    const tail = [b.status, b.statusRemarks, b.srrNote];
    const lines = b.lines?.length ? b.lines : [null];
    for (const l of lines) {
      const line = l
        ? [
          name(l.vessel, 'vesselName'), l.voyage, l.gateOfPort, l.lineCode, l.viaNo, l.rotNo,
          fmtDate(l.eta), fmtDate(l.etd), fmtDate(l.ita),
          fmtDate(l.cutOffDate), l.cutOffTime, fmtDate(l.docCutDate), l.docCutTime,
          fmtDate(l.siCutDate), l.siCutTime, fmtDate(l.loadlistCutDate), l.loadlistCutTime,
          l.carrierId ? `${l.carrierId.carrierCode} – ${l.carrierId.name}` : l.carrier, num(l.quantity), l.size, l.containerType, l.containerStatus, num(l.noOfBl), l.currency,
          num(l.freightPerCont), num(l.weightPerCont), num(l.salesDiscount), l.commodity, l.imoClass, l.unNo,
          l.commodityDescription, l.depotId?.name || l.depot, l.saCode, l.shipId, l.scnCode, l.portDoNo, l.shipperName,
          l.feederVessel, l.feederVoyage, fmtDate(l.feederEtd), l.containerLine, l.remarks,
        ]
        : Array(42).fill('');
      rows.push([...head, ...line, ...tail]);
    }
  }
  return downloadWorkbook(`bookings-${today()}.xlsx`, [
    { name: 'Bookings', rows, widths: HEADER.map((h) => Math.max(10, Math.min(28, h.length + 4))) },
  ]);
}

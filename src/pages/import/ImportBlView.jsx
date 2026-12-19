import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Boxes, Eye, FileText, Loader2, MapPin, Package, Printer, Users } from 'lucide-react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Card } from '@/components/ui/card';
import ImportSteps, { ExportSteps } from '@/components/ImportSteps';
import EmptyState from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/toast';
import PageHeader from '@/components/dashboard/PageHeader';
import SectionCard from '@/components/dashboard/SectionCard';
import http from '@/api/http';
import { apiError } from '@/lib/utils';
import { fmtDate } from '@/lib/booking';
import { BlTypeBadge, HoldBadge, containerTotals } from '@/lib/bl';
import { IMPORT_BL_BASE, containerCount } from '@/lib/importBl';
import { buildBlPdf } from '@/lib/blPdf';

/** One read-only value with its label. Long text keeps its line breaks. */
function Field({ label, children, wide }) {
  const empty = children == null || children === '';
  return (
    <div className={wide ? 'md:col-span-2' : undefined}>
      <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 whitespace-pre-line break-words text-sm text-foreground">{empty ? <span className="text-muted-foreground">—</span> : children}</div>
    </div>
  );
}

const grid = 'grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4';
const kgs = (n) => (n == null || n === '' ? '' : Number(n).toLocaleString('en-US', { maximumFractionDigits: 3 }));

/** Import → Bill of Lading → one BL, read only. It belongs to the branch that made it. */
export default function ImportBlView() {
  const { from, id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [bl, setBl] = useState(null);
  const [error, setError] = useState('');
  const [printing, setPrinting] = useState(false);
  const [progress, setProgress] = useState(null); // the import step bar, or { error }

  useEffect(() => {
    let live = true;
    setBl(null);
    setError('');
    setProgress(null);
    http
      .get(`/import/bl/${from}/${id}`)
      .then((r) => live && setBl(r.data))
      .catch((err) => live && setError(apiError(err, 'Could not load the BL')));
    http
      .get(`/import/bl/${from}/${id}/steps`)
      .then((r) => live && setProgress(r.data))
      .catch((err) => live && setProgress({ error: apiError(err, 'Could not load the import progress') }));
    return () => {
      live = false;
    };
  }, [from, id]);

  const print = async () => {
    setPrinting(true);
    try {
      const doc = await buildBlPdf(bl, { company: bl.fromBranch?.company ?? null });
      doc.save(`${bl.blNo.replace(/\//g, '-')}${bl.blType === 'DRAFT' ? ' DRAFT' : ''} BL.pdf`);
    } catch (err) {
      toast.error(apiError(err, 'Could not make the BL PDF'));
    } finally {
      setPrinting(false);
    }
  };

  const back = (
    <Button variant="outline" onClick={() => navigate(IMPORT_BL_BASE)} className="h-10">
      <ArrowLeft className="h-4 w-4" /> Back to list
    </Button>
  );

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader title="Import" highlightedText="Bill of Lading" action={back} />
        <EmptyState icon={FileText} title="BL not available">{error}</EmptyState>
      </div>
    );
  }
  if (!bl) {
    return (
      <div className="space-y-6">
        <PageHeader title="Import" highlightedText="Bill of Lading" action={back} />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const totals = containerTotals(bl.containers);
  const terms = bl.doTerms || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title="Import"
        highlightedText="Bill of Lading"
        description={`${bl.blNo} · made by ${bl.fromBranch?.name || 'another branch'}`}
        action={
          <div className="flex gap-2">
            {back}
            <Button onClick={print} disabled={printing} className="h-10 px-4 font-semibold">
              {printing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />} BL PDF
            </Button>
          </div>
        }
      />

      {progress?.export && (
        <Card className="p-4 sm:p-5">
          {progress.export.error ? (
            <p className="text-sm text-muted-foreground">{progress.export.error}</p>
          ) : (
            <ExportSteps progress={progress} />
          )}
        </Card>
      )}

      <Card className="p-4 sm:p-5">
        {!progress ? (
          <Skeleton className="h-24 w-full" />
        ) : progress.error ? (
          <p className="text-sm text-muted-foreground">{progress.error}</p>
        ) : (
          <ImportSteps progress={progress} title="Import progress" links />
        )}
      </Card>

      <p className="flex items-start gap-2 rounded-xl border border-border bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
        <Eye className="mt-0.5 h-4 w-4 shrink-0" /> View only. This BL belongs to {bl.fromBranch?.name}; only they can change it.
      </p>

      <SectionCard title="BL" icon={FileText}
        action={
          <span className="flex flex-wrap items-center gap-1">
            <BlTypeBadge type={bl.blType} />
            <Badge variant="muted">{bl.blStatus}</Badge>
            <HoldBadge hold={bl.holdStatus} always />
          </span>
        }
      >
        <div className={grid}>
          <Field label="BL No"><span className="font-mono">{bl.blNo}</span></Field>
          <Field label="Act BL No"><span className="font-mono">{bl.actBlNo}</span></Field>
          <Field label="From Branch">{bl.fromBranch?.name}</Field>
          <Field label="Booking No"><span className="font-mono">{bl.booking?.bookingNo}</span></Field>
          <Field label="Vessel & Voyage">{bl.vesselVoyage}</Field>
          <Field label="Sailed On">
            {bl.sailing?.sailed
              ? `${fmtDate(bl.sailing.date)}${bl.sailing.sailed < bl.sailing.total ? ` (${bl.sailing.sailed} of ${bl.sailing.total} containers)` : ''}`
              : 'Not sailed yet'}
          </Field>
          <Field label="Delivery Agent">{bl.booking?.deliveryAgent?.agentName}</Field>
          <Field label="Type">{bl.cargoType}</Field>
          {bl.holdStatus === 'HOLD' && <Field label="Hold Note" wide>{bl.holdNote}</Field>}
        </div>
      </SectionCard>

      <SectionCard title="Parties" icon={Users}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Field label="Shipper">{[bl.shipper, bl.shipperAddress].filter(Boolean).join('\n')}</Field>
          <Field label="Consignee">{[bl.consignee, bl.consigneeAddress, bl.consigneeEmail].filter(Boolean).join('\n')}</Field>
          <Field label="Notify Party">{[bl.notify, bl.notifyEmail].filter(Boolean).join('\n')}</Field>
        </div>
      </SectionCard>

      <SectionCard title="Route" icon={MapPin}>
        <div className={grid}>
          <Field label="Place of Acceptance">{bl.placeOfAcceptance}</Field>
          <Field label="Port of Loading">{bl.portOfLoading}</Field>
          <Field label="Place of Discharge">{bl.placeOfDischarge}</Field>
          <Field label="Port of Delivery">{bl.portOfDelivery}</Field>
          <Field label="Mode / Means of Transport">{bl.modeOfTransport}</Field>
          <Field label="Route / Transhipment" wide>{bl.route}</Field>
        </div>
      </SectionCard>

      <SectionCard title="Cargo and Freight" icon={Package}>
        <div className={grid}>
          <Field label="Marks & Numbers" wide>{bl.marksNos}</Field>
          <Field label="Description of Goods" wide>{bl.descriptionOfGoods}</Field>
          <Field label="No. of Packages">{bl.packages}</Field>
          <Field label="Gross Weight">{bl.grossWeight}</Field>
          <Field label="Net Weight">{bl.netWeight}</Field>
          <Field label="Measurement">{bl.measurement}</Field>
          <Field label="Freight">{terms.paymode ? `FREIGHT ${String(terms.paymode).toUpperCase()}` : ''}</Field>
          <Field label="Free Days at Destination">{terms.freeDays != null ? `${terms.freeDays} days` : ''}</Field>
          <Field label="Freight Payable At">{bl.freightPayableAt}</Field>
          <Field label="Freight Amount">{bl.freightAmount}</Field>
          <Field label="No. of Original BLs">{bl.noOfOriginals}</Field>
          <Field label="Place of Issue">{bl.placeOfIssue}</Field>
          <Field label="Date of Issue">{bl.dateOfIssue ? fmtDate(bl.dateOfIssue) : ''}</Field>
          <Field label="Shipped on Board Date">{bl.blDate ? fmtDate(bl.blDate) : ''}</Field>
        </div>
      </SectionCard>

      <SectionCard title="Containers" description={containerCount(bl.containers)} icon={Boxes} contentClassName="p-0 sm:p-0">
        <div className="overflow-x-auto">
          <Table>
            <THead>
              <tr className="h-11">
                <TH>#</TH>
                <TH>Container No</TH>
                <TH>Size / Type</TH>
                <TH>Status</TH>
                <TH>Agent Seal</TH>
                <TH>Customs Seal</TH>
                <TH className="text-right">Pieces</TH>
                <TH className="text-right">Tare (kg)</TH>
                <TH className="text-right">Net (kg)</TH>
                <TH className="text-right">Gross (kg)</TH>
              </tr>
            </THead>
            <TBody>
              {bl.containers.map((c, i) => (
                <TR key={c.containerNo} className="h-11">
                  <TD>{i + 1}</TD>
                  <TD className="font-mono font-semibold">{c.containerNo}</TD>
                  <TD>{c.size}{c.containerType}</TD>
                  <TD>{c.cargoStatus}</TD>
                  <TD>{c.agentSeal || '—'}</TD>
                  <TD>{c.customsSeal || '—'}</TD>
                  <TD className="text-right">{c.pieces ?? ''}</TD>
                  <TD className="text-right">{kgs(c.tareWeight)}</TD>
                  <TD className="text-right">{kgs(c.netWeight)}</TD>
                  <TD className="text-right">{kgs(c.grossWeight)}</TD>
                </TR>
              ))}
              <TR className="h-11 bg-muted/40 font-semibold hover:bg-muted/40">
                <TD colSpan={6}>Total</TD>
                <TD className="text-right">{totals.pieces || ''}</TD>
                <TD className="text-right">{totals.tareWeight ? kgs(totals.tareWeight) : ''}</TD>
                <TD className="text-right">{totals.netWeight ? kgs(totals.netWeight) : ''}</TD>
                <TD className="text-right">{totals.grossWeight ? kgs(totals.grossWeight) : ''}</TD>
              </TR>
            </TBody>
          </Table>
        </div>
      </SectionCard>
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Download, FileSpreadsheet, Loader2, Upload } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { useToast } from '@/components/ui/toast';
import http from '@/api/http';
import { apiError, cn } from '@/lib/utils';
import {
  MAX_IMPORT_ROWS, STATUS_LABEL, parseVesselFile, downloadVesselTemplate, downloadSkippedRows,
} from '@/lib/vesselExcel';

const BADGE = { ready: 'success', error: 'danger', conflict: 'danger', duplicate: 'muted', exists: 'warning' };
const SHOW_MAX = 300; // rows drawn in the preview table; every row is still checked and imported

const sendRows = (rows, dryRun) =>
  http.post('/vessels/import', { rows, dryRun }, { timeout: 120000 }).then((r) => r.data);

function Stat({ label, value, className }) {
  return (
    <div className={cn('rounded-md border px-3 py-2', className)}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold">{value}</div>
    </div>
  );
}

/** Import vessels from Excel: choose file -> preview (nothing saved) -> import -> result. Admin only. */
export default function VesselImportDialog({ open, onClose, onImported }) {
  const toast = useToast();
  const [step, setStep] = useState('pick'); // pick | preview | done
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState([]); // rows read from the file, sent to the server
  const [result, setResult] = useState(null); // server answer: { summary, rows }
  const [filter, setFilter] = useState('all');
  const [busy, setBusy] = useState(''); // '' | 'reading' | 'importing'
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setStep('pick');
    setFileName('');
    setRows([]);
    setResult(null);
    setFilter('all');
    setError('');
  }, [open]);

  const skippedRows = useMemo(() => (result ? result.rows.filter((r) => r.status !== 'ready') : []), [result]);
  const shownRows = useMemo(() => {
    if (!result) return [];
    if (filter === 'ready') return result.rows.filter((r) => r.status === 'ready');
    if (filter === 'skipped') return skippedRows;
    return result.rows;
  }, [result, filter, skippedRows]);

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow choosing the same file again
    if (!file) return;
    setError('');
    setBusy('reading');
    setFileName(file.name);
    try {
      const parsed = await parseVesselFile(file);
      const preview = await sendRows(parsed, true);
      setRows(parsed);
      setResult(preview);
      setFilter('all');
      setStep('preview');
    } catch (err) {
      setError(err?.isAxiosError ? apiError(err) : err.message || 'Could not read the file');
    } finally {
      setBusy('');
    }
  };

  const doImport = async () => {
    setError('');
    setBusy('importing');
    try {
      const res = await sendRows(rows, false);
      setResult(res);
      setStep('done');
      toast.success(`${res.summary.ready} vessel${res.summary.ready === 1 ? '' : 's'} imported`);
      onImported?.();
    } catch (err) {
      setError(apiError(err, 'Import failed. Nothing was saved.'));
    } finally {
      setBusy('');
    }
  };

  const s = result?.summary;
  const closeable = !busy;

  let footer;
  if (step === 'pick') {
    footer = <Button variant="outline" onClick={onClose} disabled={!closeable}>Cancel</Button>;
  } else if (step === 'preview') {
    footer = (
      <>
        <Button variant="outline" onClick={() => setStep('pick')} disabled={!closeable}>Choose another file</Button>
        <Button variant="outline" onClick={onClose} disabled={!closeable}>Cancel</Button>
        <Button onClick={doImport} disabled={!closeable || !s?.ready}>
          {busy === 'importing' && <Loader2 className="h-4 w-4 animate-spin" />}
          Import {s?.ready ?? 0} vessel{s?.ready === 1 ? '' : 's'}
        </Button>
      </>
    );
  } else {
    footer = <Button onClick={onClose}>Done</Button>;
  }

  return (
    <Dialog
      open={open}
      onClose={closeable ? onClose : undefined}
      title="Import Vessels from Excel"
      description={step === 'pick' ? 'Columns: Vessel Code, Vessel Name, IMO Code' : fileName}
      className="max-w-5xl"
      footer={footer}
    >
      {error && <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {step === 'pick' && (
        <div className="space-y-5">
          <label
            className={cn(
              'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 px-6 py-10 text-center hover:border-primary hover:bg-slate-50',
              busy && 'pointer-events-none opacity-60'
            )}
          >
            {busy === 'reading' ? (
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            ) : (
              <Upload className="h-8 w-8 text-primary" />
            )}
            <span className="font-medium">{busy === 'reading' ? 'Reading and checking the file…' : 'Choose an Excel file'}</span>
            <span className="text-xs text-muted-foreground">.xlsx, .xls or .csv · up to {MAX_IMPORT_ROWS} vessels · nothing is saved until you confirm</span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              className="sr-only"
              onChange={onFile}
              disabled={Boolean(busy)}
              aria-label="Choose an Excel file"
            />
          </label>

          <div className="flex flex-col gap-3 rounded-md bg-slate-50 p-4 text-sm sm:flex-row sm:items-start sm:justify-between">
            <ul className="list-inside list-disc space-y-1 text-slate-600">
              <li>Values are imported exactly as in the file (saved in CAPITALS).</li>
              <li>IMO Code is optional, but must be a real 7-digit IMO number.</li>
              <li>Rows with a problem, codes repeated with different details, and codes already in Vessel Master are skipped and listed.</li>
            </ul>
            <Button variant="outline" size="sm" onClick={downloadVesselTemplate} className="shrink-0">
              <FileSpreadsheet className="h-4 w-4" /> Download template
            </Button>
          </div>
        </div>
      )}

      {step !== 'pick' && s && (
        <div className="space-y-4">
          {step === 'done' && (
            <div className="flex items-start gap-3 rounded-md border border-emerald-200 bg-emerald-50 p-4">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div className="text-sm">
                <p className="font-semibold text-emerald-800">
                  {s.ready} vessel{s.ready === 1 ? '' : 's'} imported into Vessel Master.
                </p>
                <p className="text-emerald-700">
                  {s.skipped ? `${s.skipped} row${s.skipped === 1 ? ' was' : 's were'} skipped — download the list below to check them.` : 'No rows were skipped.'}
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <Stat label="Rows in file" value={s.total} />
            <Stat label={step === 'done' ? 'Imported' : 'Ready to import'} value={s.ready} className="border-emerald-200 bg-emerald-50" />
            <Stat label="Errors / conflicts" value={s.error + s.conflict} className={s.error + s.conflict ? 'border-red-200 bg-red-50' : ''} />
            <Stat label="Already exist" value={s.exists} className={s.exists ? 'border-amber-200 bg-amber-50' : ''} />
            <Stat label="Repeated in file" value={s.duplicate} />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1" role="group" aria-label="Filter rows">
              {[
                ['all', `All (${s.total})`],
                ['ready', `${step === 'done' ? 'Imported' : 'Ready'} (${s.ready})`],
                ['skipped', `Skipped (${s.skipped})`],
              ].map(([key, label]) => (
                <Button key={key} size="sm" variant={filter === key ? 'default' : 'outline'} onClick={() => setFilter(key)}>
                  {label}
                </Button>
              ))}
            </div>
            {skippedRows.length > 0 && (
              <Button size="sm" variant="outline" onClick={() => downloadSkippedRows(skippedRows)}>
                <Download className="h-4 w-4" /> Download skipped rows
              </Button>
            )}
          </div>

          <div className="rounded-md border">
            <Table>
              <THead>
                <tr>
                  <TH className="w-16">Row</TH>
                  <TH>Vessel Code</TH>
                  <TH>Vessel Name</TH>
                  <TH>IMO Code</TH>
                  <TH>Status</TH>
                  <TH>Reason</TH>
                </tr>
              </THead>
              <TBody>
                {shownRows.slice(0, SHOW_MAX).map((r) => (
                  <TR key={r.row}>
                    <TD className="text-muted-foreground">{r.row}</TD>
                    <TD className="font-mono">{r.vesselCode || <span className="text-slate-300">—</span>}</TD>
                    <TD className="font-medium">{r.vesselName || <span className="text-slate-300">—</span>}</TD>
                    <TD className="font-mono">{r.imoCode || <span className="text-slate-300">—</span>}</TD>
                    <TD>
                      <Badge variant={BADGE[r.status]}>
                        {step === 'done' && r.status === 'ready' ? 'Imported' : STATUS_LABEL[r.status]}
                      </Badge>
                    </TD>
                    <TD className="whitespace-normal text-xs text-slate-600">{r.reason}</TD>
                  </TR>
                ))}
                {shownRows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-sm text-muted-foreground">No rows in this view.</td>
                  </tr>
                )}
              </TBody>
            </Table>
            {shownRows.length > SHOW_MAX && (
              <p className="border-t px-3 py-2 text-xs text-muted-foreground">
                Showing the first {SHOW_MAX} of {shownRows.length} rows. The counts above include every row.
              </p>
            )}
          </div>
        </div>
      )}
    </Dialog>
  );
}

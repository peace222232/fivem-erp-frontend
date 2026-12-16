import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CloudOff, CloudUpload, DatabaseBackup, Download, History, Loader2, RefreshCw, RotateCcw, ShieldAlert } from 'lucide-react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import EmptyState from '@/components/ui/empty-state';
import PageHeader from '@/components/dashboard/PageHeader';
import SectionCard from '@/components/dashboard/SectionCard';
import StatsCard from '@/components/dashboard/StatsCard';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/AuthContext';
import http from '@/api/http';
import { apiError, cn } from '@/lib/utils';
import { KIND_LABEL, backupAlert, fmtIndiaTime, fmtSize } from '@/lib/backup';

const LONG = 15 * 60 * 1000; // a backup or restore can take a few minutes

/** A failed download comes back as a Blob; read the server's message out of it. */
async function blobError(err) {
  const data = err?.response?.data;
  if (data instanceof Blob) {
    try {
      return JSON.parse(await data.text()).message || 'Download failed';
    } catch {
      return 'Download failed';
    }
  }
  return apiError(err, 'Download failed');
}

export default function Backups() {
  const { isAdmin } = useAuth();
  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-2xl border bg-card px-6 py-16 text-center">
        <ShieldAlert className="h-8 w-8 text-muted-foreground" />
        <p className="font-medium">Only Admin can see and restore backups.</p>
      </div>
    );
  }
  return <BackupPage />;
}

function BackupPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const [downloading, setDownloading] = useState('');
  const [toRestore, setToRestore] = useState(null);

  const load = useCallback(() => {
    setError('');
    return http
      .get('/backups', { timeout: 60000 })
      .then((r) => setData(r.data))
      .catch((err) => setError(apiError(err, 'Could not load backups')));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const backUpNow = async () => {
    setWorking(true);
    try {
      const r = await http.post('/backups', {}, { timeout: LONG });
      toast.success(`${r.data.fileName} saved to Google Drive (${fmtSize(r.data.size)})`, { title: 'Backup done' });
    } catch (err) {
      toast.error(apiError(err, 'Backup failed'), { title: 'Backup failed' });
    } finally {
      setWorking(false);
      load();
    }
  };

  const download = async (f) => {
    setDownloading(f.id);
    try {
      const r = await http.get(`/backups/${f.id}/download`, { responseType: 'blob', timeout: LONG });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = f.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (err) {
      toast.error(await blobError(err), { title: 'Download' });
    } finally {
      setDownloading('');
    }
  };

  if (!data && !error) {
    return (
      <div className="mx-auto max-w-[1600px] space-y-6">
        <Skeleton className="h-16 w-1/2" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const alert = backupAlert(data);
  const files = data?.files || [];
  const totalSize = files.reduce((s, f) => s + f.size, 0);
  const busy = working || Boolean(data?.busy);

  return (
    <div className="mx-auto max-w-[1600px] animate-fade-in space-y-8">
      <PageHeader
        title="Database"
        highlightedText="Backups"
        description="Copies of all FIVEM data (Mumbai and Dubai) in the company Google Drive, made every night at 2:00 AM India time."
        action={
          <div className="flex gap-2">
            <Button variant="outline" onClick={load} disabled={working}><RefreshCw className="h-4 w-4" /> Refresh</Button>
            <Button onClick={backUpNow} disabled={busy || !data?.configured}>
              {working ? <Loader2 className="h-4 w-4 animate-spin" /> : <CloudUpload className="h-4 w-4" />}
              {working ? 'Backing up…' : 'Back up now'}
            </Button>
          </div>
        }
      />

      {error && <div className="rounded-xl border border-error/30 bg-error/10 px-4 py-2 text-sm text-error">{error}</div>}
      {alert && (
        <div className={cn('flex items-start gap-3 rounded-xl border px-4 py-3 text-sm', alert.tone === 'error' ? 'border-error/30 bg-error/10 text-error' : 'border-warning/30 bg-warning/10 text-warning')}>
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">{alert.text}</p>
            {data?.alert?.level === 'failed' && data.alert.error && <p className="mt-1 opacity-90">Reason: {data.alert.error}</p>}
          </div>
        </div>
      )}
      {data?.busy && !working && (
        <div className="rounded-xl border border-info/30 bg-info/10 px-4 py-2 text-sm text-info">A {data.busy} is running now. Press Refresh in a minute.</div>
      )}

      {data && !data.configured && (
        <SectionCard title="Set up needed" description="Google Drive is not connected yet" icon={CloudOff} iconColor="warning">
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground">
            <li>Make a Google login key for the company Google account and run <code className="rounded bg-muted px-1">npm run setup:drive</code> in the backend folder.</li>
            <li>Add the 4 lines it prints (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN, BACKUP_KEY) on Render, under the backend's Environment.</li>
            <li>In the backend GitHub repo, add the secrets BACKUP_API_URL and BACKUP_KEY for the nightly run.</li>
          </ol>
          <p className="mt-3 text-sm text-muted-foreground">The full steps are in the backend README, under "Backups".</p>
        </SectionCard>
      )}

      {data?.configured && (
        <>
          <div className="grid gap-5 sm:grid-cols-3">
            <StatsCard
              title="Last good backup"
              value={data.lastOk ? fmtIndiaTime(data.lastOk.at) : 'None yet'}
              valueClassName="text-xl sm:text-2xl"
              description={data.lastOk ? KIND_LABEL[data.lastOk.kind] || data.lastOk.kind : 'Press Back up now'}
              icon={DatabaseBackup}
              colorClass={data.lastOk && !alert ? 'success' : 'error'}
            />
            <StatsCard title="Copies in Google Drive" value={files.length} description={`${fmtSize(totalSize)} in "${data.folder}"`} icon={CloudUpload} colorClass="info" />
            <StatsCard title="Kept" value={`${data.keepDays} days`} valueClassName="text-xl sm:text-2xl" description={`Every copy for ${data.keepDays} days, then one a month for ${data.keepMonths} months`} icon={History} colorClass="primary" />
          </div>

          <SectionCard title="Copies in Google Drive" description="Newest first. Older copies move to Drive's trash by themselves." icon={DatabaseBackup}>
            {data.driveError && <div className="mb-4 rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">{data.driveError}</div>}
            <Table>
              <THead>
                <tr>
                  <TH>Made on</TH>
                  <TH>File</TH>
                  <TH>Type</TH>
                  <TH>Size</TH>
                  <TH>Kept as</TH>
                  <TH className="w-56">Actions</TH>
                </tr>
              </THead>
              <TBody>
                {files.map((f) => (
                  <TR key={f.id}>
                    <TD className="whitespace-nowrap font-medium">{fmtIndiaTime(f.createdAt)}</TD>
                    <TD className="font-mono text-xs">{f.name}</TD>
                    <TD><Badge variant={f.kind === 'before-restore' ? 'warning' : f.kind === 'manual' ? 'info' : 'muted'}>{KIND_LABEL[f.kind] || f.kind || '—'}</Badge></TD>
                    <TD className="whitespace-nowrap">{fmtSize(f.size)}</TD>
                    <TD>{f.keptAs === 'monthly' ? <Badge variant="default">Monthly</Badge> : 'Daily'}</TD>
                    <TD>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => download(f)} disabled={Boolean(downloading)}>
                          {downloading === f.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} Download
                        </Button>
                        <Button size="sm" variant="outline" className="text-error hover:text-error" onClick={() => setToRestore(f)} disabled={busy}>
                          <RotateCcw className="h-3.5 w-3.5" /> Restore
                        </Button>
                      </div>
                    </TD>
                  </TR>
                ))}
                {!files.length && (
                  <tr>
                    <td colSpan={6}>
                      <EmptyState icon={DatabaseBackup} title="No copies yet">
                        {data.driveError ? 'Google Drive could not be read.' : 'The first copy is made tonight at 2:00 AM, or press Back up now.'}
                      </EmptyState>
                    </td>
                  </tr>
                )}
              </TBody>
            </Table>
          </SectionCard>
        </>
      )}

      <SectionCard title="History" description="The last 40 backups and restores" icon={History}>
        <Table>
          <THead>
            <tr>
              <TH>When</TH>
              <TH>What</TH>
              <TH>Result</TH>
              <TH>File</TH>
              <TH>Records</TH>
              <TH>By</TH>
              <TH>Note</TH>
            </tr>
          </THead>
          <TBody>
            {(data?.history || []).map((h) => (
              <TR key={h._id}>
                <TD className="whitespace-nowrap">{fmtIndiaTime(h.createdAt)}</TD>
                <TD className="whitespace-nowrap">{h.action === 'restore' ? 'Restore' : `Backup – ${KIND_LABEL[h.kind] || h.kind}`}</TD>
                <TD><Badge variant={h.status === 'ok' ? 'success' : 'danger'}>{h.status === 'ok' ? 'Done' : 'Failed'}</Badge></TD>
                <TD className="font-mono text-xs">{h.fileName || '—'}</TD>
                <TD>{h.status === 'ok' ? h.records : '—'}</TD>
                <TD>{h.by?.name || (h.kind === 'nightly' ? 'Nightly' : '—')}</TD>
                <TD className="max-w-md whitespace-normal text-xs text-muted-foreground">
                  {h.error || (h.removedOld ? `${h.removedOld} old cop${h.removedOld === 1 ? 'y' : 'ies'} moved to Drive's trash` : '')}
                </TD>
              </TR>
            ))}
            {!(data?.history || []).length && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-sm text-muted-foreground">Nothing yet.</td>
              </tr>
            )}
          </TBody>
        </Table>
      </SectionCard>

      <RestoreDialog
        file={toRestore}
        onClose={() => setToRestore(null)}
        onDone={(r) => {
          setToRestore(null);
          toast.success(`All data is back to ${fmtIndiaTime(r.backupTime)}. The data from before the restore is saved as ${r.safetyCopy}.`, { title: 'Restore done' });
          load();
        }}
      />
    </div>
  );
}

function RestoreDialog({ file, onClose, onDone }) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setTyped('');
    setError('');
  }, [file]);

  const restore = async () => {
    setBusy(true);
    setError('');
    try {
      const r = await http.post(`/backups/${file.id}/restore`, { confirm: typed }, { timeout: LONG });
      onDone(r.data);
    } catch (err) {
      setError(apiError(err, 'Restore failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={Boolean(file)}
      onClose={busy ? undefined : onClose}
      title="Restore this backup?"
      description={file ? `${file.name} · made ${fmtIndiaTime(file.createdAt)}` : ''}
      className="bg-card"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy} className="bg-muted text-muted-foreground hover:bg-muted/80">Cancel</Button>
          <Button variant="destructive" onClick={restore} disabled={busy || typed !== 'RESTORE'}>
            {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Restoring… keep this page open</> : 'Restore'}
          </Button>
        </>
      }
    >
      <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
        <li><b className="text-foreground">All FIVEM data, Mumbai and Dubai, goes back to {file ? fmtIndiaTime(file.createdAt) : ''}.</b> Anything entered after that is lost: bookings, BLs, invoices, payments, masters and logins.</li>
        <li>First, a copy of today's data is saved to Google Drive as "Before restore", so this can be undone by restoring that copy.</li>
        <li>Ask everyone to stop working for a few minutes. Saving is blocked while the restore runs.</li>
      </ul>
      <label className="mt-4 block text-sm font-medium text-foreground" htmlFor="restore-confirm">Type RESTORE to confirm</label>
      <Input id="restore-confirm" className="mt-1.5" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" disabled={busy} placeholder="RESTORE" />
      {error && <p className="mt-3 rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">{error}</p>}
    </Dialog>
  );
}

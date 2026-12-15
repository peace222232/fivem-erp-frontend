/** dd-mm-yyyy hh:mm in India time. */
export function fmtIndiaTime(v) {
  if (!v) return '';
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date(v))
      .map((x) => [x.type, x.value])
  );
  return `${p.day}-${p.month}-${p.year} ${p.hour}:${p.minute}`;
}

export function fmtSize(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export const KIND_LABEL = { nightly: 'Nightly', manual: 'Back up now', 'before-restore': 'Before restore' };

/** The red/amber notice for Admin, or null when backups are fine. */
export function backupAlert(status) {
  const a = status?.alert;
  if (!a) return null;
  if (a.level === 'setup') return { tone: 'warning', text: 'Backups are not set up yet, so your data is not being copied to Google Drive.' };
  if (a.level === 'failed') return { tone: 'error', text: `The last nightly backup failed (${fmtIndiaTime(a.at)}).` };
  if (a.level === 'none') return { tone: 'error', text: 'No backup has been made yet. Press Back up now.' };
  return { tone: 'error', text: `No backup for 2 days. The last one was ${fmtIndiaTime(a.at)}.` };
}

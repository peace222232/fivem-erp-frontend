import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import http from '@/api/http';
import { useAuth } from '@/context/AuthContext';
import { backupAlert } from '@/lib/backup';
import { cn } from '@/lib/utils';

/** Admin only: a notice on the dashboard when the nightly backup failed, is old, or is not set up. */
export default function BackupNotice() {
  const { isAdmin } = useAuth();
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    if (!isAdmin) return;
    http
      .get('/backups/status')
      .then((r) => setAlert(backupAlert(r.data)))
      .catch(() => setAlert(null));
  }, [isAdmin]);

  if (!isAdmin || !alert) return null;
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 text-sm',
        alert.tone === 'error' ? 'border-error/30 bg-error/10 text-error' : 'border-warning/30 bg-warning/10 text-warning'
      )}
    >
      <AlertTriangle className="h-4 w-4 shrink-0" />
      <span className="flex-1 font-medium">{alert.text}</span>
      <Link to="/backups" className="font-semibold underline underline-offset-4">Open Backups</Link>
    </div>
  );
}

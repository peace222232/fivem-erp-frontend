import { useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import StepTrack, { stepSummary } from '@/components/StepTrack';

/** Where clicking an import step takes you, with the vessel (and the BL) already chosen. */
function importLink(key, p) {
  if (!p.vessel) return null;
  const v = encodeURIComponent(p.vessel);
  const bl = encodeURIComponent(p.ref);
  return {
    can: `/import/cargo-arrival-notice?vessel=${v}&bl=${bl}`,
    arrived: `/import/vessel-arrived?vessel=${v}`,
    approved: `/bill-process/import-invoice?vessel=${v}`,
    paid: `/bill-process/import-invoice?vessel=${v}`,
    released: `/import/do?vessel=${v}&bl=${bl}`,
    do: `/import/do?vessel=${v}&bl=${bl}`,
    empty: `/import/depot-in?vessel=${v}`,
    detention: `/bill-process/import-detention?vessel=${v}`,
  }[key] || null;
}

/**
 * The import step bar of one BL: BL received → CAN → Vessel Arrived → Invoice approved → Invoice paid →
 * BL released → DO issued → Empty returned → Detention, with a red line when the sending branch has it on HOLD.
 * `links` makes the steps open their screens (the receiving branch only; Booking 360 shows it view only).
 */
export default function ImportSteps({ progress: p, title, links = false }) {
  const navigate = useNavigate();
  const { done, total, next } = stepSummary(p.steps);
  const linkFor = (s) => {
    if (!links) return null;
    const to = importLink(s.key, p);
    return to ? { go: () => navigate(to), tip: `Open ${s.label}` } : null;
  };
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-brand-900">{title}</h2>
        <span className="text-xs text-muted-foreground">
          {done} of {total} done
          {next ? <> · next: <span className="font-medium text-foreground">{next.label}</span></> : ' · complete'}
        </span>
      </div>
      {p.hold?.on && (
        <p className="mb-4 flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-700" role="alert">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <b>On HOLD at {p.from.name}</b>
            {p.hold.note ? `: ${p.hold.note}` : ''}
          </span>
        </p>
      )}
      <StepTrack steps={p.steps} linkFor={linkFor} />
    </div>
  );
}

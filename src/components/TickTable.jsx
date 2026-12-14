import { useCallback, useMemo, useState } from 'react';
import { PackageOpen } from 'lucide-react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import EmptyState from '@/components/ui/empty-state';
import { cn } from '@/lib/utils';
import { addDays, fmtDate, todayISO, toInputDate } from '@/lib/booking';

/** Ticked ids of one list, with helpers. `keep(rows)` drops ticks whose rows are gone after a reload. */
export function useTicks() {
  const [ticked, setTicked] = useState(() => new Set());
  const toggle = useCallback(
    (id) =>
      setTicked((s) => {
        const n = new Set(s);
        if (n.has(id)) n.delete(id);
        else n.add(id);
        return n;
      }),
    []
  );
  const setAll = useCallback((ids, on) => setTicked(on ? new Set(ids) : new Set()), []);
  const clear = useCallback(() => setTicked(new Set()), []);
  const keep = useCallback((rows) => setTicked((s) => new Set(rows.map((r) => r._id).filter((id) => s.has(id)))), []);
  return { ticked, toggle, setAll, clear, keep };
}

/** Cut-off as a date with a warning colour: red when passed or today, amber tomorrow. */
export function CutOff({ date, time }) {
  if (!date) return <span className="text-muted-foreground">—</span>;
  const day = toInputDate(date);
  const today = todayISO();
  const tone = day < today ? 'passed' : day === today ? 'today' : day === addDays(today, 1) ? 'tomorrow' : '';
  return (
    <span className={cn(tone === 'passed' || tone === 'today' ? 'font-semibold text-error' : tone === 'tomorrow' ? 'font-semibold text-warning' : '')}>
      {fmtDate(date)} {time}
      {tone && <span className="block text-[11px] font-medium">{tone === 'passed' ? 'Cut-off passed' : tone === 'today' ? 'Cut-off today' : 'Cut-off tomorrow'}</span>}
    </span>
  );
}

/**
 * A list of containers with tick boxes (when `canTick`) and a tick-all box.
 * columns: [{ key, label, render?(row), className? }]
 */
export default function TickTable({ label, rows, columns, ticks, canTick = true, empty, busy }) {
  const ids = useMemo(() => rows.map((r) => r._id), [rows]);
  const allTicked = ids.length > 0 && ids.every((id) => ticks.ticked.has(id));
  return (
    <div className="max-h-[520px] overflow-auto rounded-md border">
      <Table>
        <THead>
          <tr>
            {canTick && (
              <TH className="w-10">
                <input type="checkbox" aria-label={`Tick all: ${label}`} checked={allTicked} disabled={!ids.length || busy}
                  onChange={() => ticks.setAll(ids, !allTicked)} className="h-4 w-4 cursor-pointer accent-primary" />
              </TH>
            )}
            {columns.map((c) => (
              <TH key={c.key} className={c.className}>{c.label}</TH>
            ))}
          </tr>
        </THead>
        <TBody>
          {rows.map((r) => {
            const on = ticks.ticked.has(r._id);
            return (
              <TR key={r._id} className={cn(canTick && 'cursor-pointer', on && 'bg-primary/10 hover:bg-primary/15')}
                onClick={canTick && !busy ? () => ticks.toggle(r._id) : undefined}>
                {canTick && (
                  <TD onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" aria-label={`Tick ${r.containerNo}`} checked={on} disabled={busy}
                      onChange={() => ticks.toggle(r._id)} className="h-4 w-4 cursor-pointer accent-primary" />
                  </TD>
                )}
                {columns.map((c) => (
                  <TD key={c.key} className={c.className}>{c.render ? c.render(r) : r[c.key] || '—'}</TD>
                ))}
              </TR>
            );
          })}
          {!rows.length && (
            <tr>
              <td colSpan={columns.length + (canTick ? 1 : 0)} className="p-0">
                <EmptyState icon={PackageOpen}>{empty}</EmptyState>
              </td>
            </tr>
          )}
        </TBody>
      </Table>
    </div>
  );
}

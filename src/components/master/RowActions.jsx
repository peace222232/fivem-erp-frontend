import { KeyRound, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function RowActions({ onEdit, onDelete, onReset, resetLabel = 'Reset portal password' }) {
  return (
    <div className="flex items-center gap-1">
      {onEdit && (
        <Button variant="ghost" size="icon" onClick={onEdit} title="Edit" aria-label="Edit">
          <Pencil className="h-4 w-4 text-link" />
        </Button>
      )}
      {onReset && (
        <Button variant="ghost" size="icon" onClick={onReset} title={resetLabel} aria-label={resetLabel}>
          <KeyRound className="h-4 w-4 text-amber-600" />
        </Button>
      )}
      {onDelete && (
        <Button variant="ghost" size="icon" onClick={onDelete} title="Delete" aria-label="Delete">
          <Trash2 className="h-4 w-4 text-red-600" />
        </Button>
      )}
    </div>
  );
}

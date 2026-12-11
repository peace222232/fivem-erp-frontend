import { Construction } from 'lucide-react';
import { Card } from '@/components/ui/card';

export default function ComingSoon({ title }) {
  return (
    <Card className="flex flex-col items-center justify-center gap-3 py-20 text-center">
      <Construction className="h-10 w-10 text-amber-500" />
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="max-w-sm text-sm text-muted-foreground">
        This module is planned for the next phase. Masters and the dashboard are ready to use now.
      </p>
    </Card>
  );
}

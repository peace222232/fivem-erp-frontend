import { Construction } from 'lucide-react';
import { Card } from '@/components/ui/card';
import EmptyState from '@/components/ui/empty-state';

export default function ComingSoon({ title }) {
  return (
    <Card>
      <EmptyState icon={Construction} title={title} className="py-20">
        This module is planned for the next phase. Masters, bookings and depot out are ready to use now.
      </EmptyState>
    </Card>
  );
}

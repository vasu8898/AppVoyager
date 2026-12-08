import { STATUS_LABELS } from '@/lib/constants';
import type { ContentStatus, PublishStatus } from '@/lib/domain';
import { Badge } from '@/components/ui/badge';

const TONES: Record<
  ContentStatus,
  'neutral' | 'blue' | 'brass' | 'success' | 'warning' | 'danger' | 'outline' | 'navy'
> = {
  draft: 'neutral',
  ai_generated: 'brass',
  in_review: 'blue',
  approved: 'navy',
  published: 'success',
  needs_update: 'warning',
  archived: 'outline',
};

export function StatusBadge({ status }: { status: ContentStatus | PublishStatus }) {
  return (
    <Badge tone={TONES[status as ContentStatus] ?? 'neutral'}>
      {STATUS_LABELS[status as ContentStatus] ?? status}
    </Badge>
  );
}

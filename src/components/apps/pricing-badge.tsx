import { PRICING_LABELS } from '@/lib/constants';
import type { PricingModel } from '@/lib/domain';
import { Badge } from '@/components/ui/badge';

export function PricingBadge({ model }: { model: PricingModel }) {
  const tone =
    model === 'free'
      ? 'success'
      : model === 'freemium'
        ? 'blue'
        : model === 'unknown'
          ? 'outline'
          : 'neutral';
  return <Badge tone={tone}>{PRICING_LABELS[model]}</Badge>;
}

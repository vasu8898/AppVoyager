'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Select } from '@/components/ui/input';

export function FeedbackStatus({
  id,
  status,
}: {
  id: string;
  status: 'new' | 'reviewed' | 'resolved';
}) {
  const router = useRouter();
  const [value, setValue] = useState(status);
  return (
    <Select
      aria-label="Feedback status"
      className="h-8 w-32 text-xs"
      value={value}
      onChange={async (e) => {
        const next = e.target.value as typeof status;
        setValue(next);
        const res = await fetch(`/api/v1/admin/feedback/${id}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ status: next }),
        });
        if (!res.ok) setValue(status);
        else router.refresh();
      }}
    >
      <option value="new">New</option>
      <option value="reviewed">Reviewed</option>
      <option value="resolved">Resolved</option>
    </Select>
  );
}

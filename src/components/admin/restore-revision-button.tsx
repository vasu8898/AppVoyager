'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function RestoreRevisionButton({ appId, revision }: { appId: string; revision: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="text-right">
      <Button
        variant="secondary"
        disabled={busy}
        onClick={async () => {
          if (
            !window.confirm(
              `Restore the content of revision #${revision}? The current version stays in the history.`,
            )
          )
            return;
          setBusy(true);
          setError(null);
          const res = await fetch(`/api/v1/admin/apps/${appId}/revisions/${revision}/restore`, {
            method: 'POST',
          });
          if (!res.ok) {
            const body = (await res.json().catch(() => null)) as {
              error?: { message: string };
            } | null;
            setError(body?.error?.message ?? 'Restore failed');
            setBusy(false);
            return;
          }
          router.push(`/admin/apps/${appId}`);
        }}
      >
        <RotateCcw aria-hidden /> {busy ? 'Restoring…' : 'Restore this version'}
      </Button>
      {error ? <p className="mt-2 max-w-xs text-sm text-danger">{error}</p> : null}
    </div>
  );
}

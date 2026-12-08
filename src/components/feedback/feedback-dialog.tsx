'use client';

import { useId, useState } from 'react';
import { Flag, Lightbulb, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/sheet';
import { FieldError, Input, Label, Textarea } from '@/components/ui/input';
import { Alert } from '@/components/ui/alert';
import { getAnonymousId, track } from '@/lib/analytics-client';
import { cn } from '@/lib/utils';

type Kind = 'incorrect_info' | 'suggest_app' | 'general';

const COPY: Record<
  Kind,
  { title: string; description: string; placeholder: string; Icon: typeof Flag }
> = {
  incorrect_info: {
    title: 'Report incorrect information',
    description:
      'Tell us what is wrong or out of date. Our editors check every report against official sources.',
    placeholder: 'e.g. The free plan no longer includes offline access.',
    Icon: Flag,
  },
  suggest_app: {
    title: 'Suggest an app',
    description: 'Which app should we explain next, and what problem does it solve for you?',
    placeholder: 'App name, its website, and what it helps you do.',
    Icon: Lightbulb,
  },
  general: {
    title: 'Send feedback',
    description: 'Ideas, problems or questions about AppVoyager.',
    placeholder: 'What would make AppVoyager more useful?',
    Icon: MessageSquare,
  },
};

export function FeedbackDialog({
  kind,
  appId,
  triggerLabel,
  tone = 'default',
}: {
  kind: Kind;
  appId?: string;
  triggerLabel: string;
  tone?: 'default' | 'inverted' | 'link';
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const copy = COPY[kind];

  async function submit(form: HTMLFormElement) {
    setState('sending');
    setErrors({});
    const data = new FormData(form);
    try {
      const res = await fetch('/api/v1/feedback', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          kind,
          appId: appId ?? null,
          message: data.get('message'),
          email: data.get('email') || undefined,
          website: data.get('website') || undefined,
          pageUrl: window.location.pathname,
          anonymousId: getAnonymousId(),
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: { message?: string; fields?: Record<string, string> };
        } | null;
        setErrors(
          body?.error?.fields ?? {
            _form: body?.error?.message ?? 'Could not send your message. Try again.',
          },
        );
        setState('idle');
        return;
      }
      track('feedback_submitted', { appId: appId ?? null, properties: { kind } });
      setState('sent');
    } catch {
      setErrors({ _form: 'Could not reach AppVoyager. Check your connection and try again.' });
      setState('idle');
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setState('idle');
          setErrors({});
        }
      }}
    >
      <DialogTrigger asChild>
        {tone === 'link' ? (
          <button
            type="button"
            className="inline-flex items-center gap-1.5 text-sm text-slate underline-offset-4 hover:text-ink hover:underline"
          >
            <copy.Icon className="size-3.5" aria-hidden />
            {triggerLabel}
          </button>
        ) : (
          <Button
            variant={tone === 'inverted' ? 'secondary' : 'secondary'}
            size="sm"
            className={cn(
              tone === 'inverted' &&
                'border-white/20 bg-white/10 text-white hover:border-white/30 hover:bg-white/15',
            )}
          >
            <copy.Icon aria-hidden />
            {triggerLabel}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="pr-8 font-display text-xl font-semibold">{copy.title}</DialogTitle>
        <DialogDescription className="mt-1 text-sm text-slate">
          {copy.description}
        </DialogDescription>
        {state === 'sent' ? (
          <div className="mt-6 space-y-4">
            <Alert tone="success" title="Thanks, we got it.">
              An editor will review it. We don’t reply to every message, but we read them all.
            </Alert>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Close
            </Button>
          </div>
        ) : (
          <form
            className="mt-6 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void submit(e.currentTarget);
            }}
          >
            {errors._form ? <Alert tone="danger">{errors._form}</Alert> : null}
            <div>
              <Label htmlFor={`${id}-message`}>Message</Label>
              <Textarea
                id={`${id}-message`}
                name="message"
                required
                minLength={3}
                maxLength={2000}
                placeholder={copy.placeholder}
                className="mt-1.5"
                aria-invalid={Boolean(errors.message)}
                aria-describedby={errors.message ? `${id}-message-error` : undefined}
              />
              <FieldError id={`${id}-message-error`} message={errors.message} />
            </div>
            <div>
              <Label htmlFor={`${id}-email`}>Email (optional)</Label>
              <Input
                id={`${id}-email`}
                name="email"
                type="email"
                autoComplete="email"
                className="mt-1.5"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={`${id}-email-hint`}
              />
              <p id={`${id}-email-hint`} className="mt-1 text-xs text-slate">
                Only if you want us to be able to follow up. We use it for nothing else.
              </p>
              <FieldError message={errors.email} />
            </div>
            {/* Honeypot for bots: hidden from people and assistive tech. */}
            <div aria-hidden className="absolute -left-[9999px] h-0 overflow-hidden">
              <label htmlFor={`${id}-website`}>Website</label>
              <input id={`${id}-website`} name="website" tabIndex={-1} autoComplete="off" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={state === 'sending'}>
                {state === 'sending' ? 'Sending…' : 'Send'}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

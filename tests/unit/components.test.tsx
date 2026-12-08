import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppCard } from '@/components/apps/app-card';
import { SessionProvider } from '@/components/saved/session-provider';
import { LOCAL_SAVED_APPS_KEY } from '@/lib/constants';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/',
}));

const app = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Demo Splitter',
  slug: 'demo-splitter',
  tagline: 'Share bills with friends',
  shortDescription: '',
  problemSolved: 'Sharing costs gets messy.',
  primaryUseCase: 'Split expenses with friends',
  logoUrl: null,
  pricingModel: 'freemium' as const,
  primaryCategory: { id: 'c', name: 'Finance', slug: 'finance' },
  platforms: [],
};

describe('AppCard', () => {
  it('leads with the problem and links to the profile', async () => {
    global.fetch = vi.fn(
      async () => new Response(JSON.stringify({ user: null, authEnabled: false }), { status: 200 }),
    ) as typeof fetch;
    render(
      <SessionProvider>
        <AppCard app={app} />
      </SessionProvider>,
    );
    expect(screen.getByRole('link', { name: 'Demo Splitter' })).toHaveAttribute(
      'href',
      '/apps/demo-splitter',
    );
    expect(screen.getByText('Split expenses with friends')).toBeInTheDocument();
    expect(screen.getByText('Free + paid plans')).toBeInTheDocument();
  });

  it('saves to this browser when signed out', async () => {
    global.fetch = vi.fn(
      async () => new Response(JSON.stringify({ user: null, authEnabled: true }), { status: 200 }),
    ) as typeof fetch;
    navigator.sendBeacon = vi.fn(() => true);
    render(
      <SessionProvider>
        <AppCard app={app} />
      </SessionProvider>,
    );
    const button = await screen.findByRole('button', { name: 'Save Demo Splitter' });
    await vi.waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);
    expect(
      screen.getByRole('button', { name: 'Remove Demo Splitter from saved apps' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(JSON.parse(window.localStorage.getItem(LOCAL_SAVED_APPS_KEY)!)).toEqual([app.id]);
  });
});

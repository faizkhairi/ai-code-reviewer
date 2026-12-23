// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

const { auth, handlers } = vi.hoisted(() => ({
  // auth(callback) is the proxy form: it hands the callback back to the caller
  auth: vi.fn(),
  handlers: { GET: vi.fn(async () => new Response('ok')), POST: vi.fn(async () => new Response('ok')) },
}));
vi.mock('@/lib/auth', () => ({ auth, handlers, signOut: vi.fn() }));
vi.mock('@/lib/db', () => ({
  db: { installation: { findMany: vi.fn(async () => []) }, review: { findMany: vi.fn(async () => []) } },
}));
vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/server')>()),
  connection: vi.fn(async () => {}),
}));
vi.mock('next/font/google', () => ({
  Geist: () => ({ variable: 'sans' }),
  Geist_Mono: () => ({ variable: 'mono' }),
}));

import RootLayout from '@/app/layout';
import LoginPage from '@/app/login/page';
import InstallPage from '@/app/github/install/page';
import CallbackPage from '@/app/github/callback/page';
import ReviewsPage from '@/app/reviews/page';
import { GET, POST } from '@/app/api/auth/[...nextauth]/route';

const NOTE = 'GitHub sign-in is not enabled on this demo';
// What auth() resolves to in production when AUTH_SECRET is missing
const CONFIG_ERROR = { message: 'There was a problem with the server configuration.' };

async function renderLayout() {
  return renderToStaticMarkup(await RootLayout({ children: <p>child</p> }));
}

function configure(secret: string, id: string, clientSecret: string) {
  vi.stubEnv('AUTH_SECRET', secret);
  vi.stubEnv('AUTH_GITHUB_ID', id);
  vi.stubEnv('AUTH_GITHUB_SECRET', clientSecret);
}

beforeEach(() => auth.mockReset());
afterEach(() => vi.unstubAllEnvs());

describe('layout with auth env absent', () => {
  beforeEach(() => configure('', '', ''));

  it('renders no sign-in link when auth env is absent', async () => {
    auth.mockResolvedValue(null);
    const html = await renderLayout();
    expect(html).not.toContain('href="/login"');
    expect(html).not.toContain('href="/github/install"');
    expect(html).toContain(NOTE);
  });

  it('shows no signed-in navigation and does not fetch a session', async () => {
    auth.mockResolvedValue(CONFIG_ERROR);
    const html = await renderLayout();
    expect(html).not.toContain('Sign out');
    expect(html).not.toContain('href="/reviews"');
    expect(auth).not.toHaveBeenCalled();
  });

  it.each([
    ['AUTH_SECRET', '', 'id', 'cs'],
    ['AUTH_GITHUB_ID', 's', '', 'cs'],
    ['AUTH_GITHUB_SECRET', 's', 'id', ''],
  ])('treats a missing %s as not configured', async (_name, s, id, cs) => {
    configure(s, id, cs);
    expect(await renderLayout()).toContain(NOTE);
  });
});

describe('layout with auth configured', () => {
  beforeEach(() => configure('s', 'id', 'cs'));

  it('offers sign-in and bot install to a signed-out visitor', async () => {
    auth.mockResolvedValue(null);
    const html = await renderLayout();
    expect(html).toContain('href="/login"');
    expect(html).toContain('href="/github/install"');
    expect(html).not.toContain(NOTE);
  });

  it('shows the signed-in navigation', async () => {
    auth.mockResolvedValue({ user: { id: 'u1' } });
    const html = await renderLayout();
    expect(html).toContain('Sign out');
    expect(html).toContain('href="/reviews"');
  });
});

describe('auth routes with auth env absent', () => {
  beforeEach(() => configure('', '', ''));
  const props = { searchParams: Promise.resolve({}) };

  it.each([
    ['/login', () => LoginPage()],
    ['/github/install', () => InstallPage(props)],
    ['/github/callback', () => CallbackPage(props)],
    ['/reviews', () => ReviewsPage()],
  ])('%s shows the note instead of failing', async (_path, page) => {
    const html = renderToStaticMarkup(await page());
    expect(html).toContain(NOTE);
    expect(html).not.toContain('<button');
    expect(auth).not.toHaveBeenCalled();
  });

  it('answers /api/auth/* with 404, not 500', async () => {
    const req = new Request('http://localhost/api/auth/session') as never;
    expect((await GET(req)).status).toBe(404);
    expect((await POST(req)).status).toBe(404);
    expect(handlers.GET).not.toHaveBeenCalled();
  });

  it('lets the proxy pass the request through to the page', async () => {
    auth.mockImplementation((callback: unknown) => callback);
    vi.resetModules();
    const proxy = (await import('@/proxy')).default as unknown as (req: unknown) => Response;
    const res = proxy({ auth: null, nextUrl: new URL('http://localhost/github/install') });
    expect(res.headers.get('location')).toBeNull();

    configure('s', 'id', 'cs');
    const guarded = proxy({ auth: null, nextUrl: new URL('http://localhost/github/install') });
    expect(guarded.headers.get('location')).toBe('http://localhost/login');
  });
});

describe('auth routes with auth configured', () => {
  beforeEach(() => configure('s', 'id', 'cs'));

  it('passes /api/auth/* to the Auth.js handlers', async () => {
    const req = new Request('http://localhost/api/auth/session') as never;
    expect((await GET(req)).status).toBe(200);
    expect(handlers.GET).toHaveBeenCalledWith(req);
  });
});

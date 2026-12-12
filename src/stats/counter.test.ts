import { COUNTED_DAY_KEY, COUNTED_DEVICE_KEY, countLaunch, type CounterDeps } from './counter';

const ENDPOINT = 'https://example.goatcounter.com/count';
let now: Date;
let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;

function deps(overrides: Partial<CounterDeps> = {}): CounterDeps {
  return { storage: localStorage, now: () => now, fetch: fetchMock, isInstalled: true, endpoint: ENDPOINT, ...overrides };
}

function events(): string[] {
  return fetchMock.mock.calls.map(([url]) => new URL(String(url)).searchParams.get('p') ?? '');
}

beforeEach(() => {
  localStorage.clear();
  now = new Date(2026, 11, 12, 9, 0);
  fetchMock = vi.fn<typeof fetch>(async () => new Response(null));
});

describe('countLaunch', () => {
  it('does nothing while switched off', async () => {
    await countLaunch(deps({ endpoint: null }));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('counts a new phone once and each day\'s first open', async () => {
    await countLaunch(deps());
    await countLaunch(deps());
    expect(events()).toEqual(['new-phone', 'open-installed']);

    now = new Date(2026, 11, 13, 8, 0);
    await countLaunch(deps({ isInstalled: false }));
    expect(events()).toEqual(['new-phone', 'open-installed', 'open-browser']);
  });

  it('sends only the event name, without cookies or referrer', async () => {
    await countLaunch(deps());
    const [url, init] = fetchMock.mock.calls[0];
    const parsed = new URL(String(url));
    expect(`${parsed.origin}${parsed.pathname}`).toBe(ENDPOINT);
    expect([...parsed.searchParams.keys()].sort()).toEqual(['e', 'p', 'rnd']);
    expect(init).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer', mode: 'no-cors' });
  });

  it('tries again next launch when offline', async () => {
    fetchMock.mockRejectedValue(new TypeError('offline'));
    await countLaunch(deps());
    expect(localStorage.getItem(COUNTED_DEVICE_KEY)).toBeNull();
    expect(localStorage.getItem(COUNTED_DAY_KEY)).toBeNull();

    fetchMock.mockResolvedValue(new Response(null));
    await countLaunch(deps());
    expect(events().slice(-2)).toEqual(['new-phone', 'open-installed']);
  });
});

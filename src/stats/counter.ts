import { localDateKey } from '../domain/day';
import { writeBestEffort } from '../storage/safeStorage';

// Counts phones and daily opens with GoatCounter (no cookies, no IP stored). Only an event name is sent:
// never tasks, names, timetables, photos or anything else she types. Null switches counting off.
export const COUNTER_ENDPOINT: string | null = null;

export const COUNTED_DEVICE_KEY = 'me:counted-device:v1';
export const COUNTED_DAY_KEY = 'me:counted-day:v1';

export interface CounterDeps {
  storage: Storage;
  now: () => Date;
  fetch: typeof fetch;
  /** True when opened from the home-screen icon rather than a browser tab. */
  isInstalled: boolean;
  endpoint: string | null;
}

/** Sends "new-phone" once per phone and one "open-…" a day; a failed send (offline) is retried next launch. */
export async function countLaunch(deps: CounterDeps): Promise<void> {
  if (!deps.endpoint) return;
  if (read(deps.storage, COUNTED_DEVICE_KEY) === null && await send(deps, 'new-phone')) {
    writeBestEffort(deps.storage, COUNTED_DEVICE_KEY, String(deps.now().getTime()));
  }
  const today = localDateKey(deps.now());
  if (read(deps.storage, COUNTED_DAY_KEY) !== today && await send(deps, deps.isInstalled ? 'open-installed' : 'open-browser')) {
    writeBestEffort(deps.storage, COUNTED_DAY_KEY, today);
  }
}

export function isInstalledApp(): boolean {
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches ?? false;
  return standalone || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

async function send(deps: CounterDeps, event: string): Promise<boolean> {
  const query = new URLSearchParams({ p: event, e: 'true', rnd: Math.random().toString(36).slice(2) });
  try {
    await deps.fetch(`${deps.endpoint}?${query}`, { mode: 'no-cors', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true });
    return true;
  } catch {
    return false;
  }
}

function read(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

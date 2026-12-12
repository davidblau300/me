import type { EventList } from '../domain/calendar';
import { parseEvents } from './calendarStore';
import { loadValidated, writeBestEffort } from './safeStorage';

export const WEEK_KEY = 'me:week:v1';
export const WEEK_CORRUPT_PREFIX = 'me:week:v1:corrupt:';
const WEEK_SCHEMA_VERSION = 1;

const EMPTY_WEEK: EventList = { events: [] };

// Same entry shape as calendar events, kept under its own key so the two never mix.
export function loadWeek(storage: Storage, nowMs: number): { list: EventList; canPersist: boolean } {
  const { value, canPersist } = loadValidated(storage, WEEK_KEY, WEEK_CORRUPT_PREFIX, nowMs, parseEvents, EMPTY_WEEK);
  return { list: value, canPersist };
}

export function saveWeek(storage: Storage, list: EventList): boolean {
  return writeBestEffort(storage, WEEK_KEY, JSON.stringify({ version: WEEK_SCHEMA_VERSION, events: [...list.events] }));
}

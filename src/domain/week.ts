import { localDateKey } from './day';
import type { EventList } from './calendar';

export const DAYS_IN_WEEK = 7;

/**
 * Date keys for Sunday..Saturday, each the next time that weekday comes (today counts).
 * A day that has ended therefore points to next week, so it starts out empty again.
 */
export function weekDates(today: Date): string[] {
  return Array.from({ length: DAYS_IN_WEEK }, (_, weekday) => {
    const ahead = (weekday - today.getDay() + DAYS_IN_WEEK) % DAYS_IN_WEEK;
    return localDateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() + ahead));
  });
}

/** Drops entries of days that have ended; returns the same list when nothing ended, so callers can skip a save. */
export function dropEndedDays(list: EventList, todayKey: string): EventList {
  const kept = list.events.filter((entry) => entry.date >= todayKey);
  return kept.length === list.events.length ? list : { events: kept };
}

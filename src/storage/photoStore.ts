import { writeBestEffort } from './safeStorage';

export const SCHEDULE_PHOTO_KEY = 'me:schedule-photo:v1';
const PHOTO_PREFIX = 'data:image/';

/** The timetable photo as a data URL, kept on the phone only; null when there is none or it is unreadable. */
export function loadSchedulePhoto(storage: Storage): string | null {
  try {
    const raw = storage.getItem(SCHEDULE_PHOTO_KEY);
    return raw?.startsWith(PHOTO_PREFIX) ? raw : null;
  } catch {
    return null;
  }
}

/** False when the phone refused to store it (usually full storage). */
export function saveSchedulePhoto(storage: Storage, dataUrl: string): boolean {
  return dataUrl.startsWith(PHOTO_PREFIX) && writeBestEffort(storage, SCHEDULE_PHOTO_KEY, dataUrl);
}

export function deleteSchedulePhoto(storage: Storage): void {
  try {
    storage.removeItem(SCHEDULE_PHOTO_KEY);
  } catch {
    // Nothing to do: the photo simply stays.
  }
}

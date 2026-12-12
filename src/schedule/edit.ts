import { SCHOOL_DAYS, type Cell, type Schedule, type Slot } from './schedule';

const START_PATTERN = /^(\d{1,2}):(\d{2})/;
const MINUTES_PER_HOUR = 60;

/** One lesson as typed in the editor: a time range (end optional), the subject, and an optional detail line. */
export interface LessonDraft {
  start: string;
  end: string;
  subject: string;
  detail: string;
}

export function emptySchedule(): Schedule {
  return { version: 1, slots: [] };
}

/** "08:00", "08:45" → "8:00-8:45": the time pickers pad hours, the timetable (and her link) does not. */
export function lessonTime(start: string, end: string): string {
  const from = clock(start);
  const to = clock(end);
  return from && to ? `${from}-${to}` : from;
}

function clock(time: string): string {
  return time.trim().replace(/^0(\d):/, '$1:');
}

/** The lesson in one slot on one day, as editor fields; null when that day has none. */
export function lessonAt(schedule: Schedule, slotIndex: number, day: number): LessonDraft | null {
  const slot = schedule.slots[slotIndex];
  const cell = slot?.kind === 'lessons' ? slot.cells[day] : null;
  if (!slot || slot.kind !== 'lessons' || !cell) return null;
  const [start = '', end = ''] = slot.time.split('-');
  const [subject, ...details] = cell;
  return { start, end, subject, detail: details.join(' · ') };
}

/**
 * Puts a lesson on one day. A row's time is shared by every day, so a lesson whose time changes moves to the
 * row with that time (or a new row, in time order) and leaves the other days where they were.
 */
export function putLesson(schedule: Schedule, day: number, draft: LessonDraft, fromSlot: number | null): Schedule {
  const subject = draft.subject.trim();
  if (!subject) return schedule;
  const detail = draft.detail.trim();
  const lines = detail ? [subject, detail] : [subject];
  const time = lessonTime(draft.start, draft.end);

  let slots = copySlots(schedule.slots);
  const origin = fromSlot === null ? undefined : slots[fromSlot];
  if (origin?.kind === 'lessons' && origin.time === time) {
    origin.cells[day] = lines;
    return { version: 1, slots };
  }
  if (fromSlot !== null) slots = clearCell(slots, fromSlot, day);

  const existing = time ? slots.find((slot) => slot.kind === 'lessons' && slot.time === time) : undefined;
  if (existing?.kind === 'lessons') {
    existing.cells[day] = lines;
    return { version: 1, slots };
  }

  const cells: Cell[] = Array.from({ length: SCHOOL_DAYS }, () => null);
  cells[day] = lines;
  const row: Slot = { kind: 'lessons', time, label: '', cells };
  const start = startMinutes(time);
  const at = start === null ? -1 : slots.findIndex((slot) => (startMinutes(slot.time) ?? -1) > start);
  slots.splice(at === -1 ? slots.length : at, 0, row);
  return { version: 1, slots };
}

/** Empties one day of a row; a row left empty on every day is removed. */
export function removeLesson(schedule: Schedule, slotIndex: number, day: number): Schedule {
  return { version: 1, slots: clearCell(copySlots(schedule.slots), slotIndex, day) };
}

function clearCell(slots: Slot[], slotIndex: number, day: number): Slot[] {
  const slot = slots[slotIndex];
  if (slot?.kind !== 'lessons') return slots;
  slot.cells[day] = null;
  return slot.cells.every((cell) => cell === null) ? slots.filter((_, index) => index !== slotIndex) : slots;
}

function copySlots(slots: readonly Slot[]): Slot[] {
  return slots.map((slot) => (slot.kind === 'lessons' ? { ...slot, cells: [...slot.cells] } : { ...slot }));
}

function startMinutes(time: string): number | null {
  const match = START_PATTERN.exec(time);
  return match ? Number(match[1]) * MINUTES_PER_HOUR + Number(match[2]) : null;
}

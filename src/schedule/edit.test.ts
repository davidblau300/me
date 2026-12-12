import { emptySchedule, lessonAt, lessonTime, putLesson, removeLesson, type LessonDraft } from './edit';
import { SCHEDULE_FIXTURE } from './fixture';
import { daySlots, parseSchedule } from './schedule';

function draft(start: string, end: string, subject: string, detail = ''): LessonDraft {
  return { start, end, subject, detail };
}

function times(schedule: ReturnType<typeof emptySchedule>): string[] {
  return schedule.slots.map((slot) => slot.time);
}

describe('timetable editing', () => {
  it('builds a timetable from nothing, rows in time order, valid for storage', () => {
    let schedule = emptySchedule();
    schedule = putLesson(schedule, 0, draft('9:00', '9:45', 'מתמטיקה'), null);
    schedule = putLesson(schedule, 0, draft('8:00', '8:45', 'שפה', 'מורה א.'), null);
    schedule = putLesson(schedule, 2, draft('8:00', '8:45', 'אנגלית'), null);

    expect(times(schedule)).toEqual(['8:00-8:45', '9:00-9:45']);
    expect(daySlots(schedule, 0).map((row) => row.kind === 'lesson' && row.lines)).toEqual([['שפה', 'מורה א.'], ['מתמטיקה']]);
    expect(daySlots(schedule, 2).map((row) => row.kind === 'lesson' && row.lines)).toEqual([['אנגלית']]);
    expect(parseSchedule(JSON.parse(JSON.stringify(schedule)))).toEqual(schedule);
  });

  it('ignores a lesson without a subject', () => {
    const schedule = emptySchedule();
    expect(putLesson(schedule, 0, draft('8:00', '8:45', '  '), null)).toBe(schedule);
  });

  it('edits a lesson in place when its time stays the same', () => {
    const schedule = putLesson(SCHEDULE_FIXTURE, 1, draft('8:00', '8:50', 'חשבון', 'מורה ג.'), 1);

    expect(lessonAt(schedule, 1, 1)).toEqual(draft('8:00', '8:50', 'חשבון', 'מורה ג.'));
    expect(lessonAt(schedule, 1, 0)?.subject).toBe('שפה');
    expect(schedule.slots).toHaveLength(SCHEDULE_FIXTURE.slots.length);
  });

  it('moves only that day when the time changes, before the breaks that come later', () => {
    const schedule = putLesson(SCHEDULE_FIXTURE, 3, draft('7:30', '8:00', 'חנ״ג'), 1);

    expect(times(schedule)).toEqual(['', '7:30-8:00', '8:00-8:50', '8:50-9:10', '9:10-10:00', '10:00-10:15', '10:15-11:00']);
    expect(lessonAt(schedule, 1, 3)?.subject).toBe('חנ״ג');
    expect(lessonAt(schedule, 2, 3)).toBeNull();
    expect(lessonAt(schedule, 2, 0)?.subject).toBe('שפה');
  });

  it('removes a day, and the whole row once every day is empty', () => {
    let schedule = putLesson(emptySchedule(), 4, draft('12:00', '', 'ספרייה'), null);
    expect(times(schedule)).toEqual(['12:00']);

    schedule = removeLesson(schedule, 0, 4);
    expect(schedule.slots).toEqual([]);
    expect(removeLesson(SCHEDULE_FIXTURE, 3, 0).slots).toHaveLength(SCHEDULE_FIXTURE.slots.length);
  });

  it('reads a lesson back into editor fields', () => {
    expect(lessonAt(SCHEDULE_FIXTURE, 1, 0)).toEqual(draft('8:00', '8:50', 'שפה', 'כתיבה'));
    expect(lessonAt(SCHEDULE_FIXTURE, 0, 0)).toEqual(draft('', '', 'משחק'));
    expect(lessonAt(SCHEDULE_FIXTURE, 3, 3)).toBeNull();
    expect(lessonAt(SCHEDULE_FIXTURE, 2, 0)).toBeNull();
    expect(lessonTime(' 8:00 ', '')).toBe('8:00');
    expect(lessonTime('08:00', '08:50')).toBe('8:00-8:50');
    expect(lessonTime('10:15', '11:00')).toBe('10:15-11:00');
  });

  it('keeps an unchanged lesson in its row when the time picker pads the hour', () => {
    const schedule = putLesson(SCHEDULE_FIXTURE, 0, draft('08:00', '08:50', 'שפה', 'קריאה'), 1);

    expect(schedule.slots).toHaveLength(SCHEDULE_FIXTURE.slots.length);
    expect(lessonAt(schedule, 1, 0)?.detail).toBe('קריאה');
  });
});

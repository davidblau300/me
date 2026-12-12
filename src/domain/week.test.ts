import { dropEndedDays, weekDates } from './week';
import type { CalendarEvent } from './calendar';

function entry(id: string, date: string): CalendarEvent {
  return { id, title: id, date, time: '', note: '', createdAt: 0 };
}

describe('weekDates', () => {
  it('maps each weekday to its next date, counting today', () => {
    // Tuesday 27 October 2026: Sunday and Monday have ended, so they point to next week.
    expect(weekDates(new Date(2026, 9, 27, 8, 0))).toEqual([
      '2026-11-01', '2026-11-02', '2026-10-27', '2026-10-28', '2026-10-29', '2026-10-30', '2026-10-31',
    ]);
  });

  it('covers this Sunday to Saturday when it is Sunday', () => {
    expect(weekDates(new Date(2026, 9, 25, 23, 59))).toEqual([
      '2026-10-25', '2026-10-26', '2026-10-27', '2026-10-28', '2026-10-29', '2026-10-30', '2026-10-31',
    ]);
  });

  it('crosses a month and year end', () => {
    expect(weekDates(new Date(2026, 11, 31))).toEqual([
      '2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06', '2026-12-31', '2027-01-01', '2027-01-02',
    ]);
  });
});

describe('dropEndedDays', () => {
  it('drops entries of days before today and keeps today and later', () => {
    const list = { events: [entry('old', '2026-10-26'), entry('today', '2026-10-27'), entry('later', '2026-10-30')] };

    expect(dropEndedDays(list, '2026-10-27').events.map((item) => item.id)).toEqual(['today', 'later']);
  });

  it('returns the same list when nothing ended', () => {
    const list = { events: [entry('today', '2026-10-27')] };

    expect(dropEndedDays(list, '2026-10-27')).toBe(list);
  });
});

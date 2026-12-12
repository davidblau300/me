import { mountWeek, WEEK_DAY_CHECK_MS } from './week';
import { WEEK_KEY, loadWeek, saveWeek } from '../storage/weekStore';
import { COPY } from '../ui/copy';
import { savePrefs } from '../storage/prefsStore';
import { DEFAULT_PREFS } from '../prefs/prefs';

let root: HTMLElement;
let screen: { stop(): void };
let now: Date;
let confirmAnswer = true;
let idCounter = 0;

const TUESDAY = new Date(2026, 9, 27, 8, 0);
const WEDNESDAY = new Date(2026, 9, 28, 7, 0);

function start(): void {
  screen = mountWeek(root, {
    storage: localStorage,
    now: () => now,
    makeId: () => `w-${++idCounter}`,
    confirm: () => confirmAnswer,
    fetch: vi.fn<typeof fetch>(),
  }, vi.fn<() => void>());
}

function titles(): string[] {
  return [...root.querySelectorAll('.week-entry .subject')].map((node) => node.textContent ?? '');
}

function tab(name: string): HTMLButtonElement {
  return [...root.querySelectorAll<HTMLButtonElement>('.day-tab')].find((node) => node.textContent === name)!;
}

function fillSheet(title: string, time = '', note = ''): void {
  root.querySelector<HTMLInputElement>('[name="title"]')!.value = title;
  root.querySelector<HTMLInputElement>('[name="time"]')!.value = time;
  root.querySelector<HTMLInputElement>('[name="note"]')!.value = note;
  root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

function addViaSheet(title: string, time = '', note = ''): void {
  root.querySelector<HTMLButtonElement>('.fab')!.click();
  fillSheet(title, time, note);
}

function storedDates(): string[] {
  return loadWeek(localStorage, 0).list.events.map((entry) => entry.date);
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  now = TUESDAY;
  confirmAnswer = true;
  idCounter = 0;
  root = document.createElement('div');
  document.body.append(root);
});

afterEach(() => {
  screen.stop();
  root.remove();
  vi.useRealTimers();
});

describe('mountWeek', () => {
  it('opens empty on today with all seven days', () => {
    start();

    expect(root.querySelector<HTMLElement>('[data-screen]')!.dataset.screen).toBe('week');
    expect(root.querySelector('.week-title')?.textContent).toBe(COPY.routeWeek);
    expect([...root.querySelectorAll('.day-tab')].map((node) => node.textContent)).toEqual(['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת']);
    expect(root.querySelector('.day-tab.on')?.textContent).toBe('שלישי');
    expect(root.querySelector('.schedule-empty')?.textContent).toBe(COPY.weekEmpty);
  });

  it('shows the chosen style\'s own planner', () => {
    savePrefs(localStorage, { ...DEFAULT_PREFS, cast: 'pooh' });
    start();

    expect(root.querySelector('.week-theme .mascot svg.week-honey')).not.toBeNull();
  });

  it('adds to the chosen day, in time order, and saves it', () => {
    start();
    addViaSheet('חוג ציור', '16:30', 'להביא סינר');
    addViaSheet('בריכה', '14:00');

    expect(titles()).toEqual(['בריכה', 'חוג ציור']);
    expect(root.querySelector('.week-entry .detail')?.textContent).toBe('להביא סינר');
    expect(tab('שלישי').classList.contains('filled')).toBe(true);
    expect(storedDates()).toEqual(['2026-10-27', '2026-10-27']);

    tab('חמישי').click();
    expect(root.querySelector('.schedule-empty')).not.toBeNull();
    addViaSheet('יום הולדת לנועה');

    expect(titles()).toEqual(['יום הולדת לנועה']);
    expect(storedDates()).toContain('2026-10-29');
  });

  it('puts a day that has ended on next week', () => {
    start();
    tab('ראשון').click();
    addViaSheet('ארוחה אצל סבתא');

    expect(storedDates()).toEqual(['2026-11-01']);
  });

  it('edits and deletes an entry with a tap', () => {
    start();
    addViaSheet('ריקוד');

    root.querySelector<HTMLElement>('.week-entry')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(root.querySelector<HTMLInputElement>('[name="title"]')!.value).toBe('ריקוד');
    fillSheet('ריקוד מודרני', '17:00');
    expect(titles()).toEqual(['ריקוד מודרני']);
    expect(root.querySelector('.week-entry .slot-time')?.textContent).toBe('17:00');

    root.querySelector<HTMLElement>('.week-entry')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    root.querySelector<HTMLButtonElement>('.del')!.click();
    expect(titles()).toEqual([]);
    expect(storedDates()).toEqual([]);
  });

  it('clears a day once it ends and keeps the days still ahead', () => {
    start();
    addViaSheet('מבחן');
    tab('רביעי').click();
    addViaSheet('טיול');

    now = WEDNESDAY;
    vi.advanceTimersByTime(WEEK_DAY_CHECK_MS);

    expect(root.querySelector('.day-tab.on')?.textContent).toBe('רביעי');
    expect(titles()).toEqual(['טיול']);
    tab('שלישי').click();
    expect(titles()).toEqual([]);
    expect(tab('שלישי').classList.contains('filled')).toBe(false);
    expect(storedDates()).toEqual(['2026-10-28']);
  });

  it('drops ended days already in storage when it opens', () => {
    saveWeek(localStorage, { events: [
      { id: 'a', title: 'אתמול', date: '2026-10-26', time: '', note: '', createdAt: 1 },
      { id: 'b', title: 'היום', date: '2026-10-27', time: '', note: '', createdAt: 2 },
    ] });
    start();

    expect(titles()).toEqual(['היום']);
    expect(storedDates()).toEqual(['2026-10-27']);
  });

  it('adopts a week saved by another window', () => {
    start();
    saveWeek(localStorage, { events: [{ id: 'x', title: 'מהחלון השני', date: '2026-10-27', time: '', note: '', createdAt: 1 }] });
    window.dispatchEvent(new StorageEvent('storage', { key: WEEK_KEY }));

    expect(titles()).toEqual(['מהחלון השני']);
  });
});

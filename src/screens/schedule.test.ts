import { mountSchedule } from './schedule';
import { SCHEDULE_KEY, loadSchedule, saveSchedule } from '../storage/scheduleStore';
import { SCHEDULE_PHOTO_KEY, loadSchedulePhoto } from '../storage/photoStore';

vi.mock('../ui/photo', () => ({ shrinkPhoto: vi.fn(async () => 'data:image/jpeg;base64,PHOTO') }));
import { SCHEDULE_FIXTURE } from '../schedule/fixture';
import { COPY } from '../ui/copy';

let root: HTMLElement;
let screen: { stop(): void };
let onBack: ReturnType<typeof vi.fn<() => void>>;
let confirmAnswer = true;

function start(now: Date): void {
  onBack = vi.fn<() => void>();
  screen = mountSchedule(root, {
    storage: localStorage,
    now: () => now,
    makeId: () => 'id',
    confirm: () => confirmAnswer,
    fetch: vi.fn<typeof fetch>(),
  }, onBack);
}

function subjects(): string[] {
  return [...root.querySelectorAll('.slot .subject')].map((node) => node.textContent ?? '');
}

const TUESDAY_8_20 = new Date(2026, 9, 27, 8, 20);

function click(selector: string): void {
  root.querySelector<HTMLElement>(selector)!.click();
}

function fillLesson(fields: { subject?: string; start?: string; end?: string; detail?: string }): void {
  for (const [name, value] of Object.entries(fields)) root.querySelector<HTMLInputElement>(`[name="${name}"]`)!.value = value;
  root.querySelector('.lesson-sheet')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

async function choosePhoto(): Promise<void> {
  const input = root.querySelector<HTMLInputElement>('.photo-input')!;
  Object.defineProperty(input, 'files', { value: [new File(['x'], 'timetable.jpg', { type: 'image/jpeg' })], configurable: true });
  input.dispatchEvent(new Event('change'));
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function storedSubjects(day: number): string[] {
  const { schedule } = loadSchedule(localStorage, 0);
  return (schedule?.slots ?? []).flatMap((slot) => (slot.kind === 'lessons' && slot.cells[day] ? [slot.cells[day]![0]] : []));
}

beforeEach(() => {
  localStorage.clear();
  confirmAnswer = true;
  root = document.createElement('div');
  document.body.append(root);
});

afterEach(() => {
  screen.stop();
  root.remove();
  vi.restoreAllMocks();
});

describe('mountSchedule', () => {
  it('shows a friendly message when no timetable is loaded', () => {
    start(TUESDAY_8_20);

    expect(root.querySelector<HTMLElement>('[data-screen]')!.dataset.screen).toBe('schedule');
    expect(root.querySelector('.schedule-empty')?.textContent).toBe(COPY.scheduleEmpty);
  });

  it('opens on today and highlights the current lesson', () => {
    saveSchedule(localStorage, SCHEDULE_FIXTURE);
    start(TUESDAY_8_20);

    expect(root.querySelector('.day-tab.on')?.textContent).toBe('שלישי');
    expect(root.querySelector('.schedule-day-title')?.textContent).toBe('יום שלישי');
    expect(subjects()).toEqual(['משחק', 'אנגלית', 'מתמטיקה', 'מדעים']);
    expect(root.querySelector('.slot.now .subject')?.textContent).toBe('אנגלית');
    expect(root.querySelector('.slot.now .detail')?.textContent).toBe('מורה ב.');
  });

  it('opens on Sunday when it is Saturday', () => {
    saveSchedule(localStorage, SCHEDULE_FIXTURE);
    start(new Date(2026, 9, 24, 10, 0));

    expect(root.querySelector('.day-tab.on')?.textContent).toBe('ראשון');
    expect(root.querySelector('.slot.now')).toBeNull();
  });

  it('tapping a day tab shows that day', () => {
    saveSchedule(localStorage, SCHEDULE_FIXTURE);
    start(TUESDAY_8_20);

    root.querySelector<HTMLButtonElement>('.day-tab[data-day="5"]')!.click();

    expect(root.querySelector('.day-tab.on')?.textContent).toBe('שישי');
    expect(subjects()).toEqual(['יצירה', 'חינוך']);
    expect(root.querySelector('.slot.now')).toBeNull();
  });

  it('shows breaks as ribbons and colors lessons by subject', () => {
    saveSchedule(localStorage, SCHEDULE_FIXTURE);
    start(TUESDAY_8_20);

    expect([...root.querySelectorAll('.ribbon-title')].map((node) => node.textContent)).toEqual(['הפסקה', 'הפסקה קטנה']);
    expect(root.querySelector('.slot.now .lesson')!.classList.contains('tone-english')).toBe(true);
    expect(root.querySelector('.slot .slot-time')?.textContent).toBe('בוקר');
  });

  it('reloads when another window saves a timetable', () => {
    start(TUESDAY_8_20);
    saveSchedule(localStorage, SCHEDULE_FIXTURE);

    window.dispatchEvent(new StorageEvent('storage', { key: SCHEDULE_KEY }));

    expect(subjects()).toHaveLength(4);
  });

  it('back button calls onBack', () => {
    start(TUESDAY_8_20);
    root.querySelector<HTMLButtonElement>('.back')!.click();
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('offers a photo or typing when there is no timetable', () => {
    start(TUESDAY_8_20);

    expect([...root.querySelectorAll('.schedule-tools .tool')].map((node) => node.textContent)).toEqual([COPY.scheduleType, COPY.schedulePhotoAdd]);
  });

  it('lets a friend type a timetable from nothing', () => {
    start(TUESDAY_8_20);
    click('.tool-edit');
    expect(root.querySelector('.schedule-note')?.textContent).toBe(COPY.editDayEmpty);

    click('.tool-add');
    fillLesson({ subject: 'אנגלית', start: '08:00', end: '08:45', detail: 'מורה ד.' });
    click('.tool-add');
    fillLesson({ subject: 'מתמטיקה', start: '09:00', end: '09:45' });
    click('.tool-done');

    expect(subjects()).toEqual(['אנגלית', 'מתמטיקה']);
    expect(root.querySelector('.slot.now .subject')?.textContent).toBe('אנגלית');
    expect(root.querySelector('.slot.now .detail')?.textContent).toBe('מורה ד.');
    expect(storedSubjects(2)).toEqual(['אנגלית', 'מתמטיקה']);
    expect([...root.querySelectorAll('.schedule-tools .tool')].map((node) => node.textContent)).toEqual([COPY.scheduleEdit, COPY.schedulePhotoAdd]);
  });

  it('fills an empty slot on another day with that row\'s time', () => {
    start(TUESDAY_8_20);
    click('.tool-edit');
    click('.tool-add');
    fillLesson({ subject: 'אנגלית', start: '08:00', end: '08:45' });

    click('.day-tab[data-day="3"]');
    expect(root.querySelector('.edit-slot .lesson.empty-cell')).not.toBeNull();
    click('.edit-slot');
    expect(root.querySelector('.lesson-sheet h2')?.textContent).toBe(COPY.lessonNew);
    expect(root.querySelector<HTMLInputElement>('[name="start"]')!.value).toBe('08:00');
    expect(root.querySelector<HTMLButtonElement>('.lesson-sheet .del')!.hidden).toBe(true);
    fillLesson({ subject: 'מדעים' });

    expect(storedSubjects(3)).toEqual(['מדעים']);
    expect(storedSubjects(2)).toEqual(['אנגלית']);
    expect(loadSchedule(localStorage, 0).schedule!.slots).toHaveLength(1);
  });

  it('edits and deletes a lesson in her own timetable without touching other days', () => {
    saveSchedule(localStorage, SCHEDULE_FIXTURE);
    start(TUESDAY_8_20);
    click('.tool-edit');

    click('.edit-slot[data-slot="1"]');
    expect(root.querySelector<HTMLInputElement>('[name="subject"]')!.value).toBe('אנגלית');
    fillLesson({ subject: 'אנגלית מתקדמים' });
    expect(storedSubjects(2)).toEqual(['משחק', 'אנגלית מתקדמים', 'מתמטיקה', 'מדעים']);
    expect(loadSchedule(localStorage, 0).schedule!.slots).toHaveLength(SCHEDULE_FIXTURE.slots.length);

    click('.edit-slot[data-slot="3"]');
    click('.lesson-sheet .del');
    expect(storedSubjects(2)).toEqual(['משחק', 'אנגלית מתקדמים', 'מדעים']);
    expect(storedSubjects(0)).toContain('גאומטריה');
  });

  it('shows a chosen photo as the timetable, zooms it, and deletes it', async () => {
    start(TUESDAY_8_20);
    await choosePhoto();

    expect(loadSchedulePhoto(localStorage)).toBe('data:image/jpeg;base64,PHOTO');
    expect(root.querySelector('.schedule-photo:not(.compact) img')?.getAttribute('src')).toBe('data:image/jpeg;base64,PHOTO');
    expect(root.querySelector('.tool-photo')?.textContent).toBe(COPY.schedulePhotoReplace);

    click('.schedule-photo');
    const viewer = root.querySelector<HTMLElement>('.photo-viewer')!;
    expect(viewer.hidden).toBe(false);
    click('.photo-scroll img');
    expect(root.querySelector('.photo-scroll img')!.classList.contains('zoomed')).toBe(true);

    confirmAnswer = false;
    click('.photo-viewer .tool-danger');
    expect(loadSchedulePhoto(localStorage)).not.toBeNull();
    confirmAnswer = true;
    click('.photo-viewer .tool-danger');
    expect(loadSchedulePhoto(localStorage)).toBeNull();
    expect(viewer.hidden).toBe(true);
    expect(root.querySelector('.schedule-empty')).not.toBeNull();
  });

  it('keeps the photo small under a typed timetable and above the editor', async () => {
    saveSchedule(localStorage, SCHEDULE_FIXTURE);
    start(TUESDAY_8_20);
    await choosePhoto();

    expect(root.querySelector('.schedule-photo.compact')).not.toBeNull();
    expect(subjects()).toHaveLength(4);
    click('.tool-edit');
    expect(root.querySelector('.schedule-body')!.firstElementChild!.classList.contains('schedule-photo')).toBe(true);
  });

  it('says so when the phone has no room for the photo', async () => {
    const setItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === SCHEDULE_PHOTO_KEY) throw new DOMException('full', 'QuotaExceededError');
      setItem.call(this, key, value);
    });
    start(TUESDAY_8_20);
    await choosePhoto();

    expect(root.querySelector('.schedule-note.warn')?.textContent).toBe(COPY.photoTooBig);
    expect(root.querySelector('.schedule-photo')).toBeNull();
  });
});

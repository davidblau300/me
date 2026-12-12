import { SCHOOL_DAYS, daySlots, isCurrentSlot, subjectTone, type DayRow, type Schedule } from '../schedule/schedule';
import { COPY } from './copy';

const DAY_NAMES: readonly string[] = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי'];
const DETAIL_SEPARATOR = ' · ';

export function dayTabs(dayIndex: number): HTMLElement {
  const tabs = element('nav', 'day-tabs');
  for (let index = 0; index < SCHOOL_DAYS; index++) {
    const tab = element('button', 'day-tab', DAY_NAMES[index]) as HTMLButtonElement;
    tab.type = 'button';
    tab.dataset.day = String(index);
    tab.classList.toggle('on', index === dayIndex);
    tabs.append(tab);
  }
  return tabs;
}

/** The day as she reads it: lessons, breaks that still have a lesson after them, and the "now" badge. */
export function viewDay(schedule: Schedule, dayIndex: number, today: { dayIndex: number; now: Date }): HTMLElement[] {
  const isToday = dayIndex === today.dayIndex && today.now.getDay() === dayIndex;
  const rows = daySlots(schedule, dayIndex).map((row) => renderRow(row, isToday && isCurrentSlot(row.time, today.now)));
  return [dayTitle(dayIndex), ...rows];
}

/** The day while editing: every row of the week, empty ones included, each one tappable. */
export function editDay(schedule: Schedule, dayIndex: number): HTMLElement[] {
  const rows = schedule.slots.flatMap((slot, slotIndex): HTMLElement[] => {
    if (slot.kind === 'ribbon') return [ribbon(slot.title, slot.time)];
    const row = element('button', 'slot edit-slot') as HTMLButtonElement;
    row.type = 'button';
    row.dataset.slot = String(slotIndex);
    const cell = slot.cells[dayIndex];
    const card = element('div', cell ? `lesson tone-${subjectTone(cell[0])}` : 'lesson empty-cell');
    card.append(element('div', cell ? 'subject' : 'detail', cell ? cell[0] : COPY.lessonEmpty));
    if (cell && cell.length > 1) card.append(element('div', 'detail', cell.slice(1).join(DETAIL_SEPARATOR)));
    row.append(element('div', 'slot-time', slot.time || slot.label), card);
    return [row];
  });
  return [dayTitle(dayIndex), ...(rows.length > 0 ? rows : [element('p', 'schedule-note', COPY.editDayEmpty)])];
}

export function photoFigure(photo: string, compact: boolean): HTMLElement {
  const figure = element('figure', compact ? 'schedule-photo compact' : 'schedule-photo');
  const image = document.createElement('img');
  image.src = photo;
  image.alt = COPY.schedulePhotoAdd;
  figure.append(image, element('figcaption', 'photo-hint', COPY.schedulePhotoHint));
  return figure;
}

export function toolButtons(actions: ReadonlyArray<readonly [action: string, label: string]>): HTMLElement {
  const bar = element('div', 'schedule-tools');
  for (const [action, label] of actions) {
    const button = element('button', `tool tool-${action}`, label) as HTMLButtonElement;
    button.type = 'button';
    button.dataset.action = action;
    bar.append(button);
  }
  return bar;
}

export function element(tag: string, className: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function dayTitle(dayIndex: number): HTMLElement {
  return element('h2', 'schedule-day-title', `יום ${DAY_NAMES[dayIndex]}`);
}

function ribbon(title: string, time: string): HTMLElement {
  const node = element('div', 'ribbon');
  node.append(element('span', 'ribbon-title', title));
  if (time) node.append(element('span', 'ribbon-time', time));
  return node;
}

function renderRow(row: DayRow, isNow: boolean): HTMLElement {
  if (row.kind === 'ribbon') return ribbon(row.title, row.time);
  const slot = element('div', 'slot');
  slot.classList.toggle('now', isNow);
  const [subject, ...details] = row.lines;
  const lesson = element('div', `lesson tone-${subjectTone(subject)}`);
  lesson.append(element('div', 'subject', subject));
  if (details.length > 0) lesson.append(element('div', 'detail', details.join(DETAIL_SEPARATOR)));
  if (isNow) lesson.append(element('span', 'now-badge', COPY.scheduleNow));
  slot.append(element('div', 'slot-time', row.time || row.label), lesson);
  return slot;
}

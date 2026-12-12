import type { CalendarEvent } from '../domain/calendar';
import { dayTitle } from './calendarView';
import { COPY } from './copy';

export const WEEK_DAY_NAMES: readonly string[] = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

export interface WeekViewState {
  /** Sunday..Saturday date keys, from weekDates. */
  dates: readonly string[];
  selectedDay: number;
  todayDay: number;
  /** Entries of the selected day, already in display order. */
  entries: readonly CalendarEvent[];
  /** Date keys that have at least one entry. */
  filled: ReadonlySet<string>;
}

export function renderWeek(container: HTMLElement, state: WeekViewState): void {
  const tabs = element('nav', 'day-tabs');
  state.dates.forEach((dateKey, index) => {
    const tab = element('button', 'day-tab', WEEK_DAY_NAMES[index]) as HTMLButtonElement;
    tab.type = 'button';
    tab.dataset.day = String(index);
    tab.classList.toggle('on', index === state.selectedDay);
    tab.classList.toggle('today', index === state.todayDay);
    tab.classList.toggle('filled', state.filled.has(dateKey));
    tabs.append(tab);
  });

  const title = element('h2', 'schedule-day-title', dayTitle(state.dates[state.selectedDay]));
  const rows = state.entries.length > 0
    ? state.entries.map(renderEntry)
    : [element('p', 'schedule-empty', COPY.weekEmpty)];
  container.replaceChildren(tabs, title, ...rows);
}

function renderEntry(entry: CalendarEvent): HTMLElement {
  const slot = element('div', 'slot week-entry');
  slot.dataset.id = entry.id;
  const card = element('div', 'lesson');
  card.append(element('div', 'subject', entry.title));
  if (entry.note) card.append(element('div', 'detail', entry.note));
  slot.append(element('div', 'slot-time', entry.time), card);
  return slot;
}

function element(tag: string, className: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

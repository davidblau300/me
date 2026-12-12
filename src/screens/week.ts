import type { AppDeps, Mounted } from '../deps';
import { addEvent, datesWithEvents, deleteEvent, eventsOn, updateEvent, type EventList } from '../domain/calendar';
import { localDateKey } from '../domain/day';
import { dropEndedDays, weekDates } from '../domain/week';
import { loadPrefs } from '../storage/prefsStore';
import { WEEK_KEY, loadWeek, saveWeek } from '../storage/weekStore';
import { backButton } from '../ui/back';
import { CAST_ART, type CastArt } from '../ui/castArt';
import { COPY } from '../ui/copy';
import { bindPress } from '../ui/press';
import { createSheet } from '../ui/sheet';
import { renderWeek } from '../ui/weekView';

export const WEEK_DAY_CHECK_MS = 60_000;
const ENTRY_SELECTOR = '.week-entry';

export function mountWeek(root: HTMLElement, deps: AppDeps, onBack: () => void): Mounted {
  let list: EventList = { events: [] };
  let canPersist = false;
  let renderedDay = '';
  let selectedDay = deps.now().getDay();

  const shell = buildShell(onBack, CAST_ART[loadPrefs(deps.storage).cast]);
  root.replaceChildren(shell.app);

  const commit = (next: EventList): void => {
    if (next !== list && canPersist) saveWeek(deps.storage, next);
    list = next;
  };

  const render = (): void => {
    const now = deps.now();
    const todayKey = localDateKey(now);
    // A day that ended is cleared, and its tab now points to next week.
    commit(dropEndedDays(list, todayKey));
    renderedDay = todayKey;
    const dates = weekDates(now);
    renderWeek(shell.body, {
      dates,
      selectedDay,
      todayDay: now.getDay(),
      entries: eventsOn(list.events, dates[selectedDay]),
      filled: datesWithEvents(list.events),
    });
  };

  const reload = (): void => {
    const loaded = loadWeek(deps.storage, deps.now().getTime());
    list = loaded.list;
    canPersist = loaded.canPersist;
  };

  const selectedDate = (): string => weekDates(deps.now())[selectedDay];

  const sheet = createSheet(shell.app, {
    onSave: (draft, editingId) => {
      commit(editingId === null ? addEvent(list, selectedDate(), draft, deps.now(), deps.makeId) : updateEvent(list, editingId, draft));
      render();
    },
    onDelete: (id) => {
      commit(deleteEvent(list, id));
      render();
    },
    confirm: deps.confirm,
  }, { newTitle: COPY.sheetNewWeek, editTitle: COPY.sheetEditWeek, name: COPY.fieldWeekName });

  shell.body.addEventListener('click', (event) => {
    const tab = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-day]') : null;
    if (!tab?.dataset.day) return;
    selectedDay = Number(tab.dataset.day);
    render();
  });
  shell.fab.addEventListener('click', () => sheet.open(null));

  // A tap is enough to edit: this screen is for filling in, not ticking off.
  const openEntry = (row: HTMLElement): void => sheet.open(list.events.find((entry) => entry.id === row.dataset.id) ?? null);
  const unbindPress = bindPress(shell.body, { onTap: openEntry, onLongPress: openEntry }, ENTRY_SELECTOR);

  const renderIfNewDay = (): void => {
    if (localDateKey(deps.now()) !== renderedDay) render();
  };
  const onVisibility = (): void => {
    if (document.visibilityState === 'visible') renderIfNewDay();
  };
  // Another instance (browser tab vs installed app) saved: adopt its week so neither overwrites the other.
  const onStorage = (event: StorageEvent): void => {
    if (event.key !== WEEK_KEY && event.key !== null) return;
    reload();
    render();
  };
  const dayTimer = setInterval(renderIfNewDay, WEEK_DAY_CHECK_MS);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('storage', onStorage);

  reload();
  render();

  return {
    stop() {
      clearInterval(dayTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('storage', onStorage);
      unbindPress();
    },
  };
}

interface Shell {
  app: HTMLElement;
  body: HTMLElement;
  fab: HTMLButtonElement;
}

function buildShell(onBack: () => void, art: CastArt): Shell {
  const app = document.createElement('div');
  app.className = 'app minnie-theme';
  app.dataset.screen = 'week';

  const head = document.createElement('header');
  head.className = 'head schedule-head';
  const logo = document.createElement('span');
  logo.className = 'logo';
  logo.textContent = 'me';
  const mascot = document.createElement('span');
  mascot.className = 'mascot';
  mascot.innerHTML = art.scheduleMascot;
  const title = document.createElement('h1');
  title.className = 'week-title';
  title.textContent = COPY.routeWeek;
  head.append(backButton(onBack), logo, title, mascot);

  const body = document.createElement('main');
  body.className = 'feed schedule-body week-body';

  const fab = document.createElement('button');
  fab.type = 'button';
  fab.className = 'fab';
  fab.setAttribute('aria-label', COPY.addWeekLabel);
  fab.innerHTML = art.tasksFab;

  app.append(head, body, fab);
  return { app, body, fab };
}

import type { AppDeps, Mounted } from '../deps';
import { emptySchedule, lessonAt, putLesson, removeLesson, type LessonDraft } from '../schedule/edit';
import { schoolDayIndex, type Schedule } from '../schedule/schedule';
import { SCHEDULE_PHOTO_KEY, deleteSchedulePhoto, loadSchedulePhoto, saveSchedulePhoto } from '../storage/photoStore';
import { loadPrefs } from '../storage/prefsStore';
import { SCHEDULE_KEY, loadSchedule, saveSchedule } from '../storage/scheduleStore';
import { backButton } from '../ui/back';
import { CAST_ART, type CastArt } from '../ui/castArt';
import { COPY } from '../ui/copy';
import { createLessonSheet } from '../ui/lessonSheet';
import { shrinkPhoto } from '../ui/photo';
import { dayTabs, editDay, element, photoFigure, toolButtons, viewDay } from '../ui/scheduleView';

const NOW_CHECK_MS = 60_000;

export function mountSchedule(root: HTMLElement, deps: AppDeps, onBack: () => void): Mounted {
  let schedule: Schedule | null = null;
  let canPersist = false;
  let photo: string | null = null;
  let dayIndex = schoolDayIndex(deps.now());
  let editing = false;
  let editingSlot: number | null = null;
  let notice: string | null = null;

  const shell = buildShell(onBack, CAST_ART[loadPrefs(deps.storage).cast]);
  root.replaceChildren(shell.app);

  const reload = (): void => {
    const loaded = loadSchedule(deps.storage, deps.now().getTime());
    schedule = loaded.schedule;
    canPersist = loaded.canPersist;
    photo = loadSchedulePhoto(deps.storage);
  };

  const hasLessons = (): boolean => schedule !== null && schedule.slots.length > 0;

  const render = (): void => {
    const now = deps.now();
    const nodes: HTMLElement[] = [];
    if (notice) nodes.push(element('p', 'schedule-note warn', notice));
    if (editing) {
      if (photo) nodes.push(photoFigure(photo, true));
      nodes.push(dayTabs(dayIndex), ...editDay(schedule ?? emptySchedule(), dayIndex));
      nodes.push(toolButtons([['add', COPY.scheduleAddLesson], ['done', COPY.scheduleDone]]));
    } else if (!hasLessons() && !photo) {
      nodes.push(element('p', 'schedule-empty', COPY.scheduleEmpty));
      nodes.push(toolButtons([['edit', COPY.scheduleType], ['photo', COPY.schedulePhotoAdd]]));
    } else {
      if (hasLessons() && schedule) nodes.push(dayTabs(dayIndex), ...viewDay(schedule, dayIndex, { dayIndex: schoolDayIndex(now), now }));
      // With a typed timetable the photo is a small backup underneath; on its own it is the timetable.
      if (photo) nodes.push(photoFigure(photo, hasLessons()));
      nodes.push(toolButtons([
        ['edit', hasLessons() ? COPY.scheduleEdit : COPY.scheduleType],
        ['photo', photo ? COPY.schedulePhotoReplace : COPY.schedulePhotoAdd],
      ]));
    }
    shell.body.replaceChildren(...nodes);
  };

  const commit = (next: Schedule): void => {
    schedule = next;
    if (canPersist) saveSchedule(deps.storage, next);
    render();
  };

  const sheet = createLessonSheet(shell.app, {
    onSave: (draft) => commit(putLesson(schedule ?? emptySchedule(), dayIndex, draft, editingSlot)),
    onDelete: () => {
      if (schedule && editingSlot !== null) commit(removeLesson(schedule, editingSlot, dayIndex));
    },
    confirm: deps.confirm,
  });

  const viewer = buildViewer(shell.app);
  viewer.close.addEventListener('click', () => viewer.hide());
  viewer.remove.addEventListener('click', () => {
    if (!deps.confirm(COPY.photoDeleteConfirm)) return;
    deleteSchedulePhoto(deps.storage);
    photo = null;
    viewer.hide();
    render();
  });

  shell.fileInput.addEventListener('change', () => {
    const file = shell.fileInput.files?.[0];
    shell.fileInput.value = '';
    if (!file) return;
    void shrinkPhoto(file).then((dataUrl) => {
      if (saveSchedulePhoto(deps.storage, dataUrl)) {
        photo = dataUrl;
        notice = null;
      } else {
        notice = COPY.photoTooBig;
      }
    }, () => {
      notice = COPY.photoFailed;
    }).then(render);
  });

  shell.body.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const tab = target?.closest<HTMLElement>('[data-day]');
    if (tab?.dataset.day) {
      dayIndex = Number(tab.dataset.day);
      render();
      return;
    }
    const row = target?.closest<HTMLElement>('[data-slot]');
    if (row?.dataset.slot && schedule) {
      editingSlot = Number(row.dataset.slot);
      const lesson = lessonAt(schedule, editingSlot, dayIndex);
      sheet.open(lesson ?? blankAt(schedule, editingSlot), lesson === null);
      return;
    }
    if (target?.closest('.schedule-photo') && photo) {
      viewer.show(photo);
      return;
    }
    const action = target?.closest<HTMLElement>('[data-action]')?.dataset.action;
    notice = null;
    if (action === 'edit') editing = true;
    if (action === 'done') editing = false;
    if (action === 'photo') shell.fileInput.click();
    if (action === 'add') {
      editingSlot = null;
      sheet.open(null);
    }
    render();
  });

  const onStorage = (event: StorageEvent): void => {
    if (event.key !== SCHEDULE_KEY && event.key !== SCHEDULE_PHOTO_KEY && event.key !== null) return;
    reload();
    render();
  };
  // Keep the "now" highlight moving through the school day.
  const nowTimer = setInterval(render, NOW_CHECK_MS);
  window.addEventListener('storage', onStorage);

  reload();
  render();

  return {
    stop() {
      clearInterval(nowTimer);
      window.removeEventListener('storage', onStorage);
    },
  };
}

// An empty cell in an existing row: open the form with that row's time already filled in.
function blankAt(schedule: Schedule, slotIndex: number): LessonDraft {
  const [start = '', end = ''] = schedule.slots[slotIndex]?.time.split('-') ?? [];
  return { start, end, subject: '', detail: '' };
}

interface Viewer {
  show(photo: string): void;
  hide(): void;
  close: HTMLButtonElement;
  remove: HTMLButtonElement;
}

function buildViewer(app: HTMLElement): Viewer {
  const overlay = element('div', 'photo-viewer');
  overlay.hidden = true;
  const scroller = element('div', 'photo-scroll');
  const image = document.createElement('img');
  image.alt = COPY.schedulePhotoAdd;
  scroller.append(image);
  const tools = element('div', 'photo-viewer-tools');
  const close = element('button', 'tool', COPY.photoClose) as HTMLButtonElement;
  const remove = element('button', 'tool tool-danger', COPY.photoDelete) as HTMLButtonElement;
  close.type = 'button';
  remove.type = 'button';
  tools.append(close, remove);
  overlay.append(tools, scroller);
  app.append(overlay);
  // Tap to zoom in and pan by scrolling; tap again to fit the screen.
  image.addEventListener('click', () => image.classList.toggle('zoomed'));
  return {
    show(photo) {
      image.src = photo;
      image.classList.remove('zoomed');
      overlay.hidden = false;
    },
    hide() {
      overlay.hidden = true;
    },
    close,
    remove,
  };
}

interface Shell {
  app: HTMLElement;
  body: HTMLElement;
  fileInput: HTMLInputElement;
}

function buildShell(onBack: () => void, art: CastArt): Shell {
  const app = document.createElement('div');
  app.className = 'app minnie-theme';
  app.dataset.screen = 'schedule';

  const head = document.createElement('header');
  head.className = 'head schedule-head';
  const logo = document.createElement('span');
  logo.className = 'logo';
  logo.textContent = 'me';
  const mascot = document.createElement('span');
  mascot.className = 'mascot';
  mascot.innerHTML = art.scheduleMascot;
  head.append(backButton(onBack), logo, mascot);

  const body = document.createElement('main');
  body.className = 'feed schedule-body';

  // The phone offers its camera or photo library; the picture never leaves the phone.
  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = 'image/*';
  fileInput.hidden = true;
  fileInput.className = 'photo-input';

  app.append(head, body, fileInput);
  return { app, body, fileInput };
}

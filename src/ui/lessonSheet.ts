import type { LessonDraft } from '../schedule/edit';
import { COPY } from './copy';

const FOCUS_DELAY_MS = 250;

export interface LessonSheetHandlers {
  onSave: (draft: LessonDraft) => void;
  onDelete: () => void;
  confirm: (message: string) => boolean;
}

export interface LessonSheet {
  /** Opens for a lesson to edit (with a delete button), or for a new one, optionally with fields already filled. */
  open(lesson: LessonDraft | null, isNew?: boolean): void;
  close(): void;
}

export function createLessonSheet(root: HTMLElement, handlers: LessonSheetHandlers): LessonSheet {
  const scrim = document.createElement('div');
  scrim.className = 'scrim';
  const form = document.createElement('form');
  form.className = 'sheet lesson-sheet';
  form.autocomplete = 'off';
  form.noValidate = true;

  const grip = document.createElement('div');
  grip.className = 'grip';
  const heading = document.createElement('h2');
  const subject = field('subject', 'text', COPY.fieldSubject, 'name');
  const start = field('start', 'time', COPY.fieldStart);
  const end = field('end', 'time', COPY.fieldEnd);
  const detail = field('detail', 'text', COPY.fieldTeacher);
  const times = document.createElement('div');
  times.className = 'time-pair';
  times.append(wrap(start.nodes), wrap(end.nodes));

  const actions = document.createElement('div');
  actions.className = 'actions';
  const save = button('save', COPY.save, 'submit');
  const remove = button('del', COPY.remove, 'button');
  actions.append(save, remove);

  form.append(grip, heading, ...subject.nodes, times, ...detail.nodes, actions);
  root.append(scrim, form);

  const close = (): void => {
    form.classList.remove('open');
    scrim.classList.remove('open');
    subject.input.blur();
  };

  const open = (lesson: LessonDraft | null, isNew = lesson === null): void => {
    heading.textContent = isNew ? COPY.lessonNew : COPY.lessonEdit;
    subject.input.value = lesson?.subject ?? '';
    start.input.value = padTime(lesson?.start ?? '');
    end.input.value = padTime(lesson?.end ?? '');
    detail.input.value = lesson?.detail ?? '';
    remove.hidden = isNew;
    form.classList.add('open');
    scrim.classList.add('open');
    if (isNew) setTimeout(() => subject.input.focus(), FOCUS_DELAY_MS);
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!subject.input.value.trim()) return;
    handlers.onSave({ subject: subject.input.value, start: start.input.value, end: end.input.value, detail: detail.input.value });
    close();
  });
  remove.addEventListener('click', () => {
    if (!handlers.confirm(COPY.confirmDelete)) return;
    handlers.onDelete();
    close();
  });
  scrim.addEventListener('click', close);

  return { open, close };
}

// <input type="time"> only accepts "HH:MM"; timetables loaded from her link write "8:00".
function padTime(time: string): string {
  return /^\d:\d{2}$/.test(time) ? `0${time}` : time;
}

function field(name: string, type: string, labelText: string, className?: string) {
  const id = `lesson-${name}`;
  const label = document.createElement('label');
  label.htmlFor = id;
  label.textContent = labelText;
  const input = document.createElement('input');
  input.id = id;
  input.name = name;
  input.type = type;
  if (className) input.className = className;
  return { input, nodes: [label, input] as const };
}

function wrap(nodes: readonly HTMLElement[]): HTMLElement {
  const box = document.createElement('div');
  box.append(...nodes);
  return box;
}

function button(className: string, text: string, type: 'submit' | 'button'): HTMLButtonElement {
  const node = document.createElement('button');
  node.className = className;
  node.type = type;
  node.textContent = text;
  return node;
}

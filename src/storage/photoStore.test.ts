import { SCHEDULE_PHOTO_KEY, deleteSchedulePhoto, loadSchedulePhoto, saveSchedulePhoto } from './photoStore';

beforeEach(() => localStorage.clear());

describe('timetable photo store', () => {
  it('saves, loads and deletes a photo', () => {
    expect(loadSchedulePhoto(localStorage)).toBeNull();
    expect(saveSchedulePhoto(localStorage, 'data:image/jpeg;base64,AAAA')).toBe(true);
    expect(loadSchedulePhoto(localStorage)).toBe('data:image/jpeg;base64,AAAA');

    deleteSchedulePhoto(localStorage);
    expect(loadSchedulePhoto(localStorage)).toBeNull();
  });

  it('rejects anything that is not an image', () => {
    expect(saveSchedulePhoto(localStorage, 'javascript:alert(1)')).toBe(false);
    localStorage.setItem(SCHEDULE_PHOTO_KEY, 'not a photo');
    expect(loadSchedulePhoto(localStorage)).toBeNull();
  });

  it('reports when the phone is out of space', () => {
    const full = { ...localStorage, setItem: () => { throw new DOMException('full', 'QuotaExceededError'); } } as unknown as Storage;
    expect(saveSchedulePhoto(full, 'data:image/jpeg;base64,AAAA')).toBe(false);
  });
});

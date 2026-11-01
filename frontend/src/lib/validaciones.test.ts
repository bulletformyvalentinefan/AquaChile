import { afterEach, describe, expect, it, vi } from 'vitest';
import { hoyIso } from './validaciones';

describe('hoyIso', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('usa la fecha de Chile y no la de UTC', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-01T02:30:00Z'));

    expect(hoyIso()).toBe('2026-10-31');
  });
});

import { describe, expect, it } from 'vitest';
import { enlaceGoogleCalendar, enlaceHttps } from './enlaces';

describe('enlaces', () => {
  it('solo acepta https', () => {
    expect(enlaceHttps('https://aquachile.cl')).toBe('https://aquachile.cl/');
    expect(enlaceHttps('http://aquachile.cl')).toBeUndefined();
    expect(enlaceHttps('javascript:alert(1)')).toBeUndefined();
    expect(enlaceHttps(null)).toBeUndefined();
  });

  it('distingue Google Calendar de otros enlaces', () => {
    expect(enlaceGoogleCalendar('https://calendar.google.com/calendar/event?eid=1')).toContain('calendar.google.com');
    expect(enlaceGoogleCalendar('https://www.google.com/calendar/event?eid=1')).toContain('www.google.com');
    expect(enlaceGoogleCalendar('https://teams.microsoft.com/l/meetup-join/1')).toBeUndefined();
    expect(enlaceGoogleCalendar('https://www.google.com/search?q=1')).toBeUndefined();
  });
});

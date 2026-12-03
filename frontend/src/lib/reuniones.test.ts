import { afterEach, describe, expect, it, vi } from 'vitest';
import { estadoReunion, puedeEntrarReunion } from './reuniones';

const base = { fechaEntrevista: '2026-12-01', horaEntrevista: '10:00' };

afterEach(() => {
  vi.useRealTimers();
});

describe('estado de la reunión', () => {
  it('distingue programada, en curso y vencida en horario de Chile', () => {
    vi.useFakeTimers();

    vi.setSystemTime(new Date('2026-12-01T12:00:00Z')); // 09:00 en Chile
    expect(estadoReunion(base)).toBe('programada');

    vi.setSystemTime(new Date('2026-12-01T13:30:00Z')); // 10:30 en Chile
    expect(estadoReunion(base)).toBe('en_curso');

    vi.setSystemTime(new Date('2026-12-01T15:00:00Z')); // 12:00 en Chile
    expect(estadoReunion(base)).toBe('vencida');
  });

  it('prioriza el fin real de Teams y el cierre anticipado', () => {
    vi.setSystemTime(new Date('2026-12-01T12:00:00Z'));
    expect(estadoReunion({ ...base, reunionFinEn: '2026-12-01T13:10:00Z' })).toBe('finalizada');
    expect(estadoReunion({ ...base, resultadoProceso: 'Rechazado', fechaEntrevista: '2026-12-02' })).toBe('no_realizada');
    expect(estadoReunion({ fechaEntrevista: null, horaEntrevista: null })).toBe('sin');
  });

  it('solo permite entrar mientras la reunión está vigente', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T13:30:00Z'));
    expect(puedeEntrarReunion(base, 'https://teams.test/reunion')).toBe(true);
    expect(puedeEntrarReunion(base, null)).toBe(false);

    vi.setSystemTime(new Date('2026-12-01T15:00:00Z'));
    expect(puedeEntrarReunion(base, 'https://teams.test/reunion')).toBe(false);
  });
});

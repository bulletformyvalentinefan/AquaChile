import { describe, expect, it } from 'vitest';
import { construirICS, fechaUtc, uidEntrevista } from './notificaciones.ics.js';

const base = {
  solicitudId: 'abc-123',
  secuencia: 2,
  fecha: '2026-12-01',
  hora: '14:00',
  resumen: 'Entrevista; operador',
  descripcion: 'Linea 1\nLinea 2',
  asistente: 'ana@correo.test',
  ubicacion: 'https://teams.example/join?a=1,b=2',
  ahora: new Date('2026-11-23T15:00:00Z'),
};

describe('invitaciones .ics', () => {
  it('convierte hora de Chile a UTC con y sin horario de verano', () => {
    expect(fechaUtc('2026-12-01', '14:00').toISOString()).toBe('2026-12-01T17:00:00.000Z');
    expect(fechaUtc('2026-06-15', '14:00').toISOString()).toBe('2026-06-15T18:00:00.000Z');
  });

  it('usa un UID estable por solicitud', () => {
    expect(uidEntrevista('abc-123')).toBe('entrevista-abc-123@aquachile.plop.blog');
  });

  it('arma un REQUEST con CRLF, escape RFC y recordatorio de 30 minutos', () => {
    const ics = construirICS(base);
    const saltos = ics.match(/\n/g) ?? [];
    expect(saltos.length).toBe((ics.match(/\r\n/g) ?? []).length);
    expect(ics).toContain('METHOD:REQUEST');
    expect(ics).toContain('UID:entrevista-abc-123@aquachile.plop.blog');
    expect(ics).toContain('DTSTAMP:20261123T150000Z');
    expect(ics).toContain('DTSTART:20261201T170000Z');
    expect(ics).toContain('DTEND:20261201T180000Z');
    expect(ics).toContain('SEQUENCE:2');
    expect(ics).toContain('SUMMARY:Entrevista\\; operador');
    expect(ics).toContain('DESCRIPTION:Linea 1\\nLinea 2');
    expect(ics).toContain('LOCATION:https://teams.example/join?a=1\\,b=2');
    expect(ics).toContain('STATUS:CONFIRMED');
    expect(ics).toContain('TRIGGER:-PT30M');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('marca CANCEL sin alarma y con STATUS:CANCELLED', () => {
    const ics = construirICS({ ...base, metodo: 'CANCEL' });
    expect(ics).toContain('METHOD:CANCEL');
    expect(ics).toContain('STATUS:CANCELLED');
    expect(ics).not.toContain('VALARM');
  });
});

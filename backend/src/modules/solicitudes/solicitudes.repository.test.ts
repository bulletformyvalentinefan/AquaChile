import { describe, expect, it, vi } from 'vitest';
import type { Consultar } from '../../db.js';
import { crearRepoSolicitudes } from './solicitudes.repository.js';

const SOL = {
  id: 's1',
  candidatoId: 'c1',
  candidatoNombre: 'Pedro',
  cargo: 'Operador',
  familia: 'Operativo',
  estado: 'Pendiente',
  responsableId: null,
};

function repoFalso() {
  const consultar = vi.fn(async () => [{ ...SOL, existe: true }]) as unknown as Consultar;
  return { repo: crearRepoSolicitudes(consultar), consultar: vi.mocked(consultar) };
}

describe('repo de solicitudes', () => {
  it('construye los filtros del listado', async () => {
    const { repo, consultar } = repoFalso();
    await repo.listar({
      q: 'pedro',
      estado: 'En proceso',
      etapa: 'Entrevista Agendada',
      familia: 'Operativo',
      responsableId: 'e1',
      sinResponsable: 'true',
      estancadas: 'true',
      entrevista: 'proximos7',
      confirmacion: 'confirmada',
      evaluacionPendiente: 'true',
      jefaturaId: 'j1',
      desde: '2026-11-01',
      hasta: '2026-11-30',
      limit: 10,
      offset: 5,
    });
    const [sql, params] = consultar.mock.calls[0];
    expect(sql).toContain('extensions.unaccent');
    expect(sql).toContain("s.estado <> 'Finalizada'");
    expect(sql).toContain("(now() at time zone 'America/Santiago')::date");
    expect(sql).toContain('+ 7');
    expect(sql).not.toContain('current_date');
    expect(sql).toContain('requisiciones r');
    expect(sql).toContain('limit $');
    expect(params).toContain('%pedro%');
    expect(params).toEqual(expect.arrayContaining(['En proceso', 'Operativo', 'e1', 'confirmada', 'j1', '2026-11-01', '2026-11-30', 10, 5]));

    await repo.listar({ entrevista: 'hoy' });
    expect(consultar.mock.calls[1][0]).toContain("(now() at time zone 'America/Santiago')::date");
    expect(consultar.mock.calls[1][0]).not.toContain('current_date');

    await repo.listar({ sinResponsable: 'false' });
    expect(consultar.mock.calls[2][0]).toContain('s.responsable_id is not null');
  });

  it('lee y crea solicitudes', async () => {
    const { repo, consultar } = repoFalso();
    expect(await repo.obtener('s1')).toMatchObject({ id: 's1' });
    expect(await repo.esDeJefatura('s1', 'j1')).toBe(true);
    expect(await repo.obtenerPorMeetingId('meeting-1')).toMatchObject({ id: 's1' });
    expect(await repo.obtenerUltimaPorCandidato('c1')).toMatchObject({ id: 's1' });
    expect((await repo.crear({ candidatoId: 'c1', cargo: 'Operador', familia: 'Operativo' })).id).toBe('s1');
    expect(consultar.mock.calls.some(([sql]) => sql.includes('insert into solicitudes'))).toBe(true);
  });

  it('actualiza y marca los hitos del proceso', async () => {
    const { repo, consultar } = repoFalso();
    await repo.actualizar('s1', { etapaPlanner: 'Entrevista Agendada', observaciones: 'ok', desconocido: 'x' } as never, {
      estado: 'Pendiente',
      responsableId: null,
    });
    expect(consultar.mock.calls[0][0]).toContain('etapa_desde = now()');

    await repo.marcarSync('s1', { sharepointFolderId: 'f1', sharepointFolderUrl: 'u', sharepointFolderPath: 'p' });
    await repo.marcarSync('s1', {});
    await repo.marcarReunion('s1', { fechaEntrevista: '2026-11-30', horaEntrevista: '10:00', teamsMeetingId: 'm', joinWebUrl: 'j' });
    await repo.marcarEntrevista('s1', { fechaEntrevista: '2026-11-30', horaEntrevista: '10:00', calendarioTipo: 'google', calendarEventUrl: 'c', googleEventId: 'g' });
    await repo.cancelarEntrevista('s1');
    await repo.reagendar('s1', '2026-12-01', '11:00');
    await repo.marcarConfirmacion('s1', 'confirmada');
    await repo.marcarRecordatorioEnviado('s1');
    await repo.listarRecordatorios();
    await repo.marcarTranscripcion('s1', { status: 'disponible', url: 'u', texto: 'vtt' });
    await repo.marcarInformeIa('s1', 'listo');
    expect(await repo.cerrar('s1', { resultado: 'Contratado', motivo: 'ok' }, 'a1')).toMatchObject({ id: 's1' });

    const sqls = consultar.mock.calls.map(([sql]) => sql);
    expect(sqls.some((s) => s.includes('sharepoint_folder_id'))).toBe(true);
    expect(sqls.some((s) => s.includes('teams_meeting_id'))).toBe(true);
    expect(sqls.some((s) => s.includes("calendario_tipo = $4"))).toBe(true);
    expect(sqls.some((s) => s.includes('recordatorio_enviado = true'))).toBe(true);
    expect(sqls.some((s) => s.includes('transcript_status'))).toBe(true);
    expect(sqls.some((s) => s.includes('informe_ia_estado'))).toBe(true);
    expect(sqls.some((s) => s.includes("estado = 'Finalizada'"))).toBe(true);
  });
});

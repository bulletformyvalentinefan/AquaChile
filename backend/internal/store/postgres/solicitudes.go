package postgres

import (
	"context"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5/pgtype"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// Solicitudes lista las solicitudes de evaluación visibles para un usuario.
// El alcance por rol se resuelve en Go (defensa en profundidad) y las RLS
// protegen el acceso directo al Data API.
type Solicitudes struct {
	pool *Pool
}

// NuevasSolicitudes crea el repositorio sobre un pool existente.
func NuevasSolicitudes(pool *Pool) *Solicitudes {
	return &Solicitudes{pool: pool}
}

// Listar devuelve las solicitudes visibles y el total de coincidencias.
func (s *Solicitudes) Listar(ctx context.Context, usuario domain.Usuario, filtro domain.FiltroSolicitud) ([]domain.Solicitud, int, error) {
	_, perPage, offset := filtro.Paginacion()

	condiciones := []string{"s.deleted_at is null"}
	var argumentos []any

	// Alcance por rol: el analista solo ve las suyas, el evaluador las
	// asignadas o propias, jefatura y admin ven todas (ERS §4.3).
	switch usuario.Rol {
	case domain.RolAnalista:
		argumentos = append(argumentos, usuario.ID)
		condiciones = append(condiciones, fmt.Sprintf("s.analista_id = $%d", len(argumentos)))
	case domain.RolEvaluador:
		argumentos = append(argumentos, usuario.ID)
		condiciones = append(condiciones, fmt.Sprintf(
			"(s.evaluador_id = $%d or exists (select 1 from public.asignaciones a where a.solicitud_id = s.id and a.evaluador_id = $%d))",
			len(argumentos), len(argumentos)))
	}

	if estado := strings.TrimSpace(filtro.Estado); estado != "" {
		argumentos = append(argumentos, estado)
		condiciones = append(condiciones, fmt.Sprintf("s.estado::text = $%d", len(argumentos)))
	}
	if familia := strings.TrimSpace(filtro.Familia); familia != "" {
		argumentos = append(argumentos, familia)
		condiciones = append(condiciones, fmt.Sprintf("s.familia_cargo = $%d", len(argumentos)))
	}
	if busqueda := strings.TrimSpace(filtro.Busqueda); busqueda != "" {
		argumentos = append(argumentos, "%"+busqueda+"%")
		condiciones = append(condiciones, fmt.Sprintf(
			"(c.nombre_completo ilike $%d or s.nombre_cargo ilike $%d or s.reclutador_asignado ilike $%d)",
			len(argumentos), len(argumentos), len(argumentos)))
	}

	where := " where " + strings.Join(condiciones, " and ")

	contar := `
		select count(*)
		from public.solicitudes_evaluacion s
		left join public.candidatos c on c.id = s.candidato_id` + where
	var total int
	if err := s.pool.pool.QueryRow(ctx, contar, argumentos...).Scan(&total); err != nil {
		return nil, 0, fmt.Errorf("no se pudo contar las solicitudes: %w", err)
	}

	listar := `
		select s.id, s.candidato_id, coalesce(c.nombre_completo, ''), s.reclutador_asignado,
			s.analista_id, s.evaluador_id, s.origen::text, s.familia_cargo, s.nombre_cargo,
			s.ubicacion, coalesce(s.unidad, ''), s.ceco, s.requiere_referencias, s.referido,
			coalesce(s.aspectos, ''), coalesce(s.documento_ref, ''), s.estado::text,
			s.fecha_solicitud, s.fecha_entrevista, s.fecha_envio,
			coalesce(s.categoria::text, ''), coalesce(s.ajuste::text, ''), s.version
		from public.solicitudes_evaluacion s
		left join public.candidatos c on c.id = s.candidato_id` + where + `
		order by s.fecha_solicitud desc, s.created_at desc, s.id desc
		limit $` + fmt.Sprint(len(argumentos)+1) + ` offset $` + fmt.Sprint(len(argumentos)+2)

	argumentos = append(argumentos, perPage, offset)
	filas, err := s.pool.pool.Query(ctx, listar, argumentos...)
	if err != nil {
		return nil, 0, fmt.Errorf("no se pudo listar las solicitudes: %w", err)
	}
	defer filas.Close()

	solicitudes := make([]domain.Solicitud, 0, perPage)
	for filas.Next() {
		var item domain.Solicitud
		var candidatoID, analistaID, evaluadorID pgtype.UUID
		var origen, estado, categoria, ajuste string
		var fechaEntrevista, fechaEnvio pgtype.Timestamptz
		if err := filas.Scan(
			&item.ID, &candidatoID, &item.Nombre, &item.Reclutador,
			&analistaID, &evaluadorID, &origen, &item.Familia, &item.Cargo,
			&item.Ubicacion, &item.Unidad, &item.CECO, &item.RequiereReferencias, &item.Referido,
			&item.Aspectos, &item.DocumentoRef, &estado,
			&item.FechaSolicitud, &fechaEntrevista, &fechaEnvio,
			&categoria, &ajuste, &item.Version,
		); err != nil {
			return nil, 0, fmt.Errorf("no se pudo leer una solicitud: %w", err)
		}
		if candidatoID.Valid {
			id := domain.ID(candidatoID.Bytes)
			item.CandidatoID = &id
		}
		if analistaID.Valid {
			id := domain.ID(analistaID.Bytes)
			item.AnalistaID = &id
		}
		if evaluadorID.Valid {
			id := domain.ID(evaluadorID.Bytes)
			item.EvaluadorID = &id
		}
		if fechaEntrevista.Valid {
			valor := fechaEntrevista.Time
			item.FechaEntrevista = &valor
		}
		if fechaEnvio.Valid {
			valor := fechaEnvio.Time
			item.FechaEnvio = &valor
		}
		item.Origen = origen
		item.Estado = domain.EstadoFlujo(estado)
		item.Categoria = categoria
		item.Ajuste = ajuste
		solicitudes = append(solicitudes, item)
	}
	if err := filas.Err(); err != nil {
		return nil, 0, fmt.Errorf("no se pudo leer las solicitudes: %w", err)
	}

	return solicitudes, total, nil
}

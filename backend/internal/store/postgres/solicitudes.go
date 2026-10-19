package postgres

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// Solicitudes lee y escribe las solicitudes de evaluación. El alcance por rol
// se resuelve en Go (defensa en profundidad) y las RLS protegen el acceso
// directo al Data API. Toda escritura deja su evento de auditoría en la misma
// transacción.
type Solicitudes struct {
	pool *Pool
}

// NuevasSolicitudes crea el repositorio sobre un pool existente.
func NuevasSolicitudes(pool *Pool) *Solicitudes {
	return &Solicitudes{pool: pool}
}

// columnasSolicitud es la proyección común de lista y detalle.
const columnasSolicitud = `
	s.id, s.candidato_id, s.postulacion_id, coalesce(c.nombre_completo, ''), s.reclutador_asignado,
	s.analista_id, coalesce(ua.nombre, ''), s.evaluador_id, coalesce(ue.nombre, ''),
	coalesce((select array_agg(a.evaluador_id) from public.asignaciones a where a.solicitud_id = s.id), '{}'),
	s.origen::text, s.familia_cargo, s.nombre_cargo,
	s.ubicacion, coalesce(s.unidad, ''), s.ceco, s.requiere_referencias, s.referido,
	coalesce(s.aspectos, ''), coalesce(s.documento_ref, ''), s.estado::text,
	s.fecha_solicitud, s.fecha_entrevista, s.fecha_envio,
	coalesce(s.categoria::text, ''), coalesce(s.ajuste::text, ''), s.version`

const desdeSolicitud = `
	from public.solicitudes_evaluacion s
	left join public.candidatos c on c.id = s.candidato_id
	left join public.usuarios ua on ua.id = s.analista_id
	left join public.usuarios ue on ue.id = s.evaluador_id`

func escanearSolicitud(fila pgx.Row) (domain.Solicitud, error) {
	var item domain.Solicitud
	var candidatoID, postulacionID, analistaID, evaluadorID pgtype.UUID
	var asignados []pgtype.UUID
	var origen, estado, categoria, ajuste string
	var fechaEntrevista pgtype.Timestamptz
	var fechaEnvio pgtype.Date
	if err := fila.Scan(
		&item.ID, &candidatoID, &postulacionID, &item.Nombre, &item.Reclutador,
		&analistaID, &item.AnalistaNombre, &evaluadorID, &item.EvaluadorNombre,
		&asignados, &origen, &item.Familia, &item.Cargo,
		&item.Ubicacion, &item.Unidad, &item.CECO, &item.RequiereReferencias, &item.Referido,
		&item.Aspectos, &item.DocumentoRef, &estado,
		&item.FechaSolicitud, &fechaEntrevista, &fechaEnvio,
		&categoria, &ajuste, &item.Version,
	); err != nil {
		return domain.Solicitud{}, err
	}
	item.CandidatoID = idDe(candidatoID)
	item.PostulacionID = idDe(postulacionID)
	item.AnalistaID = idDe(analistaID)
	item.EvaluadorID = idDe(evaluadorID)
	for _, asignado := range asignados {
		if id := idDe(asignado); id != nil {
			item.Asignados = append(item.Asignados, *id)
		}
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
	return item, nil
}

func idDe(valor pgtype.UUID) *domain.ID {
	if !valor.Valid {
		return nil
	}
	id := domain.ID(valor.Bytes)
	return &id
}

// Listar devuelve las solicitudes visibles y el total de coincidencias.
func (s *Solicitudes) Listar(ctx context.Context, usuario domain.Usuario, filtro domain.FiltroSolicitud) ([]domain.Solicitud, int, error) {
	_, perPage, offset := filtro.Paginacion()

	condiciones := []string{"s.deleted_at is null"}
	var argumentos []any
	agregar := func(valor any, plantilla string) {
		argumentos = append(argumentos, valor)
		condiciones = append(condiciones, strings.ReplaceAll(plantilla, "$?", fmt.Sprintf("$%d", len(argumentos))))
	}

	// Alcance por rol: el analista solo ve las suyas, el evaluador las
	// asignadas o propias, jefatura y admin ven todas (ERS §4.3).
	switch usuario.Rol {
	case domain.RolAnalista:
		agregar(usuario.ID, "s.analista_id = $?")
	case domain.RolEvaluador:
		agregar(usuario.ID, "(s.evaluador_id = $? or exists (select 1 from public.asignaciones a where a.solicitud_id = s.id and a.evaluador_id = $?))")
	case domain.RolAdmin, domain.RolJefatura:
	default:
		return []domain.Solicitud{}, 0, nil
	}

	if estado := strings.TrimSpace(filtro.Estado); estado != "" {
		agregar(estado, "s.estado::text = $?")
	}
	if familia := strings.TrimSpace(filtro.Familia); familia != "" {
		agregar(familia, "s.familia_cargo = $?")
	}
	if reclutador := strings.TrimSpace(filtro.Reclutador); reclutador != "" {
		agregar(reclutador, "s.reclutador_asignado = $?")
	}
	switch categoria := strings.TrimSpace(filtro.Categoria); categoria {
	case "":
	case domain.CategoriaVacia:
		condiciones = append(condiciones, "s.categoria is null")
	default:
		agregar(categoria, "s.categoria::text = $?")
	}
	if busqueda := strings.TrimSpace(filtro.Busqueda); busqueda != "" {
		agregar("%"+escaparLike(busqueda)+"%",
			"(c.nombre_completo ilike $? or s.nombre_cargo ilike $? or s.reclutador_asignado ilike $?)")
	}

	where := " where " + strings.Join(condiciones, " and ")

	var total int
	if err := s.pool.pool.QueryRow(ctx, `select count(*)`+desdeSolicitud+where, argumentos...).Scan(&total); err != nil {
		return nil, 0, fmt.Errorf("no se pudo contar las solicitudes: %w", err)
	}

	listar := `select` + columnasSolicitud + desdeSolicitud + where + `
		order by s.fecha_solicitud desc, s.created_at desc
		limit $` + fmt.Sprint(len(argumentos)+1) + ` offset $` + fmt.Sprint(len(argumentos)+2)

	argumentos = append(argumentos, perPage, offset)
	filas, err := s.pool.pool.Query(ctx, listar, argumentos...)
	if err != nil {
		return nil, 0, fmt.Errorf("no se pudo listar las solicitudes: %w", err)
	}
	defer filas.Close()

	solicitudes := make([]domain.Solicitud, 0, perPage)
	for filas.Next() {
		item, err := escanearSolicitud(filas)
		if err != nil {
			return nil, 0, fmt.Errorf("no se pudo leer una solicitud: %w", err)
		}
		solicitudes = append(solicitudes, item)
	}
	if err := filas.Err(); err != nil {
		return nil, 0, fmt.Errorf("no se pudo leer las solicitudes: %w", err)
	}

	return solicitudes, total, nil
}

// escaparLike evita que % y _ del usuario actúen como comodines.
func escaparLike(texto string) string {
	return strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`).Replace(texto)
}

// PorID devuelve la solicitud vigente o domain.ErrNoEncontrado.
func (s *Solicitudes) PorID(ctx context.Context, id domain.ID) (domain.Solicitud, error) {
	return porID(ctx, s.pool.pool, id)
}

type consultor interface {
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

func porID(ctx context.Context, db consultor, id domain.ID) (domain.Solicitud, error) {
	fila := db.QueryRow(ctx, `select`+columnasSolicitud+desdeSolicitud+` where s.id = $1 and s.deleted_at is null`, id)
	solicitud, err := escanearSolicitud(fila)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.Solicitud{}, domain.ErrNoEncontrado
	}
	if err != nil {
		return domain.Solicitud{}, fmt.Errorf("no se pudo leer la solicitud: %w", err)
	}
	return solicitud, nil
}

// Crear guarda candidato (deduplicado por nombre), solicitud, documentos y
// evento en una sola transacción (REQ-API-12).
func (s *Solicitudes) Crear(ctx context.Context, nueva domain.NuevaSolicitud, documentos []domain.Documento, actor domain.ID) (domain.Solicitud, error) {
	var creada domain.Solicitud
	err := enTransaccion(ctx, s.pool, func(tx pgx.Tx) error {
		var candidato domain.ID
		err := tx.QueryRow(ctx, `
			insert into public.candidatos (nombre_completo, origen) values ($1, $2::origen_tipo)
			on conflict (nombre_normalizado) do update set updated_at = now()
			returning id`, nueva.NombreCandidato, nueva.Origen).Scan(&candidato)
		if err != nil {
			return fmt.Errorf("no se pudo registrar el candidato: %w", err)
		}

		id := domain.NewID()
		_, err = tx.Exec(ctx, `
			insert into public.solicitudes_evaluacion (
				id, candidato_id, analista_id, reclutador_asignado, familia_cargo, nombre_cargo,
				ubicacion, ceco, origen, requiere_referencias, referido, aspectos, estado
			) values ($1, $2, $3, $4, $5, $6, $7, $8, $9::origen_tipo, $10, $11, nullif($12, ''), 'Evaluacion_Recibida')`,
			id, candidato, actor, nueva.Reclutador, nueva.Familia, nueva.Cargo,
			nueva.Ubicacion, nueva.CECO, nueva.Origen, *nueva.RequiereReferencias, nueva.Referido, nueva.Aspectos)
		if err != nil {
			return fmt.Errorf("no se pudo crear la solicitud: %w", err)
		}

		for _, documento := range documentos {
			documento.SolicitudID = &id
			guardado, err := registrarDocumento(ctx, tx, documento)
			if err != nil {
				return err
			}
			if documento.Tipo == domain.DocumentoTipoCV {
				if _, err := tx.Exec(ctx, `update public.solicitudes_evaluacion set documento_ref = $2 where id = $1`,
					id, guardado.ID.String()); err != nil {
					return fmt.Errorf("no se pudo enlazar el CV: %w", err)
				}
			}
		}

		if err := auditar(ctx, tx, actor, "solicitud", id, "crear", &id, "", string(domain.FlujoEvaluacionRecibida), nil); err != nil {
			return err
		}

		creada, err = porID(ctx, tx, id)
		return err
	})
	return creada, err
}

// Actualizar aplica los cambios con bloqueo optimista por versión.
func (s *Solicitudes) Actualizar(ctx context.Context, id domain.ID, cambios domain.CambiosSolicitud, version int, actor domain.ID) (domain.Solicitud, error) {
	var actualizada domain.Solicitud
	err := enTransaccion(ctx, s.pool, func(tx pgx.Tx) error {
		actual, err := porID(ctx, tx, id)
		if err != nil {
			return err
		}

		sets := []string{"version = version + 1"}
		argumentos := []any{id, version}
		campos := map[string]any{}
		poner := func(columna string, valor any) {
			argumentos = append(argumentos, valor)
			sets = append(sets, fmt.Sprintf("%s = $%d", columna, len(argumentos)))
			campos[columna] = valor
		}
		if cambios.Reclutador != nil {
			poner("reclutador_asignado", strings.TrimSpace(*cambios.Reclutador))
		}
		if cambios.Familia != nil {
			familia, _ := domain.FamiliaCanonica(*cambios.Familia)
			poner("familia_cargo", familia)
		}
		if cambios.Cargo != nil {
			poner("nombre_cargo", strings.ToUpper(strings.TrimSpace(*cambios.Cargo)))
		}
		if cambios.Ubicacion != nil {
			poner("ubicacion", strings.TrimSpace(*cambios.Ubicacion))
		}
		if cambios.Unidad != nil {
			poner("unidad", strings.TrimSpace(*cambios.Unidad))
		}
		if cambios.CECO != nil {
			poner("ceco", strings.TrimSpace(*cambios.CECO))
		}
		if cambios.RequiereReferencias != nil {
			poner("requiere_referencias", *cambios.RequiereReferencias)
		}
		if cambios.Referido != nil {
			poner("referido", *cambios.Referido)
		}
		if cambios.Aspectos != nil {
			poner("aspectos", strings.ToUpper(strings.TrimSpace(*cambios.Aspectos)))
		}
		if cambios.FechaEntrevista != nil {
			var fecha *time.Time
			if *cambios.FechaEntrevista != "" {
				valor, _ := time.Parse(time.RFC3339, *cambios.FechaEntrevista)
				fecha = &valor
			}
			poner("fecha_entrevista", fecha)
		}
		if cambios.EvaluadorID != nil {
			poner("evaluador_id", *cambios.EvaluadorID)
		}

		etiqueta, err := tx.Exec(ctx, `update public.solicitudes_evaluacion set `+strings.Join(sets, ", ")+`
			where id = $1 and version = $2 and deleted_at is null`, argumentos...)
		if err != nil {
			return fmt.Errorf("no se pudo actualizar la solicitud: %w", err)
		}
		if etiqueta.RowsAffected() == 0 {
			return domain.ErrConflicto
		}

		if cambios.EvaluadorID != nil {
			if _, err := tx.Exec(ctx, `
				insert into public.asignaciones (solicitud_id, evaluador_id, asignado_por)
				values ($1, $2, $3) on conflict (solicitud_id, evaluador_id) do nothing`,
				id, *cambios.EvaluadorID, actor); err != nil {
				return fmt.Errorf("no se pudo registrar la asignación: %w", err)
			}
			if actual.EvaluadorID == nil || *actual.EvaluadorID != *cambios.EvaluadorID {
				texto := fmt.Sprintf("Se te asignó la evaluación de %s (%s).", actual.Nombre, actual.Cargo)
				if err := notificar(ctx, tx, *cambios.EvaluadorID, "asignacion", texto, &id); err != nil {
					return err
				}
			}
		}

		payload := map[string]any{"campos": nombresDe(campos)}
		if err := auditar(ctx, tx, actor, "solicitud", id, "editar", &id, "", "", payload); err != nil {
			return err
		}

		actualizada, err = porID(ctx, tx, id)
		return err
	})
	return actualizada, err
}

func nombresDe(campos map[string]any) []string {
	nombres := make([]string, 0, len(campos))
	for nombre := range campos {
		nombres = append(nombres, nombre)
	}
	return nombres
}

// Eliminar marca deleted_at (papelera) y audita el motivo (REQ-API-15).
func (s *Solicitudes) Eliminar(ctx context.Context, id domain.ID, motivo string, actor domain.ID) error {
	return enTransaccion(ctx, s.pool, func(tx pgx.Tx) error {
		etiqueta, err := tx.Exec(ctx, `
			update public.solicitudes_evaluacion set deleted_at = now(), version = version + 1
			where id = $1 and deleted_at is null`, id)
		if err != nil {
			return fmt.Errorf("no se pudo eliminar la solicitud: %w", err)
		}
		if etiqueta.RowsAffected() == 0 {
			return domain.ErrNoEncontrado
		}
		return auditar(ctx, tx, actor, "solicitud", id, "eliminar", &id, "", "", map[string]any{"motivo": motivo})
	})
}

// Transicionar mueve la solicitud con la máquina de estados de la base. La
// matriz por rol ya la validó el API (domain.ValidarTransicion).
func (s *Solicitudes) Transicionar(ctx context.Context, id domain.ID, destino domain.EstadoFlujo, motivo string, actor domain.ID) (domain.Solicitud, error) {
	var resultado domain.Solicitud
	err := enTransaccion(ctx, s.pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `select public.transicionar_solicitud($1, $2::estado_flujo_tipo, nullif($3, ''), $4)`,
			id, string(destino), motivo, actor); err != nil {
			return traducirErrorFuncion(err)
		}
		var err error
		resultado, err = porID(ctx, tx, id)
		if err != nil {
			return err
		}
		if resultado.AnalistaID != nil && *resultado.AnalistaID != actor {
			texto := fmt.Sprintf("%s pasó a %s.", resultado.Nombre, strings.ReplaceAll(string(destino), "_", " "))
			return notificar(ctx, tx, *resultado.AnalistaID, "transicion", texto, &id)
		}
		return nil
	})
	return resultado, err
}

// Evaluadores lista los evaluadores activos para la asignación.
func (s *Solicitudes) Evaluadores(ctx context.Context) ([]domain.Evaluador, error) {
	filas, err := s.pool.pool.Query(ctx, `
		select id, nombre from public.usuarios
		where rol in ('evaluador', 'admin') and activo order by nombre`)
	if err != nil {
		return nil, fmt.Errorf("no se pudo leer los evaluadores: %w", err)
	}
	defer filas.Close()
	evaluadores := []domain.Evaluador{}
	for filas.Next() {
		var evaluador domain.Evaluador
		if err := filas.Scan(&evaluador.ID, &evaluador.Nombre); err != nil {
			return nil, fmt.Errorf("no se pudo leer un evaluador: %w", err)
		}
		evaluadores = append(evaluadores, evaluador)
	}
	return evaluadores, filas.Err()
}

// enTransaccion ejecuta fn en una transacción y hace rollback si falla.
func enTransaccion(ctx context.Context, pool *Pool, fn func(pgx.Tx) error) error {
	tx, err := pool.pool.Begin(ctx)
	if err != nil {
		return fmt.Errorf("no se pudo iniciar la transacción: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if err := fn(tx); err != nil {
		return err
	}
	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("no se pudo confirmar la transacción: %w", err)
	}
	return nil
}

// auditar inserta un evento inmutable en la transacción en curso.
func auditar(ctx context.Context, tx pgx.Tx, actor domain.ID, entidad string, entidadID domain.ID, accion string,
	solicitudID *domain.ID, desde, hacia string, payload map[string]any) error {
	if payload == nil {
		payload = map[string]any{}
	}
	_, err := tx.Exec(ctx, `
		insert into public.eventos (actor_id, entidad, entidad_id, accion, solicitud_id, from_estado, to_estado, payload)
		values ($1, $2, $3, $4, $5, nullif($6, ''), nullif($7, ''), $8)`,
		actor, entidad, entidadID, accion, solicitudID, desde, hacia, payload)
	if err != nil {
		return fmt.Errorf("no se pudo registrar el evento de auditoría: %w", err)
	}
	return nil
}

// notificar crea una notificación persistente para un único destinatario.
func notificar(ctx context.Context, tx pgx.Tx, usuario domain.ID, tipo, texto string, solicitudID *domain.ID) error {
	_, err := tx.Exec(ctx, `
		insert into public.notificaciones (usuario_id, tipo, texto, solicitud_id) values ($1, $2, $3, $4)`,
		usuario, tipo, texto, solicitudID)
	if err != nil {
		return fmt.Errorf("no se pudo registrar la notificación: %w", err)
	}
	return nil
}

// traducirErrorFuncion convierte los raise de las funciones SQL en errores
// de dominio: P0002 = no encontrado; P0001 = regla de negocio.
func traducirErrorFuncion(err error) error {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		switch pgErr.Code {
		case "P0002":
			return domain.ErrNoEncontrado
		case "P0001":
			if strings.Contains(pgErr.Message, "Transición") {
				return domain.ErrTransicionInvalida
			}
			if strings.Contains(pgErr.Message, "No autorizado") {
				return domain.ErrNoAutorizado
			}
			return fmt.Errorf("%w: %s", domain.ErrEstadoInvalido, pgErr.Message)
		}
	}
	return err
}

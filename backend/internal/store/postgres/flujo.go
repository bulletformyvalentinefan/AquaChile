package postgres

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// Triaje acepta y rechaza postulaciones con las funciones transaccionales.
type Triaje struct {
	pool *Pool
}

// NuevoTriaje crea el repositorio sobre un pool existente.
func NuevoTriaje(pool *Pool) *Triaje {
	return &Triaje{pool: pool}
}

// Aceptar llama a aceptar_postulacion (idempotente: doble aceptación = una
// solicitud) y traspasa el CV de la postulación a la solicitud creada.
func (t *Triaje) Aceptar(ctx context.Context, postulacionID, actor domain.ID) (domain.Solicitud, error) {
	var solicitud domain.Solicitud
	err := enTransaccion(ctx, t.pool, func(tx pgx.Tx) error {
		var solicitudID domain.ID
		if err := tx.QueryRow(ctx, `select (public.aceptar_postulacion($1, $2)).id`, postulacionID, actor).
			Scan(&solicitudID); err != nil {
			return traducirErrorFuncion(err)
		}
		var cvID pgtype.UUID
		err := tx.QueryRow(ctx, `
			update public.documentos set solicitud_id = $1
			where postulacion_id = $2 and tipo = 'cv' and deleted_at is null
			returning id`, solicitudID, postulacionID).Scan(&cvID)
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return fmt.Errorf("no se pudo traspasar el CV: %w", err)
		}
		if id := idDe(cvID); id != nil {
			if _, err := tx.Exec(ctx, `
				update public.solicitudes_evaluacion set documento_ref = $2
				where id = $1 and documento_ref is null`, solicitudID, id.String()); err != nil {
				return fmt.Errorf("no se pudo enlazar el CV: %w", err)
			}
		}
		solicitud, err = porID(ctx, tx, solicitudID)
		return err
	})
	return solicitud, err
}

// Rechazar llama a rechazar_postulacion con el motivo de la lista cerrada.
func (t *Triaje) Rechazar(ctx context.Context, postulacionID domain.ID, motivo string, actor domain.ID) error {
	return enTransaccion(ctx, t.pool, func(tx pgx.Tx) error {
		var estado string
		err := tx.QueryRow(ctx, `select estado::text from public.postulaciones_publicas where id = $1 for update`, postulacionID).Scan(&estado)
		if errors.Is(err, pgx.ErrNoRows) {
			return domain.ErrNoEncontrado
		}
		if err != nil {
			return fmt.Errorf("no se pudo leer la postulación: %w", err)
		}
		// La función SQL no valida el estado: se exige aquí para no
		// "rechazar" una postulación ya aceptada o expirada.
		if estado != string(domain.PostulacionPendiente) {
			return domain.ErrEstadoInvalido
		}
		if _, err := tx.Exec(ctx, `select public.rechazar_postulacion($1, $2, $3)`, postulacionID, motivo, actor); err != nil {
			return traducirErrorFuncion(err)
		}
		return nil
	})
}

// Evaluaciones persiste el informe de selección.
type Evaluaciones struct {
	pool *Pool
}

// NuevasEvaluaciones crea el repositorio sobre un pool existente.
func NuevasEvaluaciones(pool *Pool) *Evaluaciones {
	return &Evaluaciones{pool: pool}
}

const columnasEvaluacion = `
	id, solicitud_id, evaluador_id, notas, competencias, evidencia, sintesis, fortalezas, brechas,
	coalesce(ajuste::text, ''), coalesce(categoria::text, ''), estado::text, aprobada_por, aprobada_at, updated_at`

func escanearEvaluacion(fila pgx.Row) (domain.Evaluacion, error) {
	var evaluacion domain.Evaluacion
	var competencias []byte
	var aprobadaPor pgtype.UUID
	var aprobadaAt pgtype.Timestamptz
	if err := fila.Scan(&evaluacion.ID, &evaluacion.SolicitudID, &evaluacion.EvaluadorID, &evaluacion.Notas,
		&competencias, &evaluacion.Evidencia, &evaluacion.Sintesis, &evaluacion.Fortalezas, &evaluacion.Brechas,
		&evaluacion.Ajuste, &evaluacion.Categoria, &evaluacion.Estado, &aprobadaPor, &aprobadaAt, &evaluacion.UpdatedAt,
	); err != nil {
		return domain.Evaluacion{}, err
	}
	evaluacion.Competencias = []domain.PuntajeCompetencia{}
	if len(competencias) > 0 {
		if err := json.Unmarshal(competencias, &evaluacion.Competencias); err != nil {
			return domain.Evaluacion{}, fmt.Errorf("competencias con formato inválido: %w", err)
		}
	}
	evaluacion.AprobadaPor = idDe(aprobadaPor)
	if aprobadaAt.Valid {
		valor := aprobadaAt.Time
		evaluacion.AprobadaAt = &valor
	}
	return evaluacion, nil
}

// Obtener devuelve la evaluación de la solicitud o ErrNoEncontrado.
func (e *Evaluaciones) Obtener(ctx context.Context, solicitudID domain.ID) (domain.Evaluacion, error) {
	evaluacion, err := escanearEvaluacion(e.pool.pool.QueryRow(ctx,
		`select`+columnasEvaluacion+` from public.evaluaciones where solicitud_id = $1`, solicitudID))
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.Evaluacion{}, domain.ErrNoEncontrado
	}
	if err != nil {
		return domain.Evaluacion{}, fmt.Errorf("no se pudo leer la evaluación: %w", err)
	}
	return evaluacion, nil
}

// Guardar hace upsert del borrador con guardar_evaluacion. Una evaluación ya
// aprobada no vuelve a borrador.
func (e *Evaluaciones) Guardar(ctx context.Context, borrador domain.Evaluacion, actor domain.ID) (domain.Evaluacion, error) {
	competencias, err := json.Marshal(borrador.Competencias)
	if err != nil {
		return domain.Evaluacion{}, err
	}
	var guardada domain.Evaluacion
	err = enTransaccion(ctx, e.pool, func(tx pgx.Tx) error {
		var estado string
		err := tx.QueryRow(ctx, `select estado::text from public.evaluaciones where solicitud_id = $1 for update`,
			borrador.SolicitudID).Scan(&estado)
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return fmt.Errorf("no se pudo leer la evaluación: %w", err)
		}
		if estado == domain.EvaluacionAprobada {
			return domain.ErrEstadoInvalido
		}
		if _, err := tx.Exec(ctx, `
			select public.guardar_evaluacion($1, $2, $3::jsonb, $4, $5, $6, $7, nullif($8, '')::ajuste_tipo, $9)`,
			borrador.SolicitudID, borrador.Notas, string(competencias), borrador.Evidencia, borrador.Sintesis,
			borrador.Fortalezas, borrador.Brechas, borrador.Ajuste, actor); err != nil {
			return traducirErrorFuncion(err)
		}
		guardada, err = escanearEvaluacion(tx.QueryRow(ctx,
			`select`+columnasEvaluacion+` from public.evaluaciones where solicitud_id = $1`, borrador.SolicitudID))
		return err
	})
	return guardada, err
}

// Aprobar ejecuta aprobar_evaluacion y avisa al analista dueño. Exige que la
// solicitud esté en Entrevista_Realizada (la función SQL no lo valida).
func (e *Evaluaciones) Aprobar(ctx context.Context, solicitudID domain.ID, categoria, ajuste string, actor domain.ID) (domain.Solicitud, error) {
	var solicitud domain.Solicitud
	err := enTransaccion(ctx, e.pool, func(tx pgx.Tx) error {
		var estado string
		err := tx.QueryRow(ctx, `
			select estado::text from public.solicitudes_evaluacion
			where id = $1 and deleted_at is null for update`, solicitudID).Scan(&estado)
		if errors.Is(err, pgx.ErrNoRows) {
			return domain.ErrNoEncontrado
		}
		if err != nil {
			return fmt.Errorf("no se pudo leer la solicitud: %w", err)
		}
		if estado != string(domain.FlujoEntrevistaRealizada) {
			return domain.ErrEstadoInvalido
		}
		if _, err := tx.Exec(ctx, `select public.aprobar_evaluacion($1, $2::categoria_tipo, nullif($3, '')::ajuste_tipo, $4)`,
			solicitudID, categoria, ajuste, actor); err != nil {
			return traducirErrorFuncion(err)
		}
		solicitud, err = porID(ctx, tx, solicitudID)
		if err != nil {
			return err
		}
		if solicitud.AnalistaID != nil && *solicitud.AnalistaID != actor {
			texto := fmt.Sprintf("Informe aprobado: %s (%s).", solicitud.Nombre, categoria)
			return notificar(ctx, tx, *solicitud.AnalistaID, "informe_aprobado", texto, &solicitudID)
		}
		return nil
	})
	return solicitud, err
}

// Documentos guarda la metadata de los archivos privados.
type Documentos struct {
	pool *Pool
}

// NuevosDocumentos crea el repositorio sobre un pool existente.
func NuevosDocumentos(pool *Pool) *Documentos {
	return &Documentos{pool: pool}
}

// storagePath guarda bucket y ruta juntos ("bucket/ruta") porque la tabla no
// tiene columna de bucket.
func storagePath(documento domain.Documento) string {
	return documento.Bucket + "/" + documento.StoragePath
}

func registrarDocumento(ctx context.Context, db consultor, documento domain.Documento) (domain.Documento, error) {
	if documento.ID.IsNil() {
		documento.ID = domain.NewID()
	}
	err := db.QueryRow(ctx, `
		insert into public.documentos (id, solicitud_id, postulacion_id, tipo, storage_path, nombre_original, mime, bytes, subido_por)
		values ($1, $2, $3, $4::documento_tipo, $5, $6, $7, $8, $9)
		returning created_at`,
		documento.ID, documento.SolicitudID, documento.PostulacionID, string(documento.Tipo), storagePath(documento),
		documento.NombreOriginal, documento.Mime, documento.Bytes, documento.SubidoPor).Scan(&documento.CreatedAt)
	if err != nil {
		return domain.Documento{}, fmt.Errorf("no se pudo registrar el documento: %w", err)
	}
	return documento, nil
}

// Registrar guarda la metadata de un documento ya subido.
func (d *Documentos) Registrar(ctx context.Context, documento domain.Documento) (domain.Documento, error) {
	return registrarDocumento(ctx, d.pool.pool, documento)
}

const columnasDocumento = `id, solicitud_id, postulacion_id, tipo::text, storage_path, nombre_original, mime, bytes, subido_por, created_at`

func escanearDocumento(fila pgx.Row) (domain.Documento, error) {
	var documento domain.Documento
	var solicitudID, postulacionID, subidoPor pgtype.UUID
	var tipo, ruta string
	if err := fila.Scan(&documento.ID, &solicitudID, &postulacionID, &tipo, &ruta,
		&documento.NombreOriginal, &documento.Mime, &documento.Bytes, &subidoPor, &documento.CreatedAt); err != nil {
		return domain.Documento{}, err
	}
	documento.SolicitudID = idDe(solicitudID)
	documento.PostulacionID = idDe(postulacionID)
	documento.SubidoPor = idDe(subidoPor)
	documento.Tipo = domain.TipoDocumento(tipo)
	documento.Bucket, documento.StoragePath = separarRuta(ruta)
	return documento, nil
}

func separarRuta(ruta string) (string, string) {
	for i := 0; i < len(ruta); i++ {
		if ruta[i] == '/' {
			return ruta[:i], ruta[i+1:]
		}
	}
	return "", ruta
}

// PorID devuelve el documento vigente o ErrNoEncontrado.
func (d *Documentos) PorID(ctx context.Context, id domain.ID) (domain.Documento, error) {
	documento, err := escanearDocumento(d.pool.pool.QueryRow(ctx,
		`select `+columnasDocumento+` from public.documentos where id = $1 and deleted_at is null`, id))
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.Documento{}, domain.ErrNoEncontrado
	}
	if err != nil {
		return domain.Documento{}, fmt.Errorf("no se pudo leer el documento: %w", err)
	}
	return documento, nil
}

// DeSolicitud lista los documentos vigentes de la solicitud.
func (d *Documentos) DeSolicitud(ctx context.Context, solicitudID domain.ID) ([]domain.Documento, error) {
	filas, err := d.pool.pool.Query(ctx, `select `+columnasDocumento+` from public.documentos
		where solicitud_id = $1 and deleted_at is null order by created_at`, solicitudID)
	if err != nil {
		return nil, fmt.Errorf("no se pudo listar los documentos: %w", err)
	}
	defer filas.Close()
	documentos := []domain.Documento{}
	for filas.Next() {
		documento, err := escanearDocumento(filas)
		if err != nil {
			return nil, fmt.Errorf("no se pudo leer un documento: %w", err)
		}
		documentos = append(documentos, documento)
	}
	return documentos, filas.Err()
}

// Eventos lee la auditoría.
type Eventos struct {
	pool *Pool
}

// NuevosEventos crea el repositorio sobre un pool existente.
func NuevosEventos(pool *Pool) *Eventos {
	return &Eventos{pool: pool}
}

// Listar devuelve la auditoría más reciente primero.
func (e *Eventos) Listar(ctx context.Context, filtro domain.FiltroEventos) ([]domain.Evento, int, error) {
	_, perPage, offset := filtro.Paginacion()
	where := ""
	argumentos := []any{}
	if filtro.SolicitudID != nil {
		argumentos = append(argumentos, *filtro.SolicitudID)
		where = " where e.solicitud_id = $1"
	}
	var total int
	if err := e.pool.pool.QueryRow(ctx, `select count(*) from public.eventos e`+where, argumentos...).Scan(&total); err != nil {
		return nil, 0, fmt.Errorf("no se pudo contar los eventos: %w", err)
	}
	argumentos = append(argumentos, perPage, offset)
	filas, err := e.pool.pool.Query(ctx, `
		select e.id, e.actor_id, coalesce(u.nombre, ''), e.entidad, e.entidad_id, e.accion, e.solicitud_id,
			coalesce(e.from_estado, ''), coalesce(e.to_estado, ''), e.created_at
		from public.eventos e left join public.usuarios u on u.id = e.actor_id`+where+`
		order by e.created_at desc, e.id desc
		limit $`+fmt.Sprint(len(argumentos)-1)+` offset $`+fmt.Sprint(len(argumentos)), argumentos...)
	if err != nil {
		return nil, 0, fmt.Errorf("no se pudo listar los eventos: %w", err)
	}
	defer filas.Close()
	eventos := []domain.Evento{}
	for filas.Next() {
		var evento domain.Evento
		var actor, entidadID, solicitudID pgtype.UUID
		if err := filas.Scan(&evento.ID, &actor, &evento.ActorNombre, &evento.Entidad, &entidadID, &evento.Accion,
			&solicitudID, &evento.FromEstado, &evento.ToEstado, &evento.CreatedAt); err != nil {
			return nil, 0, fmt.Errorf("no se pudo leer un evento: %w", err)
		}
		evento.ActorID = idDe(actor)
		evento.EntidadID = idDe(entidadID)
		evento.SolicitudID = idDe(solicitudID)
		eventos = append(eventos, evento)
	}
	return eventos, total, filas.Err()
}

// Notificaciones lee y marca las notificaciones de un usuario. Toda consulta
// filtra por usuario_id: no hay forma de leer las de otro (REQ-NOT-04).
type Notificaciones struct {
	pool *Pool
}

// NuevasNotificaciones crea el repositorio sobre un pool existente.
func NuevasNotificaciones(pool *Pool) *Notificaciones {
	return &Notificaciones{pool: pool}
}

const columnasNotificacion = `id, usuario_id, tipo, texto, solicitud_id, leida_at, created_at`

func escanearNotificacion(fila pgx.Row) (domain.Notificacion, error) {
	var notificacion domain.Notificacion
	var solicitudID pgtype.UUID
	var leida pgtype.Timestamptz
	if err := fila.Scan(&notificacion.ID, &notificacion.UsuarioID, &notificacion.Tipo, &notificacion.Texto,
		&solicitudID, &leida, &notificacion.CreatedAt); err != nil {
		return domain.Notificacion{}, err
	}
	notificacion.SolicitudID = idDe(solicitudID)
	if leida.Valid {
		valor := leida.Time
		notificacion.LeidaAt = &valor
	}
	return notificacion, nil
}

// Listar devuelve las 50 notificaciones más recientes del usuario.
func (n *Notificaciones) Listar(ctx context.Context, usuarioID domain.ID) ([]domain.Notificacion, error) {
	filas, err := n.pool.pool.Query(ctx, `select `+columnasNotificacion+` from public.notificaciones
		where usuario_id = $1 order by created_at desc limit 50`, usuarioID)
	if err != nil {
		return nil, fmt.Errorf("no se pudo listar las notificaciones: %w", err)
	}
	defer filas.Close()
	notificaciones := []domain.Notificacion{}
	for filas.Next() {
		notificacion, err := escanearNotificacion(filas)
		if err != nil {
			return nil, fmt.Errorf("no se pudo leer una notificación: %w", err)
		}
		notificaciones = append(notificaciones, notificacion)
	}
	return notificaciones, filas.Err()
}

// MarcarLeida persiste la lectura solo si la notificación es del usuario.
func (n *Notificaciones) MarcarLeida(ctx context.Context, id, usuarioID domain.ID) (domain.Notificacion, error) {
	notificacion, err := escanearNotificacion(n.pool.pool.QueryRow(ctx, `
		update public.notificaciones set leida_at = coalesce(leida_at, now())
		where id = $1 and usuario_id = $2 returning `+columnasNotificacion, id, usuarioID))
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.Notificacion{}, domain.ErrNoEncontrado
	}
	if err != nil {
		return domain.Notificacion{}, fmt.Errorf("no se pudo marcar la notificación: %w", err)
	}
	return notificacion, nil
}

// MarcarTodas marca como leídas todas las notificaciones del usuario.
func (n *Notificaciones) MarcarTodas(ctx context.Context, usuarioID domain.ID) error {
	if _, err := n.pool.pool.Exec(ctx, `
		update public.notificaciones set leida_at = now() where usuario_id = $1 and leida_at is null`, usuarioID); err != nil {
		return fmt.Errorf("no se pudo marcar las notificaciones: %w", err)
	}
	return nil
}

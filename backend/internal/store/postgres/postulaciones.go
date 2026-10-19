package postgres

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// Postulaciones persiste y lista las postulaciones del formulario público.
type Postulaciones struct {
	pool *Pool
}

// NuevasPostulaciones crea el repositorio sobre un pool existente.
func NuevasPostulaciones(pool *Pool) *Postulaciones {
	return &Postulaciones{pool: pool}
}

// Crear guarda la postulación. Si la clave de idempotencia ya existe,
// devuelve la existente sin crear un duplicado.
func (p *Postulaciones) Crear(ctx context.Context, postulacion domain.PostulacionPublica) (domain.PostulacionPublica, error) {
	if postulacion.ID.IsNil() {
		postulacion.ID = domain.NewID()
	}

	const insercion = `
		insert into public.postulaciones_publicas (
			id, nombre_completo, correo_hash, cargo_interes, familia_cargo,
			estado, ip_hash, idempotency_key, created_at, expires_at
		)
		values ($1, $2, $3, $4, $5, $6, $7, nullif($8, ''), $9, $10)
		on conflict (idempotency_key) do nothing
		returning id`

	// La postulación y la metadata de su CV se guardan juntas: no queda una
	// postulación confirmada sin su archivo (DEV-03).
	var id domain.ID
	err := enTransaccion(ctx, p.pool, func(tx pgx.Tx) error {
		if err := tx.QueryRow(ctx, insercion,
			postulacion.ID, postulacion.NombreCompleto, postulacion.CorreoHash,
			postulacion.CargoInteres, postulacion.FamiliaCargo, postulacion.Estado,
			postulacion.IPHash, postulacion.IdempotencyKey, postulacion.CreatedAt, postulacion.ExpiresAt,
		).Scan(&id); err != nil {
			return err
		}
		if postulacion.CV == nil {
			return nil
		}
		cv := *postulacion.CV
		cv.PostulacionID = &id
		guardado, err := registrarDocumento(ctx, tx, cv)
		if err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `update public.postulaciones_publicas set cv_ref = $2 where id = $1`, id, guardado.ID.String())
		return err
	})
	if errors.Is(err, pgx.ErrNoRows) {
		// Conflicto de idempotencia: devolvemos la fila ya existente.
		if postulacion.IdempotencyKey == "" {
			return domain.PostulacionPublica{}, fmt.Errorf("no se pudo guardar la postulación")
		}
		existente, ok := p.PorIdempotencyKey(ctx, postulacion.IdempotencyKey)
		if !ok {
			return domain.PostulacionPublica{}, fmt.Errorf("no se pudo guardar la postulación")
		}
		return existente, nil
	}
	if err != nil {
		return domain.PostulacionPublica{}, fmt.Errorf("no se pudo guardar la postulación: %w", err)
	}

	postulacion.ID = id
	return postulacion, nil
}

// PorIdempotencyKey busca una postulación por su clave de idempotencia.
func (p *Postulaciones) PorIdempotencyKey(ctx context.Context, clave string) (domain.PostulacionPublica, bool) {
	if strings.TrimSpace(clave) == "" {
		return domain.PostulacionPublica{}, false
	}

	const consulta = `
		select id, nombre_completo, correo_hash, cargo_interes, familia_cargo,
			estado::text, ip_hash, created_at, expires_at
		from public.postulaciones_publicas
		where idempotency_key = $1`

	var postulacion domain.PostulacionPublica
	var estado string
	err := p.pool.pool.QueryRow(ctx, consulta, clave).Scan(
		&postulacion.ID, &postulacion.NombreCompleto, &postulacion.CorreoHash,
		&postulacion.CargoInteres, &postulacion.FamiliaCargo, &estado,
		&postulacion.IPHash, &postulacion.CreatedAt, &postulacion.ExpiresAt,
	)
	if err != nil {
		return domain.PostulacionPublica{}, false
	}
	postulacion.Estado = domain.EstadoPostulacion(estado)
	postulacion.IdempotencyKey = clave
	return postulacion, true
}

// Listar devuelve las postulaciones del triaje y el total de coincidencias.
// El correo y la IP hasheados nunca se devuelven al cliente.
func (p *Postulaciones) Listar(ctx context.Context, filtro domain.FiltroPostulacion) ([]domain.VistaPostulacion, int, error) {
	_, perPage, offset := filtro.Paginacion()

	var condiciones []string
	var argumentos []any

	if estado := strings.TrimSpace(filtro.Estado); estado != "" {
		argumentos = append(argumentos, estado)
		condiciones = append(condiciones, fmt.Sprintf("estado::text = $%d", len(argumentos)))
	}
	if busqueda := strings.TrimSpace(filtro.Busqueda); busqueda != "" {
		argumentos = append(argumentos, "%"+escaparLike(busqueda)+"%")
		condiciones = append(condiciones, fmt.Sprintf("(nombre_completo ilike $%d or cargo_interes ilike $%d or familia_cargo ilike $%d)",
			len(argumentos), len(argumentos), len(argumentos)))
	}

	where := ""
	if len(condiciones) > 0 {
		where = " where " + strings.Join(condiciones, " and ")
	}

	contar := `select count(*) from public.postulaciones_publicas` + where
	var total int
	if err := p.pool.pool.QueryRow(ctx, contar, argumentos...).Scan(&total); err != nil {
		return nil, 0, fmt.Errorf("no se pudo contar las postulaciones: %w", err)
	}

	listar := `
		select id, nombre_completo, cargo_interes, familia_cargo, cv_ref,
			estado::text, coalesce(motivo_rechazo, ''), created_at, expires_at,
			decided_by, decided_at
		from public.postulaciones_publicas` + where + `
		order by created_at desc
		limit $` + fmt.Sprint(len(argumentos)+1) + ` offset $` + fmt.Sprint(len(argumentos)+2)

	argumentos = append(argumentos, perPage, offset)
	filas, err := p.pool.pool.Query(ctx, listar, argumentos...)
	if err != nil {
		return nil, 0, fmt.Errorf("no se pudo listar las postulaciones: %w", err)
	}
	defer filas.Close()

	vistas := make([]domain.VistaPostulacion, 0, perPage)
	for filas.Next() {
		var vista domain.VistaPostulacion
		var estado string
		var cvRef pgtype.Text
		var decidedBy pgtype.UUID
		var decidedAt pgtype.Timestamptz
		if err := filas.Scan(
			&vista.ID, &vista.NombreCompleto, &vista.CargoInteres, &vista.FamiliaCargo,
			&cvRef, &estado, &vista.MotivoRechazo, &vista.CreatedAt, &vista.ExpiresAt,
			&decidedBy, &decidedAt,
		); err != nil {
			return nil, 0, fmt.Errorf("no se pudo leer una postulación: %w", err)
		}
		vista.Estado = domain.EstadoPostulacion(estado)
		if cvRef.Valid {
			valor := cvRef.String
			vista.CVRef = &valor
		}
		if decidedBy.Valid {
			id := domain.ID(decidedBy.Bytes)
			vista.DecidedBy = &id
		}
		if decidedAt.Valid {
			valor := decidedAt.Time
			vista.DecidedAt = &valor
		}
		vista.SLAVencido = vista.Estado == domain.PostulacionPendiente &&
			time.Since(vista.CreatedAt) > domain.SLAVentana
		vistas = append(vistas, vista)
	}
	if err := filas.Err(); err != nil {
		return nil, 0, fmt.Errorf("no se pudo leer las postulaciones: %w", err)
	}

	return vistas, total, nil
}

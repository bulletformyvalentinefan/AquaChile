package postgres

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// Metricas resume la operación real de solicitudes. No hay cifras fijas:
// todo se calcula sobre la tabla (REQ-MET-01 a REQ-MET-05).
type Metricas struct {
	pool interface {
		Query(context.Context, string, ...any) (pgx.Rows, error)
		QueryRow(context.Context, string, ...any) pgx.Row
	}
}

// NuevasMetricas crea el repositorio sobre un pool existente.
func NuevasMetricas(pool *Pool) *Metricas {
	return &Metricas{pool: pool.pool}
}

// Calcular devuelve el resumen de métricas en el rango indicado. El rango
// es inclusivo y se interpreta sobre fecha_solicitud.
func (m *Metricas) Calcular(ctx context.Context, usuario domain.Usuario, desde, hasta time.Time) (domain.ResumenMetricas, error) {
	resumen := domain.ResumenMetricas{
		PorCategoria:     []domain.ConteoCategoria{},
		PorFamiliaOrigen: []domain.ConteoFamiliaOrigen{},
		PorReclutador:    []domain.ConteoReclutador{},
		PorMes:           []domain.PuntoMensual{},
	}

	condiciones := " where deleted_at is null"
	var argumentos []any
	// Mismo alcance que el listado: analista ve propias; admin y jefatura, todas.
	if usuario.Rol == domain.RolAnalista {
		argumentos = append(argumentos, usuario.ID)
		condiciones += fmt.Sprintf(" and analista_id = $%d", len(argumentos))
	}
	if !desde.IsZero() {
		argumentos = append(argumentos, desde)
		condiciones += fmt.Sprintf(" and fecha_solicitud >= $%d", len(argumentos))
	}
	if !hasta.IsZero() {
		argumentos = append(argumentos, hasta)
		condiciones += fmt.Sprintf(" and fecha_solicitud <= $%d", len(argumentos))
	}

	total := `select count(*) from public.solicitudes_evaluacion` + condiciones
	if err := m.pool.QueryRow(ctx, total, argumentos...).Scan(&resumen.Total); err != nil {
		return domain.ResumenMetricas{}, fmt.Errorf("no se pudo contar las solicitudes: %w", err)
	}

	porCategoria := `
		select coalesce(categoria::text, 'Sin categoría'), count(*)
		from public.solicitudes_evaluacion` + condiciones + `
		group by 1 order by 2 desc`
	filas, err := m.pool.Query(ctx, porCategoria, argumentos...)
	if err != nil {
		return domain.ResumenMetricas{}, fmt.Errorf("no se pudieron leer las categorías: %w", err)
	}
	for filas.Next() {
		var conteo domain.ConteoCategoria
		if err := filas.Scan(&conteo.Categoria, &conteo.Cantidad); err != nil {
			filas.Close()
			return domain.ResumenMetricas{}, fmt.Errorf("no se pudo leer una categoría: %w", err)
		}
		resumen.PorCategoria = append(resumen.PorCategoria, conteo)
	}
	filas.Close()
	if err := filas.Err(); err != nil {
		return domain.ResumenMetricas{}, fmt.Errorf("no se pudieron leer las categorías: %w", err)
	}

	porFamilia := `
		select familia_cargo, origen::text, count(*)
		from public.solicitudes_evaluacion` + condiciones + `
		group by 1, 2 order by 3 desc, 1`
	filas, err = m.pool.Query(ctx, porFamilia, argumentos...)
	if err != nil {
		return domain.ResumenMetricas{}, fmt.Errorf("no se pudo leer el desglose por familia: %w", err)
	}
	for filas.Next() {
		var conteo domain.ConteoFamiliaOrigen
		if err := filas.Scan(&conteo.Familia, &conteo.Origen, &conteo.Cantidad); err != nil {
			filas.Close()
			return domain.ResumenMetricas{}, fmt.Errorf("no se pudo leer un desglose por familia: %w", err)
		}
		resumen.PorFamiliaOrigen = append(resumen.PorFamiliaOrigen, conteo)
	}
	filas.Close()
	if err := filas.Err(); err != nil {
		return domain.ResumenMetricas{}, fmt.Errorf("no se pudo leer el desglose por familia: %w", err)
	}

	porReclutador := `
		select reclutador_asignado, count(*)
		from public.solicitudes_evaluacion` + condiciones + `
		group by 1 order by 2 desc`
	filas, err = m.pool.Query(ctx, porReclutador, argumentos...)
	if err != nil {
		return domain.ResumenMetricas{}, fmt.Errorf("no se pudo leer la carga por reclutador: %w", err)
	}
	for filas.Next() {
		var conteo domain.ConteoReclutador
		if err := filas.Scan(&conteo.Reclutador, &conteo.Cantidad); err != nil {
			filas.Close()
			return domain.ResumenMetricas{}, fmt.Errorf("no se pudo leer una carga por reclutador: %w", err)
		}
		resumen.PorReclutador = append(resumen.PorReclutador, conteo)
	}
	filas.Close()
	if err := filas.Err(); err != nil {
		return domain.ResumenMetricas{}, fmt.Errorf("no se pudo leer la carga por reclutador: %w", err)
	}

	porMes := `
		select to_char(date_trunc('month', fecha_solicitud), 'YYYY-MM'), count(*)
		from public.solicitudes_evaluacion` + condiciones + `
		group by 1 order by 1`
	filas, err = m.pool.Query(ctx, porMes, argumentos...)
	if err != nil {
		return domain.ResumenMetricas{}, fmt.Errorf("no se pudo leer la tendencia mensual: %w", err)
	}
	for filas.Next() {
		var punto domain.PuntoMensual
		if err := filas.Scan(&punto.Mes, &punto.Cantidad); err != nil {
			filas.Close()
			return domain.ResumenMetricas{}, fmt.Errorf("no se pudo leer un punto mensual: %w", err)
		}
		resumen.PorMes = append(resumen.PorMes, punto)
	}
	filas.Close()
	if err := filas.Err(); err != nil {
		return domain.ResumenMetricas{}, fmt.Errorf("no se pudo leer la tendencia mensual: %w", err)
	}

	// Timing promedio: días entre la solicitud y el envío del informe. Ambas
	// columnas son date, así que su resta ya entrega días. Los nulos no se
	// inventan, se ignoran (REQ-MET-05).
	timing := `
		select avg((fecha_envio - fecha_solicitud)::numeric)
		from public.solicitudes_evaluacion` + condiciones + ` and fecha_envio is not null`
	var promedio *float64
	if err := m.pool.QueryRow(ctx, timing, argumentos...).Scan(&promedio); err != nil {
		return domain.ResumenMetricas{}, fmt.Errorf("no se pudo leer el timing promedio: %w", err)
	}
	resumen.TimingPromedio = promedio

	return resumen, nil
}

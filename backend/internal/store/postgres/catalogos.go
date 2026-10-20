package postgres

import (
	"context"
	"fmt"
	"strings"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// Catalogos lee los catálogos sembrados por las migraciones.
type Catalogos struct {
	pool *Pool
}

// NuevosCatalogos crea el repositorio sobre un pool existente.
func NuevosCatalogos(pool *Pool) *Catalogos {
	return &Catalogos{pool: pool}
}

// Familias devuelve las familias de cargo ordenadas.
func (c *Catalogos) Familias(ctx context.Context) ([]string, error) {
	const consulta = `select nombre_familia from public.familias_cargo_plantillas order by nombre_familia`
	filas, err := c.pool.pool.Query(ctx, consulta)
	if err != nil {
		return nil, fmt.Errorf("no se pudo leer las familias: %w", err)
	}
	defer filas.Close()

	familias := make([]string, 0, 14)
	for filas.Next() {
		var nombre string
		if err := filas.Scan(&nombre); err != nil {
			return nil, fmt.Errorf("no se pudo leer una familia: %w", err)
		}
		familias = append(familias, nombre)
	}
	if err := filas.Err(); err != nil {
		return nil, fmt.Errorf("no se pudo leer las familias: %w", err)
	}
	return familias, nil
}

// EstadosFlujo devuelve los estados del Planner ordenados.
func (c *Catalogos) EstadosFlujo(ctx context.Context) ([]domain.EstadoCatalogo, error) {
	const consulta = `select nombre::text, orden from public.estados_flujo order by orden`
	filas, err := c.pool.pool.Query(ctx, consulta)
	if err != nil {
		return nil, fmt.Errorf("no se pudo leer los estados: %w", err)
	}
	defer filas.Close()

	estados := make([]domain.EstadoCatalogo, 0, 4)
	for filas.Next() {
		var estado domain.EstadoCatalogo
		if err := filas.Scan(&estado.Nombre, &estado.Orden); err != nil {
			return nil, fmt.Errorf("no se pudo leer un estado: %w", err)
		}
		estados = append(estados, estado)
	}
	if err := filas.Err(); err != nil {
		return nil, fmt.Errorf("no se pudo leer los estados: %w", err)
	}
	return estados, nil
}

// Ubicaciones devuelve las ubicaciones distintas registradas.
func (c *Catalogos) Ubicaciones(ctx context.Context) ([]string, error) {
	const consulta = `
		select distinct ubicacion from public.solicitudes_evaluacion
		where ubicacion <> '' order by ubicacion`
	return c.textos(ctx, consulta, "ubicaciones")
}

// Reclutadores devuelve los reclutadores distintos registrados.
func (c *Catalogos) Reclutadores(ctx context.Context) ([]string, error) {
	const consulta = `
		select distinct reclutador_asignado from public.solicitudes_evaluacion
		where reclutador_asignado <> '' order by reclutador_asignado`
	return c.textos(ctx, consulta, "reclutadores")
}

func (c *Catalogos) textos(ctx context.Context, consulta, etiqueta string) ([]string, error) {
	filas, err := c.pool.pool.Query(ctx, consulta)
	if err != nil {
		return nil, fmt.Errorf("no se pudo leer los %s: %w", etiqueta, err)
	}
	defer filas.Close()

	valor := make([]string, 0, 8)
	for filas.Next() {
		var texto string
		if err := filas.Scan(&texto); err != nil {
			return nil, fmt.Errorf("no se pudo leer un %s: %w", etiqueta, err)
		}
		valor = append(valor, texto)
	}
	if err := filas.Err(); err != nil {
		return nil, fmt.Errorf("no se pudo leer los %s: %w", etiqueta, err)
	}
	return valor, nil
}

// Competiciones devuelve el catálogo de competencias cualquier evaluación.
func (c *Catalogos) Competiciones(ctx context.Context) ([]string, error) {
	return []string{}, nil
}

// Motivos devuelve los motivos de rechazo registrados.
func (c *Catalogos) Motivos(ctx context.Context) ([]string, error) {
	const consulta = `
		select distinct motivo_rechazo from public.postulaciones_publicas
		where motivo_rechazo is not null and btrim(motivo_rechazo) <> ''
		order by motivo_rechazo`
	return c.textos(ctx, consulta, "motivos")
}

// NormalizarFamilia devuelve la forma canónica de una familia del catálogo.
func NormalizarFamilia(nombre string) string {
	return strings.ToUpper(strings.Join(strings.Fields(nombre), " "))
}

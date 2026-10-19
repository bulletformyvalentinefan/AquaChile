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

// Ubicaciones devuelve las ubicaciones canónicas más las registradas. Sin
// la base canónica, una base nueva no tendría opciones para crear solicitudes.
func (c *Catalogos) Ubicaciones(ctx context.Context) ([]string, error) {
	const consulta = `
		select distinct ubicacion from public.solicitudes_evaluacion
		where ubicacion <> '' and ubicacion <> 'Por definir' order by ubicacion`
	registradas, err := c.textos(ctx, consulta, "ubicaciones")
	if err != nil {
		return nil, err
	}
	return domain.UnirCatalogo(domain.UbicacionesCanonicas, registradas), nil
}

// Reclutadores devuelve los reclutadores canónicos más los registrados.
func (c *Catalogos) Reclutadores(ctx context.Context) ([]string, error) {
	const consulta = `
		select distinct reclutador_asignado from public.solicitudes_evaluacion
		where reclutador_asignado <> '' and reclutador_asignado <> 'Por asignar' order by reclutador_asignado`
	registrados, err := c.textos(ctx, consulta, "reclutadores")
	if err != nil {
		return nil, err
	}
	return domain.UnirCatalogo(domain.ReclutadoresCanonicos, registrados), nil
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

// Competiciones devuelve las 5 competencias de la plantilla del informe.
// Antes devolvía una lista vacía y el informe no tenía qué evaluar.
func (c *Catalogos) Competiciones(context.Context) ([]string, error) {
	return append([]string(nil), domain.CompetenciasCanonicas...), nil
}

// Motivos devuelve la lista cerrada de motivos de rechazo (RF-TRI-03). Antes
// se armaba con los rechazos ya registrados, así que una base nueva no tenía
// ningún motivo y no se podía rechazar.
func (c *Catalogos) Motivos(context.Context) ([]string, error) {
	return append([]string(nil), domain.MotivosRechazo...), nil
}

// NormalizarFamilia devuelve la forma canónica de una familia del catálogo.
func NormalizarFamilia(nombre string) string {
	return strings.ToUpper(strings.Join(strings.Fields(nombre), " "))
}

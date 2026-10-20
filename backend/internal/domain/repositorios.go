package domain

import (
	"context"
	"time"
)

// PostulacionListadoRepositorio lista las postulaciones del triaje.
type PostulacionListadoRepositorio interface {
	// Listar devuelve las postulaciones que cumplen el filtro y el total de
	// coincidencias, para la paginación.
	Listar(ctx context.Context, filtro FiltroPostulacion) ([]VistaPostulacion, int, error)
}

// SolicitudListadoRepositorio lista las solicitudes visibles para un usuario.
type SolicitudListadoRepositorio interface {
	// Listar acota el resultado según el alcance del rol del usuario.
	Listar(ctx context.Context, usuario Usuario, filtro FiltroSolicitud) ([]Solicitud, int, error)
}

// CatalogoRepositorio expone los catálogos del sistema.
type CatalogoRepositorio interface {
	Familias(ctx context.Context) ([]string, error)
	EstadosFlujo(ctx context.Context) ([]EstadoCatalogo, error)
	Ubicaciones(ctx context.Context) ([]string, error)
	Reclutadores(ctx context.Context) ([]string, error)
	Competiciones(ctx context.Context) ([]string, error)
	Motivos(ctx context.Context) ([]string, error)
}

// MetricasRepositorio calcula los agregados del dashboard.
type MetricasRepositorio interface {
	// Calcular devuelve el resumen visible para el usuario en el rango inclusivo.
	Calcular(ctx context.Context, usuario Usuario, desde, hasta time.Time) (ResumenMetricas, error)
}

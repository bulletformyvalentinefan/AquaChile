package api

import (
	"context"
	"log/slog"
	"net/http"
	"time"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/config"
	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// Checker verifica una dependencia externa (base de datos, almacenamiento).
type Checker interface {
	Check(ctx context.Context) error
}

// Readiness agrupa los chequeos de dependencias del servicio.
type Readiness struct {
	Database Checker
	Storage  Checker
}

type handler struct {
	config    config.Config
	logger    *slog.Logger
	readiness Readiness

	postulaciones        domain.PostulacionRepositorio
	postulacionesListado domain.PostulacionListadoRepositorio
	solicitudesListado   domain.SolicitudListadoRepositorio
	catalogosRepo        domain.CatalogoRepositorio
	metricasRepo         domain.MetricasRepositorio
	triaje               domain.TriajeRepositorio
	solicitudes          domain.SolicitudRepositorio
	evaluaciones         domain.EvaluacionRepositorio
	documentos           domain.DocumentoRepositorio
	eventos              domain.EventoRepositorio
	notificaciones       domain.NotificacionRepositorio
	almacen              domain.Almacenamiento
	limitador            *Limitador
	piiSecret            string
	ahora                func() time.Time
}

type healthCheck struct {
	Name   string `json:"name"`
	Status string `json:"status"`
	Error  string `json:"error,omitempty"`
}

func (h *handler) healthz(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"status":  "ok",
		"service": "aquachile-api",
	})
}

func (h *handler) readyz(w http.ResponseWriter, r *http.Request) {
	checks := []healthCheck{{Name: "api", Status: "ok"}}
	status := http.StatusOK
	statusText := "ok"

	dependencies := []struct {
		name    string
		checker Checker
	}{
		{"database", h.readiness.Database},
		{"storage", h.readiness.Storage},
	}
	for _, dependency := range dependencies {
		check := healthCheck{Name: dependency.name, Status: "ok"}
		switch {
		case dependency.checker == nil:
			check.Status = "not_configured"
		default:
			if err := dependency.checker.Check(r.Context()); err != nil {
				check.Status = "error"
				check.Error = err.Error()
				status = http.StatusServiceUnavailable
				statusText = "degraded"
			}
		}
		checks = append(checks, check)
	}

	writeJSON(w, status, map[string]any{
		"status": statusText,
		"checks": checks,
	})
}

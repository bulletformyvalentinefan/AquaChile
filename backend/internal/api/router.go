// Package api expone el router HTTP del backend AquaChile.
package api

import (
	"io"
	"log/slog"
	"net/http"
	"time"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/auth"
	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/config"
	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// Options agrupa las dependencias del router.
type Options struct {
	Config               config.Config
	Logger               *slog.Logger
	Readiness            Readiness
	Verificador          auth.Verificador
	Usuarios             domain.UsuarioRepositorio
	Postulaciones        domain.PostulacionRepositorio
	PostulacionesListado domain.PostulacionListadoRepositorio
	SolicitudesListado   domain.SolicitudListadoRepositorio
	Catalogos            domain.CatalogoRepositorio
	Metricas             domain.MetricasRepositorio
	Triaje               domain.TriajeRepositorio
	Solicitudes          domain.SolicitudRepositorio
	Evaluaciones         domain.EvaluacionRepositorio
	Documentos           domain.DocumentoRepositorio
	Eventos              domain.EventoRepositorio
	Notificaciones       domain.NotificacionRepositorio
	Almacenamiento       domain.Almacenamiento
	Limitador            *Limitador
	PIIHashSecret        string
	Ahora                func() time.Time
}

// NewRouter construye el handler HTTP con middlewares y rutas base.
func NewRouter(opts Options) http.Handler {
	logger := opts.Logger
	if logger == nil {
		logger = slog.New(slog.NewTextHandler(io.Discard, nil))
	}
	h := &handler{
		config:               opts.Config,
		logger:               logger,
		readiness:            opts.Readiness,
		postulaciones:        opts.Postulaciones,
		postulacionesListado: opts.PostulacionesListado,
		solicitudesListado:   opts.SolicitudesListado,
		catalogosRepo:        opts.Catalogos,
		metricasRepo:         opts.Metricas,
		triaje:               opts.Triaje,
		solicitudes:          opts.Solicitudes,
		evaluaciones:         opts.Evaluaciones,
		documentos:           opts.Documentos,
		eventos:              opts.Eventos,
		notificaciones:       opts.Notificaciones,
		almacen:              opts.Almacenamiento,
		limitador:            opts.Limitador,
		piiSecret:            opts.PIIHashSecret,
		ahora:                opts.Ahora,
	}
	if h.ahora == nil {
		h.ahora = time.Now
	}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", h.healthz)
	mux.HandleFunc("GET /readyz", h.readyz)

	autenticado := Autenticacion(opts.Verificador, opts.Usuarios)
	mux.Handle("GET /api/me", autenticado(http.HandlerFunc(h.me)))
	mux.Handle("GET /api/postulaciones", autenticado(http.HandlerFunc(h.listarPostulaciones)))
	mux.Handle("GET /api/solicitudes", autenticado(http.HandlerFunc(h.listarSolicitudes)))
	mux.Handle("GET /api/catalogos", autenticado(http.HandlerFunc(h.catalogos)))
	mux.Handle("GET /api/metricas", autenticado(http.HandlerFunc(h.metricas)))

	// Triaje (REQ-API-09/10).
	mux.Handle("POST /api/postulaciones/{id}/aceptar", autenticado(http.HandlerFunc(h.aceptarPostulacion)))
	mux.Handle("POST /api/postulaciones/{id}/rechazar", autenticado(http.HandlerFunc(h.rechazarPostulacion)))

	// Solicitudes, evaluación y documentos (REQ-API-12 a REQ-API-23).
	mux.Handle("POST /api/solicitudes", autenticado(http.HandlerFunc(h.crearSolicitud)))
	mux.Handle("GET /api/solicitudes/export.csv", autenticado(http.HandlerFunc(h.exportarSolicitudes)))
	mux.Handle("GET /api/solicitudes/{id}", autenticado(http.HandlerFunc(h.obtenerSolicitud)))
	mux.Handle("PATCH /api/solicitudes/{id}", autenticado(http.HandlerFunc(h.actualizarSolicitud)))
	mux.Handle("DELETE /api/solicitudes/{id}", autenticado(http.HandlerFunc(h.eliminarSolicitud)))
	mux.Handle("POST /api/solicitudes/{id}/transicion", autenticado(http.HandlerFunc(h.transicionarSolicitud)))
	mux.Handle("GET /api/solicitudes/{id}/evaluacion", autenticado(http.HandlerFunc(h.obtenerEvaluacion)))
	mux.Handle("PUT /api/solicitudes/{id}/evaluacion", autenticado(http.HandlerFunc(h.guardarEvaluacion)))
	mux.Handle("POST /api/solicitudes/{id}/evaluacion/aprobar", autenticado(http.HandlerFunc(h.aprobarEvaluacion)))
	mux.Handle("GET /api/solicitudes/{id}/documentos", autenticado(http.HandlerFunc(h.listarDocumentos)))
	mux.Handle("GET /api/documentos/{id}/download", autenticado(http.HandlerFunc(h.descargarDocumento)))

	// Auditoría y notificaciones (REQ-API-26 a REQ-API-29).
	mux.Handle("GET /api/eventos", autenticado(http.HandlerFunc(h.listarEventos)))
	mux.Handle("GET /api/notificaciones", autenticado(http.HandlerFunc(h.listarNotificaciones)))
	mux.Handle("POST /api/notificaciones/leer-todas", autenticado(http.HandlerFunc(h.leerTodasNotificaciones)))
	mux.Handle("POST /api/notificaciones/{id}/leer", autenticado(http.HandlerFunc(h.leerNotificacion)))

	mux.HandleFunc("GET /api/public/familias", h.familiasPublicas)
	mux.HandleFunc("POST /api/public/postulaciones", h.crearPostulacionPublica)

	var root http.Handler = mux
	root = Recoverer(logger)(root)
	root = RequestLogger(logger)(root)
	root = RequestID(root)
	root = CORS(opts.Config.CORSOrigins)(root)
	return root
}

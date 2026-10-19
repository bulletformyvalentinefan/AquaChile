// Package api expone el router HTTP del backend AquaChile.
package api

import (
	"io"
	"log/slog"
	"net/http"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/config"
)

// Options agrupa las dependencias del router.
type Options struct {
	Config    config.Config
	Logger    *slog.Logger
	Readiness Readiness
}

// NewRouter construye el handler HTTP con middlewares y rutas base.
func NewRouter(opts Options) http.Handler {
	logger := opts.Logger
	if logger == nil {
		logger = slog.New(slog.NewTextHandler(io.Discard, nil))
	}
	h := &handler{
		config:    opts.Config,
		logger:    logger,
		readiness: opts.Readiness,
	}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", h.healthz)
	mux.HandleFunc("GET /readyz", h.readyz)

	var root http.Handler = mux
	root = Recoverer(logger)(root)
	root = RequestLogger(logger)(root)
	root = RequestID(root)
	root = CORS(opts.Config.CORSOrigins)(root)
	return root
}

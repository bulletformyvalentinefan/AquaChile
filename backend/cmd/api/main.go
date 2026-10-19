// Command api levanta el backend HTTP del MVP funcional de AquaChile.
package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/api"
	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/auth"
	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/config"
	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/storage"
	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/store/memoria"
	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/store/postgres"
)

func main() {
	if err := run(); err != nil {
		slog.Error("el servidor terminó con error", "error", err)
		os.Exit(1)
	}
}

func run() error {
	cfg, err := config.Load()
	if err != nil {
		return fmt.Errorf("configuración inválida: %w", err)
	}

	logger := newLogger(cfg.Env)

	// La persistencia real es la vía principal: si hay DATABASE_URL se conecta
	// a Supabase Postgres; si no, el servicio arranca con los repositorios en
	// memoria para desarrollo y pruebas.
	pool, err := postgres.Conectar(context.Background(), cfg.DatabaseURL)
	if err != nil {
		if cfg.Env == config.EnvProduction {
			return fmt.Errorf("no se pudo conectar a la base de datos: %w", err)
		}
		logger.Warn("se sigue sin conexión a la base de datos; se usan repositorios en memoria",
			"error", err)
	}

	usuarios, err := construirUsuariosDemo(cfg)
	if err != nil {
		return err
	}
	if pool != nil {
		usuarios = postgres.NuevosUsuarios(pool)
	}

	verificador, err := construirVerificador(cfg)
	if err != nil {
		return err
	}

	almacen, err := construirAlmacenamiento(cfg)
	if err != nil {
		return err
	}
	if _, enMemoria := almacen.(*storage.Memoria); enMemoria {
		logger.Warn("sin SUPABASE_URL/clave secreta: los documentos se guardan en memoria y se pierden al reiniciar")
	}

	opciones := api.Options{
		Config:               cfg,
		Logger:               logger,
		Readiness:            readinessDe(pool, almacen),
		Verificador:          verificador,
		Usuarios:             usuarios,
		Postulaciones:        construirPostulaciones(pool),
		PostulacionesListado: construirPostulacionesListado(pool),
		SolicitudesListado:   construirSolicitudesListado(pool),
		Catalogos:            construirCatalogos(pool),
		Metricas:             construirMetricas(pool),
		Almacenamiento:       almacen,
		Limitador:            api.NuevoLimitador(cfg.RateLimit.PublicPerHour, cfg.RateLimit.PublicBlockAfter),
		PIIHashSecret:        cfg.PIIHashSecret,
	}
	if pool != nil {
		opciones.Triaje = postgres.NuevoTriaje(pool)
		opciones.Solicitudes = postgres.NuevasSolicitudes(pool)
		opciones.Evaluaciones = postgres.NuevasEvaluaciones(pool)
		opciones.Documentos = postgres.NuevosDocumentos(pool)
		opciones.Eventos = postgres.NuevosEventos(pool)
		opciones.Notificaciones = postgres.NuevasNotificaciones(pool)
	}
	handler := api.NewRouter(opciones)
	defer func() {
		if pool != nil {
			pool.Cerrar()
		}
	}()

	server := &http.Server{
		Addr:              fmt.Sprintf(":%d", cfg.Port),
		Handler:           handler,
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       30 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	serverErrors := make(chan error, 1)
	go func() {
		logger.Info("api iniciada", "env", cfg.Env, "port", cfg.Port)
		if err := server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			serverErrors <- err
		}
	}()

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	select {
	case err := <-serverErrors:
		return err
	case <-ctx.Done():
		logger.Info("apagando servidor")
	}

	shutdownCtx, cancel := context.WithTimeout(context.Background(), cfg.ShutdownTimeout)
	defer cancel()
	if err := server.Shutdown(shutdownCtx); err != nil {
		return fmt.Errorf("apagado ordenado fallido: %w", err)
	}
	return nil
}

func newLogger(env string) *slog.Logger {
	if env == config.EnvProduction {
		return slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo}))
	}
	return slog.New(slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelDebug}))
}

// construirUsuariosDemo siembra perfiles en memoria desde USUARIOS_DEMO. Solo
// se usa sin DATABASE_URL (dev/test); con base, los perfiles salen de
// public.usuarios.
func construirUsuariosDemo(cfg config.Config) (domain.UsuarioRepositorio, error) {
	usuarios := memoria.NuevosUsuarios()
	for _, demo := range cfg.UsuariosDemo {
		id, err := domain.ParseID(demo.ID)
		if err != nil {
			return nil, fmt.Errorf("USUARIOS_DEMO: %w", err)
		}
		rol, err := domain.ParseRol(demo.Rol)
		if err != nil {
			return nil, fmt.Errorf("USUARIOS_DEMO: %w", err)
		}
		usuarios.Cargar(domain.Usuario{
			ID:     id,
			Email:  demo.Email,
			Nombre: demo.Nombre,
			Rol:    rol,
			Activo: true,
		})
	}
	return usuarios, nil
}

// construirVerificador crea el verificador JWT si hay JWKS o secreto
// configurado. Sin ninguno, /api/me queda deshabilitado (503) en vez de
// fallar al arrancar.
func construirVerificador(cfg config.Config) (auth.Verificador, error) {
	if jwks := strings.TrimSpace(cfg.SupabaseJWKSURL); jwks != "" {
		verificador, err := auth.NuevoVerificadorJWKS(jwks, cfg.SupabaseJWTAudience)
		if err != nil {
			return nil, fmt.Errorf("verificador JWT (JWKS): %w", err)
		}
		return verificador, nil
	}
	if secreto := strings.TrimSpace(cfg.SupabaseJWTSecret); secreto != "" {
		verificador, err := auth.NuevoVerificadorHMAC(secreto, cfg.SupabaseJWTAudience)
		if err != nil {
			return nil, fmt.Errorf("verificador JWT: %w", err)
		}
		return verificador, nil
	}
	return nil, nil
}

// construirAlmacenamiento usa Supabase Storage si hay URL y clave secreta.
// En producción es obligatorio; en desarrollo cae a memoria con un aviso.
func construirAlmacenamiento(cfg config.Config) (domain.Almacenamiento, error) {
	if strings.TrimSpace(cfg.SupabaseURL) != "" && strings.TrimSpace(cfg.SupabaseServiceRoleKey) != "" {
		almacen, err := storage.NuevoSupabase(cfg.SupabaseURL, cfg.SupabaseServiceRoleKey,
			cfg.Buckets.CV, cfg.Buckets.Descriptores)
		if err != nil {
			return nil, fmt.Errorf("almacenamiento: %w", err)
		}
		return almacen, nil
	}
	if cfg.Env == config.EnvProduction {
		return nil, fmt.Errorf("almacenamiento: SUPABASE_URL y SUPABASE_SECRET_KEY son obligatorias en producción")
	}
	return storage.NuevaMemoria(), nil
}

// readinessDe expone la base de datos y el almacenamiento como dependencias
// verificables.
func readinessDe(pool *postgres.Pool, almacen domain.Almacenamiento) api.Readiness {
	readiness := api.Readiness{}
	if pool != nil {
		readiness.Database = pool
	}
	if checker, ok := almacen.(api.Checker); ok {
		readiness.Storage = checker
	}
	return readiness
}

// construirPostulaciones elige el repositorio de postulaciones.
func construirPostulaciones(pool *postgres.Pool) domain.PostulacionRepositorio {
	if pool != nil {
		return postgres.NuevasPostulaciones(pool)
	}
	return memoria.NuevasPostulaciones()
}

// construirPostulacionesListado elige el repositorio de listado del triaje.
func construirPostulacionesListado(pool *postgres.Pool) domain.PostulacionListadoRepositorio {
	if pool != nil {
		return postgres.NuevasPostulaciones(pool)
	}
	return nil
}

// construirSolicitudesListado elige el repositorio de la bandeja.
func construirSolicitudesListado(pool *postgres.Pool) domain.SolicitudListadoRepositorio {
	if pool != nil {
		return postgres.NuevasSolicitudes(pool)
	}
	return nil
}

// construirCatalogos elige el repositorio de catálogos.
func construirCatalogos(pool *postgres.Pool) domain.CatalogoRepositorio {
	if pool != nil {
		return postgres.NuevosCatalogos(pool)
	}
	return nil
}

// construirMetricas elige el repositorio de métricas.
func construirMetricas(pool *postgres.Pool) domain.MetricasRepositorio {
	if pool != nil {
		return postgres.NuevasMetricas(pool)
	}
	return nil
}

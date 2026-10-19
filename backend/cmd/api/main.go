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
	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/store/memoria"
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

	usuarios, err := construirUsuariosDemo(cfg)
	if err != nil {
		return err
	}
	verificador, err := construirVerificador(cfg)
	if err != nil {
		return err
	}

	handler := api.NewRouter(api.Options{
		Config:        cfg,
		Logger:        logger,
		Verificador:   verificador,
		Usuarios:      usuarios,
		Postulaciones: memoria.NuevasPostulaciones(),
		Limitador:     api.NuevoLimitador(cfg.RateLimit.PublicPerHour, cfg.RateLimit.PublicBlockAfter),
		PIIHashSecret: cfg.PIIHashSecret,
	})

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

// construirUsuariosDemo siembra perfiles en memoria desde USUARIOS_DEMO.
// Cuando exista el repositorio Postgres, esta siembra desaparece.
func construirUsuariosDemo(cfg config.Config) (*memoria.Usuarios, error) {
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

// construirVerificador crea el verificador JWT si hay secreto configurado.
// Sin secreto, /api/me queda deshabilitado (503) en vez de fallar al arrancar.
func construirVerificador(cfg config.Config) (auth.Verificador, error) {
	if strings.TrimSpace(cfg.SupabaseJWTSecret) == "" {
		return nil, nil
	}
	verificador, err := auth.NuevoVerificadorHMAC(cfg.SupabaseJWTSecret, cfg.SupabaseJWTAudience)
	if err != nil {
		return nil, fmt.Errorf("verificador JWT: %w", err)
	}
	return verificador, nil
}

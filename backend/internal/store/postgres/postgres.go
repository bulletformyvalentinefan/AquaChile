// Package postgres implementa los repositorios del backend sobre Supabase
// Postgres. La API Go entra con el rol privilegiado (el mismo privilegio que
// service_role) y resuelve el alcance por rol en Go; además valida el rol
// antes de escribir. Las RLS protegen el Data API directo.
package postgres

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// Pool es el grupo de conexiones a Postgres.
type Pool struct {
	pool *pgxpool.Pool
}

// Conectar abre el grupo de conexiones y verifica la conexión.
func Conectar(ctx context.Context, dsn string) (*Pool, error) {
	if strings.TrimSpace(dsn) == "" {
		return nil, fmt.Errorf("DATABASE_URL vacía")
	}

	cfg, err := pgxpool.ParseConfig(dsn)
	if err != nil {
		return nil, fmt.Errorf("DATABASE_URL inválida: %w", err)
	}
	if cfg.MaxConns == 4 {
		cfg.MaxConns = 10
	}
	cfg.MaxConnLifetime = time.Hour
	cfg.HealthCheckPeriod = 30 * time.Second

	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		return nil, fmt.Errorf("no se pudo abrir el pool: %w", err)
	}

	pingCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	if err := pool.Ping(pingCtx); err != nil {
		pool.Close()
		return nil, fmt.Errorf("no se pudo verificar la conexión: %w", err)
	}

	return &Pool{pool: pool}, nil
}

// Cerrar libera el grupo de conexiones.
func (p *Pool) Cerrar() {
	if p != nil && p.pool != nil {
		p.pool.Close()
	}
}

// Check verifica que la base responde. Cumple la interfaz de salud del API.
func (p *Pool) Check(ctx context.Context) error {
	if p == nil || p.pool == nil {
		return fmt.Errorf("pool no inicializado")
	}
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	if err := p.pool.Ping(ctx); err != nil {
		return fmt.Errorf("ping falló: %w", err)
	}
	return nil
}

// Ping verifica la conexión con un timeout corto.
func (p *Pool) Ping(ctx context.Context) error {
	return p.Check(ctx)
}

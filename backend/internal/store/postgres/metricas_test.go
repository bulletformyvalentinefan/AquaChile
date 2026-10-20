package postgres

import (
	"context"
	"reflect"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// Captura las consultas reales sin abrir conexiones ni ejecutar SQL.
type consultasMetricas struct {
	t          *testing.T
	condicion  string
	argumentos []any
	consultas  []string
}

func (c *consultasMetricas) comprobar(sql string, args []any) {
	c.t.Helper()
	c.consultas = append(c.consultas, sql)
	if !strings.Contains(sql, c.condicion) || !reflect.DeepEqual(args, c.argumentos) {
		c.t.Fatalf("consulta sin alcance/rango esperado: %s; args=%v, esperados=%v", sql, args, c.argumentos)
	}
	if !strings.Contains(c.condicion, "analista_id") && strings.Contains(sql, "analista_id") {
		c.t.Fatalf("se restringio el alcance global: %s", sql)
	}
}

func (c *consultasMetricas) Query(_ context.Context, sql string, args ...any) (pgx.Rows, error) {
	c.comprobar(sql, args)
	return filasMetricasVacias{}, nil
}

func (c *consultasMetricas) QueryRow(_ context.Context, sql string, args ...any) pgx.Row {
	c.comprobar(sql, args)
	return filaMetricas{}
}

type filasMetricasVacias struct{ pgx.Rows }

func (filasMetricasVacias) Next() bool { return false }
func (filasMetricasVacias) Close()     {}
func (filasMetricasVacias) Err() error { return nil }

type filaMetricas struct{}

func (filaMetricas) Scan(dest ...any) error {
	switch valor := dest[0].(type) {
	case *int:
		*valor = 0
	case **float64:
		*valor = nil
	}
	return nil
}

func TestMetricasAlcanceEnTodasLasConsultas(t *testing.T) {
	fecha := time.Date(2026, 10, 1, 0, 0, 0, 0, time.UTC)
	for _, rol := range []domain.Rol{domain.RolAnalista, domain.RolAdmin, domain.RolJefatura} {
		for _, rango := range []string{"sin fechas", "desde", "hasta", "ambas"} {
			t.Run(string(rol)+"/"+rango, func(t *testing.T) {
				usuario := domain.Usuario{ID: domain.NewID(), Rol: rol}
				c := &consultasMetricas{t: t, condicion: " where deleted_at is null"}
				if rol == domain.RolAnalista {
					c.condicion += " and analista_id = $1"
					c.argumentos = append(c.argumentos, usuario.ID)
				}
				var desde, hasta time.Time
				if rango == "desde" || rango == "ambas" {
					desde = fecha
					if rol == domain.RolAnalista {
						c.condicion += " and fecha_solicitud >= $2"
					} else {
						c.condicion += " and fecha_solicitud >= $1"
					}
					c.argumentos = append(c.argumentos, desde)
				}
				if rango == "hasta" || rango == "ambas" {
					hasta = fecha.AddDate(0, 1, 0)
					c.argumentos = append(c.argumentos, hasta)
					c.condicion += " and fecha_solicitud <= $" + strconv.Itoa(len(c.argumentos))
				}
				m := &Metricas{pool: c}
				if _, err := m.Calcular(context.Background(), usuario, desde, hasta); err != nil {
					t.Fatal(err)
				}
				if len(c.consultas) != 6 {
					t.Fatalf("consultas = %d, se esperaban total, 4 agregados y timing", len(c.consultas))
				}
				for i, agregado := range []string{"count(*)", "categoria::text", "familia_cargo", "reclutador_asignado", "date_trunc('month'", "avg((fecha_envio"} {
					if !strings.Contains(c.consultas[i], agregado) {
						t.Errorf("falta agregado %s: %s", agregado, c.consultas[i])
					}
				}
			})
		}
	}
}

package postgres

import (
	"context"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// dsnIntegracion devuelve la DSN de pruebas o termina la prueba sin ejecutarla.
// Solo se permite una base de pruebas seleccionada explicitamente.
func dsnIntegracion(t *testing.T) string {
	t.Helper()
	dsn := seleccionarDSNIntegracion(os.Getenv)
	if dsn == "" {
		t.Skip("sin TEST_DATABASE_URL explicito: se omite la prueba de integracion")
	}
	return dsn
}

func seleccionarDSNIntegracion(getenv func(string) string) string {
	return strings.TrimSpace(getenv("TEST_DATABASE_URL"))
}

func TestSeleccionarDSNIntegracion(t *testing.T) {
	for _, caso := range []struct {
		nombre   string
		testURL  string
		esperado string
	}{
		{"ausente sin fallback", "", ""},
		{"vacio sin fallback", "   ", ""},
		{"explicito", "postgres://test.invalid/pruebas", "postgres://test.invalid/pruebas"},
		{"espacios", " postgres://test.invalid/pruebas \n", "postgres://test.invalid/pruebas"},
	} {
		t.Run(caso.nombre, func(t *testing.T) {
			dsn := seleccionarDSNIntegracion(func(clave string) string {
				if clave != "TEST_DATABASE_URL" {
					t.Fatalf("consulta de configuracion no permitida: %s", clave)
				}
				return caso.testURL
			})
			if dsn != caso.esperado {
				t.Errorf("DSN = %q, se esperaba %q", dsn, caso.esperado)
			}
		})
	}
}

// poolIntegracion abre un pool contra la base de pruebas.
func poolIntegracion(t *testing.T) *Pool {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()

	pool, err := Conectar(ctx, dsnIntegracion(t))
	if err != nil {
		t.Fatalf("Conectar() devolvió error: %v", err)
	}
	t.Cleanup(pool.Cerrar)
	return pool
}

func TestIntegracionElEsquemaEstaMigrado(t *testing.T) {
	pool := poolIntegracion(t)
	ctx := context.Background()

	var familias int
	if err := pool.pool.QueryRow(ctx, `select count(*) from public.familias_cargo_plantillas`).Scan(&familias); err != nil {
		t.Fatalf("no se pudo contar las familias: %v", err)
	}
	if familias != len(domain.FamiliasCanonicas) {
		t.Errorf("familias = %d, se esperaban %d", familias, len(domain.FamiliasCanonicas))
	}

	var estados int
	if err := pool.pool.QueryRow(ctx, `select count(*) from public.estados_flujo`).Scan(&estados); err != nil {
		t.Fatalf("no se pudo contar los estados: %v", err)
	}
	if estados != 4 {
		t.Errorf("estados = %d, se esperaban 4", estados)
	}

	// Toda tabla de negocio debe tener RLS habilitado.
	var sinRLS int
	err := pool.pool.QueryRow(ctx, `
		select count(*) from pg_class c
		join pg_namespace n on n.oid = c.relnamespace
		where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`).Scan(&sinRLS)
	if err != nil {
		t.Fatalf("no se pudo revisar RLS: %v", err)
	}
	if sinRLS != 0 {
		t.Errorf("%d tablas del esquema public no tienen RLS habilitado", sinRLS)
	}
}

func TestIntegracionPostulacionGuardaYRecupera(t *testing.T) {
	pool := poolIntegracion(t)
	ctx := context.Background()

	repo := NuevasPostulaciones(pool)
	clave := "integracion-" + time.Now().UTC().Format("20060102150405.000000000")

	postulacion := domain.PostulacionPublica{
		ID:             domain.NewID(),
		NombreCompleto: "Persona Ficticia",
		CorreoHash:     "hash-de-prueba",
		IPHash:         "ip-de-prueba",
		CargoInteres:   "Operario",
		FamiliaCargo:   "OPERATIVO",
		Estado:         domain.PostulacionPendiente,
		IdempotencyKey: clave,
		CreatedAt:      time.Now().UTC(),
		ExpiresAt:      time.Now().UTC().Add(domain.VigenciaPostulacion),
	}

	guardada, err := repo.Crear(ctx, postulacion)
	if err != nil {
		t.Fatalf("Crear() devolvió error: %v", err)
	}
	t.Cleanup(func() {
		_, _ = pool.pool.Exec(context.Background(), `delete from public.postulaciones_publicas where id = $1`, guardada.ID)
	})

	if guardada.ID.IsNil() {
		t.Fatal("Crear() devolvió un id vacío")
	}

	// La idempotencia no debe crear un duplicado.
	repetida := postulacion
	repetida.ID = domain.NewID()
	segunda, err := repo.Crear(ctx, repetida)
	if err != nil {
		t.Fatalf("Crear() repetido devolvió error: %v", err)
	}
	if segunda.ID != guardada.ID {
		t.Errorf("la segunda creación creó otra fila: %s vs %s", segunda.ID, guardada.ID)
	}

	encontrada, ok := repo.PorIdempotencyKey(ctx, clave)
	if !ok {
		t.Fatal("PorIdempotencyKey() no encontró la postulación")
	}
	if encontrada.NombreCompleto != "Persona Ficticia" {
		t.Errorf("nombre = %q, se esperaba Persona Ficticia", encontrada.NombreCompleto)
	}
	if encontrada.Estado != domain.PostulacionPendiente {
		t.Errorf("estado = %q, se esperaba PENDIENTE", encontrada.Estado)
	}
}

func TestIntegracionUsuariosResuelveElRolDesdeLaBase(t *testing.T) {
	pool := poolIntegracion(t)
	ctx := context.Background()

	repo := NuevosUsuarios(pool)

	var id domain.ID
	var rol string
	err := pool.pool.QueryRow(ctx, `
		select id, rol::text from public.usuarios where email = 'analista1@aquademo.cl'`).Scan(&id, &rol)
	if err != nil {
		t.Skipf("la cuenta de prueba no está provisionada: %v", err)
	}

	usuario, err := repo.PorID(ctx, id)
	if err != nil {
		t.Fatalf("PorID() devolvió error: %v", err)
	}
	if usuario.Rol != domain.RolAnalista {
		t.Errorf("rol = %q, se esperaba analista", usuario.Rol)
	}
	if !usuario.Activo {
		t.Error("activo = false, se esperaba true")
	}
}

func TestIntegracionSolicitudesRespetaElAlcancePorRol(t *testing.T) {
	pool := poolIntegracion(t)
	ctx := context.Background()

	repo := NuevasSolicitudes(pool)

	var idAnalista domain.ID
	err := pool.pool.QueryRow(ctx, `
		select id from public.usuarios where email = 'analista1@aquademo.cl'`).Scan(&idAnalista)
	if err != nil {
		t.Skipf("la cuenta de prueba no está provisionada: %v", err)
	}

	propias, total, err := repo.Listar(ctx, domain.Usuario{ID: idAnalista, Rol: domain.RolAnalista}, domain.FiltroSolicitud{})
	if err != nil {
		t.Fatalf("Listar() devolvió error: %v", err)
	}
	if total != len(propias) {
		t.Errorf("total = %d, pero se devolvieron %d filas", total, len(propias))
	}
	for _, solicitud := range propias {
		if solicitud.AnalistaID == nil || *solicitud.AnalistaID != idAnalista {
			t.Errorf("el analista %s recibió la solicitud %s de otro analista", idAnalista, solicitud.ID)
		}
	}

	// Jefatura ve todas; el total debe ser mayor o igual al del analista.
	_, totalJefatura, err := repo.Listar(ctx, domain.Usuario{ID: idAnalista, Rol: domain.RolJefatura}, domain.FiltroSolicitud{})
	if err != nil {
		t.Fatalf("Listar() para jefatura devolvió error: %v", err)
	}
	if totalJefatura < total {
		t.Errorf("jefatura vio %d solicitudes, menos que el analista (%d)", totalJefatura, total)
	}
}

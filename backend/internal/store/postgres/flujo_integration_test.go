package postgres

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// usuarioDemo lee una cuenta provisionada por scripts/provision-demo-users.mjs
// o salta la prueba si el proyecto de pruebas no la tiene.
func usuarioDemo(t *testing.T, pool *Pool, email string) domain.Usuario {
	t.Helper()
	usuario := domain.Usuario{Email: email, Activo: true}
	var rol string
	err := pool.pool.QueryRow(context.Background(),
		`select id, nombre, rol::text from public.usuarios where email = $1`, email).Scan(&usuario.ID, &usuario.Nombre, &rol)
	if err != nil {
		t.Skipf("la cuenta %s no está provisionada: %v", email, err)
	}
	usuario.Rol = domain.Rol(rol)
	return usuario
}

// TestIntegracionFlujoCompletoPersiste recorre postular → aceptar → agendar →
// realizar → evaluar → aprobar contra la base de PRUEBAS y comprueba que cada
// paso queda persistido (no solo en memoria) y auditado (REQ-QA-03/04/06).
func TestIntegracionFlujoCompletoPersiste(t *testing.T) {
	pool := poolIntegracion(t)
	ctx := context.Background()
	analista := usuarioDemo(t, pool, "analista1@aquademo.cl")
	evaluador := usuarioDemo(t, pool, "evaluador1@aquademo.cl")

	postulacion := domain.PostulacionPublica{
		ID:             domain.NewID(),
		NombreCompleto: "Integración " + time.Now().UTC().Format("150405.000000"),
		CorreoHash:     "hash-de-prueba",
		IPHash:         "ip-de-prueba",
		CargoInteres:   "Operario de prueba",
		FamiliaCargo:   "OPERATIVO",
		Estado:         domain.PostulacionPendiente,
		CreatedAt:      time.Now().UTC(),
		ExpiresAt:      time.Now().UTC().Add(domain.VigenciaPostulacion),
	}
	cv := domain.Documento{ID: domain.NewID(), Tipo: domain.DocumentoTipoCV, Bucket: "cv",
		StoragePath: "pruebas/" + postulacion.ID.String() + "/cv.pdf", NombreOriginal: "cv.pdf", Mime: "application/pdf", Bytes: 10}
	postulacion.CV = &cv

	if _, err := NuevasPostulaciones(pool).Crear(ctx, postulacion); err != nil {
		t.Fatalf("Crear postulación: %v", err)
	}
	var solicitudID domain.ID
	t.Cleanup(func() {
		limpiar := context.Background()
		_, _ = pool.pool.Exec(limpiar, `delete from public.eventos where postulacion_id = $1 or solicitud_id = $2`, postulacion.ID, solicitudID)
		_, _ = pool.pool.Exec(limpiar, `delete from public.solicitudes_evaluacion where id = $1`, solicitudID)
		_, _ = pool.pool.Exec(limpiar, `delete from public.postulaciones_publicas where id = $1`, postulacion.ID)
		_, _ = pool.pool.Exec(limpiar, `delete from public.candidatos where nombre_completo = $1`, postulacion.NombreCompleto)
	})

	triaje := NuevoTriaje(pool)
	solicitud, err := triaje.Aceptar(ctx, postulacion.ID, analista.ID)
	if err != nil {
		t.Fatalf("Aceptar: %v", err)
	}
	solicitudID = solicitud.ID
	repetida, err := triaje.Aceptar(ctx, postulacion.ID, analista.ID)
	if err != nil || repetida.ID != solicitud.ID {
		t.Fatalf("la doble aceptación debía devolver la misma solicitud: %v / %s vs %s", err, repetida.ID, solicitud.ID)
	}
	if solicitud.DocumentoRef != cv.ID.String() {
		t.Errorf("el CV de la postulación no pasó a la solicitud: documento_ref = %q", solicitud.DocumentoRef)
	}
	if err := triaje.Rechazar(ctx, postulacion.ID, domain.MotivosRechazo[0], analista.ID); !errors.Is(err, domain.ErrEstadoInvalido) {
		t.Errorf("rechazar una aceptada debía fallar con ErrEstadoInvalido, vino %v", err)
	}

	solicitudes := NuevasSolicitudes(pool)
	fecha := time.Now().UTC().Add(24 * time.Hour).Format(time.RFC3339)
	actualizada, err := solicitudes.Actualizar(ctx, solicitud.ID, domain.CambiosSolicitud{EvaluadorID: &evaluador.ID, FechaEntrevista: &fecha}, solicitud.Version, analista.ID)
	if err != nil {
		t.Fatalf("Actualizar: %v", err)
	}
	if _, err := solicitudes.Actualizar(ctx, solicitud.ID, domain.CambiosSolicitud{FechaEntrevista: &fecha}, solicitud.Version, analista.ID); !errors.Is(err, domain.ErrConflicto) {
		t.Errorf("una versión vieja debía dar ErrConflicto, vino %v", err)
	}
	if !actualizada.EstaAsignadaA(evaluador.ID) {
		t.Fatal("la asignación no quedó persistida")
	}

	if _, err := solicitudes.Transicionar(ctx, solicitud.ID, domain.FlujoEntrevistaAgendada, "", analista.ID); err != nil {
		t.Fatalf("Transicionar a Agendada: %v", err)
	}
	if _, err := solicitudes.Transicionar(ctx, solicitud.ID, domain.FlujoEntrevistaRealizada, "", evaluador.ID); err != nil {
		t.Fatalf("Transicionar a Realizada: %v", err)
	}

	evaluaciones := NuevasEvaluaciones(pool)
	borrador := domain.Evaluacion{SolicitudID: solicitud.ID, Notas: "notas", Evidencia: "cita",
		Sintesis: "síntesis", Fortalezas: "fortalezas", Brechas: "brechas", Ajuste: "ALTO"}
	for _, c := range domain.CompetenciasCanonicas {
		borrador.Competencias = append(borrador.Competencias, domain.PuntajeCompetencia{Competencia: c, Puntaje: 4})
	}
	if _, err := evaluaciones.Guardar(ctx, borrador, evaluador.ID); err != nil {
		t.Fatalf("Guardar evaluación: %v", err)
	}
	recargada, err := evaluaciones.Obtener(ctx, solicitud.ID)
	if err != nil || len(recargada.Competencias) != 5 || recargada.Sintesis != "síntesis" {
		t.Fatalf("la evaluación no se recuperó completa: %+v, %v", recargada, err)
	}

	aprobada, err := evaluaciones.Aprobar(ctx, solicitud.ID, "Recomendado", "ALTO", evaluador.ID)
	if err != nil {
		t.Fatalf("Aprobar: %v", err)
	}
	if aprobada.Estado != domain.FlujoInformeEnviado || aprobada.Categoria != "Recomendado" || aprobada.FechaEnvio == nil {
		t.Fatalf("la aprobación no quedó persistida: %+v", aprobada)
	}
	if _, err := evaluaciones.Aprobar(ctx, solicitud.ID, "Recomendado", "ALTO", evaluador.ID); !errors.Is(err, domain.ErrEstadoInvalido) {
		t.Errorf("la doble aprobación debía fallar con ErrEstadoInvalido, vino %v", err)
	}

	var eventos int
	if err := pool.pool.QueryRow(ctx, `select count(*) from public.eventos where solicitud_id = $1`, solicitud.ID).Scan(&eventos); err != nil {
		t.Fatal(err)
	}
	if eventos < 5 {
		t.Errorf("se esperaban al menos 5 eventos de auditoría, hay %d", eventos)
	}

	notificaciones, err := NuevasNotificaciones(pool).Listar(ctx, evaluador.ID)
	if err != nil {
		t.Fatal(err)
	}
	asignacion := false
	for _, n := range notificaciones {
		if n.SolicitudID != nil && *n.SolicitudID == solicitud.ID && n.Tipo == "asignacion" {
			asignacion = true
		}
		if n.UsuarioID != evaluador.ID {
			t.Errorf("se filtró una notificación de otro usuario: %+v", n)
		}
	}
	if !asignacion {
		t.Error("el evaluador no recibió la notificación de asignación")
	}
}

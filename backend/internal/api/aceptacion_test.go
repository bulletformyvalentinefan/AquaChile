package api

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/auth"
	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/store/memoria"
)

func TestAceptacionHTTPAccesoInterno(t *testing.T) {
	for _, caso := range []struct {
		nombre string
		sesion bool
		perfil bool
		activo bool
		rol    domain.Rol
		status int
		codigo string
	}{
		{"sin sesion", false, true, true, domain.RolAnalista, 401, "NO_AUTENTICADO"},
		{"sin perfil", true, false, true, domain.RolAnalista, 403, "SIN_PERFIL"},
		{"inactivo", true, true, false, domain.RolAnalista, 403, "USUARIO_INACTIVO"},
		{"permisos insuficientes", true, true, true, domain.RolEvaluador, 403, "SIN_PERMISOS"},
	} {
		t.Run(caso.nombre, func(t *testing.T) {
			id := domain.NewID()
			usuarios := memoria.NuevosUsuarios()
			if caso.perfil {
				usuarios.Cargar(domain.Usuario{ID: id, Rol: caso.rol, Activo: caso.activo})
			}
			router := NewRouter(Options{
				Config: testConfig(), Usuarios: usuarios,
				// El rol del token no debe otorgar permisos de administrador.
				Verificador:          verificadorStub{identidad: auth.Identidad{UsuarioID: id, RolAuth: "admin"}},
				PostulacionesListado: &repoPostulacionesFalso{},
			})
			req := httptest.NewRequest(http.MethodGet, "/api/postulaciones", nil)
			if caso.sesion {
				req.Header.Set("Authorization", "Bearer sesion-sintetica")
			}
			rec := httptest.NewRecorder()
			router.ServeHTTP(rec, req)
			if rec.Code != caso.status || codigoError(t, rec) != caso.codigo {
				t.Fatalf("respuesta = %d %s, se esperaba %d %s", rec.Code, rec.Body, caso.status, caso.codigo)
			}
		})
	}
}

// Adaptador exclusivo del escenario: proyecta la fila creada en memoria,
// no simula SQL, filtros, Storage ni persistencia real.
type listadoAceptacion struct {
	repo  *memoria.Postulaciones
	clave string
}

func (l listadoAceptacion) Listar(ctx context.Context, _ domain.FiltroPostulacion) ([]domain.VistaPostulacion, int, error) {
	p, ok := l.repo.PorIdempotencyKey(ctx, l.clave)
	if !ok {
		return nil, 0, nil
	}
	return []domain.VistaPostulacion{{
		ID: p.ID, NombreCompleto: p.NombreCompleto, CargoInteres: p.CargoInteres,
		FamiliaCargo: p.FamiliaCargo, Estado: p.Estado,
		CreatedAt: p.CreatedAt, ExpiresAt: p.ExpiresAt,
	}}, 1, nil
}

func TestAceptacionHTTPPostulacionPublicaYListadoInterno(t *testing.T) {
	const clave = "aceptacion-doble-envio"
	repo := memoria.NuevasPostulaciones()
	usuarios := memoria.NuevosUsuarios()
	usuario := domain.Usuario{ID: domain.NewID(), Rol: domain.RolAnalista, Activo: true}
	usuarios.Cargar(usuario)
	ahora := time.Date(2026, 10, 1, 12, 0, 0, 0, time.UTC)
	router := NewRouter(Options{
		Config: testConfig(), Usuarios: usuarios,
		Verificador:   verificadorStub{identidad: auth.Identidad{UsuarioID: usuario.ID}},
		Postulaciones: repo, PostulacionesListado: listadoAceptacion{repo: repo, clave: clave},
		PIIHashSecret: "pepper-sintetico-aceptacion", Limitador: NuevoLimitador(100, 200),
		Ahora: func() time.Time { return ahora },
	})
	campos := camposValidos()
	campos["nombre_completo"] = "Persona Ficticia Aceptacion"
	campos["correo"] = "persona@example.invalid"
	var respuestas []string

	// Un PDF con extension y MIME correctos, pero contenido invalido, no se guarda.
	invalida := peticionPostulacion(campos, "cv.pdf", "application/pdf", []byte("no es un PDF"))
	invalida.Header.Set("Idempotency-Key", clave)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, invalida)
	if rec.Code != http.StatusBadRequest || codigoError(t, rec) != "ARCHIVO_INVALIDO" || repo.Total() != 0 {
		t.Fatalf("archivo invalido: %d %s, filas = %d", rec.Code, rec.Body, repo.Total())
	}
	respuestas = append(respuestas, rec.Body.String())

	var primera postulacionResponse
	for i, status := range []int{http.StatusCreated, http.StatusOK} {
		req := peticionPostulacion(campos, "cv.pdf", "application/pdf", pdfBytes())
		req.RemoteAddr = "192.0.2.44:1234"
		req.Header.Set("Idempotency-Key", clave)
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if rec.Code != status {
			t.Fatalf("envio %d: %d %s, se esperaba %d", i, rec.Code, rec.Body, status)
		}
		var respuesta postulacionResponse
		if err := json.Unmarshal(rec.Body.Bytes(), &respuesta); err != nil {
			t.Fatal(err)
		}
		if i == 0 {
			primera = respuesta
		}
		if respuesta != primera || respuesta.Estado != string(domain.PostulacionPendiente) {
			t.Fatalf("doble envio no idempotente: %+v / %+v", primera, respuesta)
		}
		respuestas = append(respuestas, rec.Body.String())
	}
	guardada, ok := repo.PorIdempotencyKey(context.Background(), clave)
	if !ok || repo.Total() != 1 || guardada.ID.String() != primera.ID {
		t.Fatal("el doble envio debe conservar una sola postulacion")
	}
	if len(guardada.CorreoHash) != 64 || len(guardada.IPHash) != 64 {
		t.Fatal("se esperaban hashes sinteticos de correo e IP")
	}

	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, peticionAutenticada(http.MethodGet, "/api/postulaciones"))
	if rec.Code != http.StatusOK {
		t.Fatalf("listado interno: %d %s", rec.Code, rec.Body)
	}
	var listado struct {
		Data []vistaPostulacion `json:"data"`
		Meta metaPaginacion     `json:"meta"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &listado); err != nil {
		t.Fatal(err)
	}
	if listado.Meta.Total != 1 || len(listado.Data) != 1 {
		t.Fatalf("listado debe contener una sola fila: %+v", listado)
	}
	fila := listado.Data[0]
	if fila.ID != primera.ID || fila.NombreCompleto != campos["nombre_completo"] || fila.Estado != primera.Estado || fila.FamiliaCargo != "OPERATIVO" || fila.ExpiresAt != primera.ExpiresAt {
		t.Fatalf("listado no corresponde a la postulacion creada: %+v", fila)
	}
	respuestas = append(respuestas, rec.Body.String())
	// El nombre interno es parte del contrato; correo/IP y hashes no lo son.
	for _, cuerpo := range respuestas {
		for _, prohibido := range []string{campos["correo"], "192.0.2.44", guardada.CorreoHash, guardada.IPHash, "correo", "ip_hash", "ipHash", clave, "pepper-sintetico-aceptacion"} {
			if strings.Contains(cuerpo, prohibido) {
				t.Errorf("respuesta expone dato privado %q", prohibido)
			}
		}
	}
}

package api

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/auth"
	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

func routerConSesion(usuario domain.Usuario) http.Handler {
	verificador := verificadorStub{identidad: auth.Identidad{UsuarioID: usuario.ID, Email: usuario.Email}}
	repo := usuariosStub{usuario: usuario}
	return NewRouter(Options{
		Config:      testConfig(),
		Verificador: verificador,
		Usuarios:    repo,
	})
}

func peticionMe(token string) *http.Request {
	req := httptest.NewRequest(http.MethodGet, "/api/me", nil)
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	return req
}

func TestMeDevuelvePerfilYPermisos(t *testing.T) {
	usuario := domain.Usuario{
		ID:     domain.NewID(),
		Email:  "ana@demo.cl",
		Nombre: "Ana Analista",
		Rol:    domain.RolAnalista,
		Activo: true,
	}
	router := routerConSesion(usuario)

	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, peticionMe("token"))

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, se esperaba %d", rec.Code, http.StatusOK)
	}

	var body usuarioResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("respuesta no es JSON válido: %v", err)
	}
	if body.ID != usuario.ID.String() {
		t.Errorf("id = %q, se esperaba %q", body.ID, usuario.ID)
	}
	if body.Email != usuario.Email || body.Nombre != usuario.Nombre {
		t.Errorf("perfil = %+v, se esperaba %+v", body, usuario)
	}
	if body.Rol != "analista" {
		t.Errorf("rol = %q, se esperaba analista", body.Rol)
	}
	if !contiene(body.Permisos, string(domain.PermisoSolicitudCrear)) {
		t.Errorf("permisos = %v, faltaba solicitud:crear", body.Permisos)
	}
	if contiene(body.Permisos, string(domain.PermisoUsuariosGestionar)) {
		t.Errorf("permisos = %v, analista no debería gestionar usuarios", body.Permisos)
	}
}

func TestMeAdministradorTieneTodosLosPermisos(t *testing.T) {
	usuario := domain.Usuario{ID: domain.NewID(), Email: "root@demo.cl", Rol: domain.RolAdmin, Activo: true}
	router := routerConSesion(usuario)

	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, peticionMe("token"))

	var body usuarioResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("respuesta no es JSON válido: %v", err)
	}
	if len(body.Permisos) != len(domain.TodosLosPermisos) {
		t.Fatalf("admin tiene %d permisos, se esperaban %d", len(body.Permisos), len(domain.TodosLosPermisos))
	}
}

func TestMeSinToken(t *testing.T) {
	usuario := domain.Usuario{ID: domain.NewID(), Rol: domain.RolAnalista, Activo: true}
	router := routerConSesion(usuario)

	rec := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodGet, "/api/me", nil)
	router.ServeHTTP(rec, req)

	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("status = %d, se esperaba %d", rec.Code, http.StatusUnauthorized)
	}
}

func TestMeSinAutenticacionConfigurada(t *testing.T) {
	router := NewRouter(Options{Config: testConfig()})

	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, peticionMe("token"))

	if rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("status = %d, se esperaba %d", rec.Code, http.StatusServiceUnavailable)
	}
}

func contiene(lista []string, valor string) bool {
	for _, item := range lista {
		if item == valor {
			return true
		}
	}
	return false
}

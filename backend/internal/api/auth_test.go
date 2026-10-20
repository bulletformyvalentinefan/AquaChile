package api

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/auth"
	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

type verificadorStub struct {
	identidad auth.Identidad
	err       error
}

func (v verificadorStub) Verificar(_ context.Context, _ string) (auth.Identidad, error) {
	return v.identidad, v.err
}

type usuariosStub struct {
	usuario domain.Usuario
	err     error
}

func (u usuariosStub) PorID(_ context.Context, _ domain.ID) (domain.Usuario, error) {
	return u.usuario, u.err
}

func codigoError(t *testing.T, rec *httptest.ResponseRecorder) string {
	t.Helper()
	var body errorResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("respuesta de error no es JSON: %v", err)
	}
	return body.Error.Code
}

func peticionConToken(token string) *http.Request {
	req := httptest.NewRequest(http.MethodGet, "/protegido", nil)
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	return req
}

func TestAutenticacionSinConfigurar(t *testing.T) {
	handler := Autenticacion(nil, nil)(okHandler())
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, peticionConToken("x"))

	if rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("status = %d, se esperaba %d", rec.Code, http.StatusServiceUnavailable)
	}
	if code := codigoError(t, rec); code != "AUTH_NO_CONFIGURADA" {
		t.Errorf("código = %q, se esperaba AUTH_NO_CONFIGURADA", code)
	}
}

func TestAutenticacionSinToken(t *testing.T) {
	handler := Autenticacion(verificadorStub{}, usuariosStub{})(okHandler())
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, peticionConToken(""))

	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("status = %d, se esperaba %d", rec.Code, http.StatusUnauthorized)
	}
	if code := codigoError(t, rec); code != "NO_AUTENTICADO" {
		t.Errorf("código = %q, se esperaba NO_AUTENTICADO", code)
	}
}

func TestAutenticacionEncabezadoInvalido(t *testing.T) {
	handler := Autenticacion(verificadorStub{}, usuariosStub{})(okHandler())
	req := httptest.NewRequest(http.MethodGet, "/protegido", nil)
	req.Header.Set("Authorization", "Basic abc")
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)

	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("status = %d, se esperaba %d", rec.Code, http.StatusUnauthorized)
	}
}

func TestAutenticacionTokenInvalido(t *testing.T) {
	verificador := verificadorStub{err: auth.ErrTokenInvalido}
	handler := Autenticacion(verificador, usuariosStub{})(okHandler())
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, peticionConToken("roto"))

	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("status = %d, se esperaba %d", rec.Code, http.StatusUnauthorized)
	}
	if code := codigoError(t, rec); code != "TOKEN_INVALIDO" {
		t.Errorf("código = %q, se esperaba TOKEN_INVALIDO", code)
	}
}

func TestAutenticacionSinPerfil(t *testing.T) {
	verificador := verificadorStub{identidad: auth.Identidad{UsuarioID: domain.NewID()}}
	repo := usuariosStub{err: domain.ErrUsuarioNoEncontrado}
	handler := Autenticacion(verificador, repo)(okHandler())
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, peticionConToken("ok"))

	if rec.Code != http.StatusForbidden {
		t.Fatalf("status = %d, se esperaba %d", rec.Code, http.StatusForbidden)
	}
	if code := codigoError(t, rec); code != "SIN_PERFIL" {
		t.Errorf("código = %q, se esperaba SIN_PERFIL", code)
	}
}

func TestAutenticacionErrorRepositorio(t *testing.T) {
	verificador := verificadorStub{identidad: auth.Identidad{UsuarioID: domain.NewID()}}
	repo := usuariosStub{err: errors.New("caída")}
	handler := Autenticacion(verificador, repo)(okHandler())
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, peticionConToken("ok"))

	if rec.Code != http.StatusInternalServerError {
		t.Fatalf("status = %d, se esperaba %d", rec.Code, http.StatusInternalServerError)
	}
}

func TestAutenticacionUsuarioInactivo(t *testing.T) {
	verificador := verificadorStub{identidad: auth.Identidad{UsuarioID: domain.NewID()}}
	repo := usuariosStub{usuario: domain.Usuario{Rol: domain.RolAnalista, Activo: false}}
	handler := Autenticacion(verificador, repo)(okHandler())
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, peticionConToken("ok"))

	if rec.Code != http.StatusForbidden {
		t.Fatalf("status = %d, se esperaba %d", rec.Code, http.StatusForbidden)
	}
	if code := codigoError(t, rec); code != "USUARIO_INACTIVO" {
		t.Errorf("código = %q, se esperaba USUARIO_INACTIVO", code)
	}
}

func TestAutenticacionExitoDejaUsuarioEnContexto(t *testing.T) {
	usuario := domain.Usuario{ID: domain.NewID(), Email: "ana@demo.cl", Rol: domain.RolAnalista, Activo: true}
	verificador := verificadorStub{identidad: auth.Identidad{UsuarioID: usuario.ID}}
	repo := usuariosStub{usuario: usuario}

	var visto domain.Usuario
	handler := Autenticacion(verificador, repo)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var ok bool
		visto, ok = auth.UsuarioDesde(r.Context())
		if !ok {
			t.Error("no había usuario en el contexto")
		}
		w.WriteHeader(http.StatusOK)
	}))

	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, peticionConToken("ok"))

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, se esperaba %d", rec.Code, http.StatusOK)
	}
	if visto != usuario {
		t.Errorf("usuario = %+v, se esperaba %+v", visto, usuario)
	}
}

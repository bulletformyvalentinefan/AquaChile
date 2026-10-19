package auth

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

const (
	secretoPrueba = "secreto-de-prueba"
	uuidPrueba    = "6f1c7c1e-6a5b-4f6e-9d4a-1b2c3d4e5f60"
)

var relojFijo = time.Unix(1_700_000_000, 0)

func nuevoVerificador(t *testing.T, audiencia string) *VerificadorHMAC {
	t.Helper()
	v, err := NuevoVerificadorHMAC(secretoPrueba, audiencia)
	if err != nil {
		t.Fatalf("NuevoVerificadorHMAC error inesperado: %v", err)
	}
	return v.ConReloj(func() time.Time { return relojFijo }).ConTolerancia(time.Second)
}

func claimsBase() map[string]any {
	return map[string]any{
		"sub":   uuidPrueba,
		"email": "ana@demo.cl",
		"role":  "authenticated",
		"aud":   AudienciaPorDefecto,
		"exp":   relojFijo.Add(time.Hour).Unix(),
		"nbf":   relojFijo.Add(-time.Hour).Unix(),
	}
}

func firmar(t *testing.T, secreto string, cabecera map[string]any, datos map[string]any) string {
	t.Helper()
	cab, err := json.Marshal(cabecera)
	if err != nil {
		t.Fatalf("no se pudo serializar la cabecera: %v", err)
	}
	pay, err := json.Marshal(datos)
	if err != nil {
		t.Fatalf("no se pudo serializar el payload: %v", err)
	}
	cuerpo := base64.RawURLEncoding.EncodeToString(cab) + "." + base64.RawURLEncoding.EncodeToString(pay)
	mac := hmac.New(sha256.New, []byte(secreto))
	mac.Write([]byte(cuerpo))
	return cuerpo + "." + base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

func tokenValido(t *testing.T) string {
	t.Helper()
	return firmar(t, secretoPrueba, map[string]any{"alg": "HS256", "typ": "JWT"}, claimsBase())
}

func TestVerificarTokenValido(t *testing.T) {
	verificador := nuevoVerificador(t, AudienciaPorDefecto)
	identidad, err := verificador.Verificar(context.Background(), tokenValido(t))
	if err != nil {
		t.Fatalf("Verificar() error inesperado: %v", err)
	}
	if identidad.UsuarioID.String() != uuidPrueba {
		t.Errorf("UsuarioID = %q, se esperaba %q", identidad.UsuarioID, uuidPrueba)
	}
	if identidad.Email != "ana@demo.cl" {
		t.Errorf("Email = %q, se esperaba ana@demo.cl", identidad.Email)
	}
	if identidad.RolAuth != "authenticated" {
		t.Errorf("RolAuth = %q, se esperaba authenticated", identidad.RolAuth)
	}
}

func TestVerificarAudienciaArreglo(t *testing.T) {
	datos := claimsBase()
	datos["aud"] = []string{"otra", AudienciaPorDefecto}
	token := firmar(t, secretoPrueba, map[string]any{"alg": "HS256"}, datos)

	if _, err := nuevoVerificador(t, AudienciaPorDefecto).Verificar(context.Background(), token); err != nil {
		t.Fatalf("Verificar() con aud en arreglo falló: %v", err)
	}
}

func TestVerificarRechazos(t *testing.T) {
	casos := []struct {
		nombre string
		token  string
	}{
		{"vacío", ""},
		{"formato", "a.b"},
		{"sin firma", "a.b.c"},
		{"firma inválida", firmar(t, "otro-secreto", map[string]any{"alg": "HS256"}, claimsBase())},
		{"alg none", firmarSinFirma(t, map[string]any{"alg": "none"}, claimsBase())},
		{"alg rs256", firmar(t, secretoPrueba, map[string]any{"alg": "RS256"}, claimsBase())},
		{"audiencia errada", firmar(t, secretoPrueba, map[string]any{"alg": "HS256"}, conAud("otra"))},
		{"sub no uuid", firmar(t, secretoPrueba, map[string]any{"alg": "HS256"}, conSub("123"))},
	}
	for _, caso := range casos {
		t.Run(caso.nombre, func(t *testing.T) {
			_, err := nuevoVerificador(t, AudienciaPorDefecto).Verificar(context.Background(), caso.token)
			if !errors.Is(err, ErrTokenInvalido) {
				t.Fatalf("Verificar(%q) = %v, se esperaba ErrTokenInvalido", caso.nombre, err)
			}
		})
	}
}

func conAud(aud string) map[string]any {
	datos := claimsBase()
	datos["aud"] = aud
	return datos
}

func conSub(sub string) map[string]any {
	datos := claimsBase()
	datos["sub"] = sub
	return datos
}

func firmarSinFirma(t *testing.T, cabecera map[string]any, datos map[string]any) string {
	t.Helper()
	cab, _ := json.Marshal(cabecera)
	pay, _ := json.Marshal(datos)
	return base64.RawURLEncoding.EncodeToString(cab) + "." + base64.RawURLEncoding.EncodeToString(pay) + "."
}

func TestVerificarTiempos(t *testing.T) {
	casos := []struct {
		nombre string
		ajuste func(map[string]any)
	}{
		{"expirado", func(d map[string]any) { d["exp"] = relojFijo.Add(-time.Hour).Unix() }},
		{"sin exp", func(d map[string]any) { delete(d, "exp") }},
		{"nbf futuro", func(d map[string]any) { d["nbf"] = relojFijo.Add(time.Hour).Unix() }},
	}
	for _, caso := range casos {
		t.Run(caso.nombre, func(t *testing.T) {
			datos := claimsBase()
			caso.ajuste(datos)
			token := firmar(t, secretoPrueba, map[string]any{"alg": "HS256"}, datos)

			_, err := nuevoVerificador(t, AudienciaPorDefecto).Verificar(context.Background(), token)
			if !errors.Is(err, ErrTokenInvalido) {
				t.Fatalf("Verificar(%q) = %v, se esperaba ErrTokenInvalido", caso.nombre, err)
			}
		})
	}
}

func TestNuevoVerificadorHMACSecretoVacio(t *testing.T) {
	if _, err := NuevoVerificadorHMAC("   ", ""); err == nil {
		t.Fatal("se esperaba error con secreto vacío")
	}
}

func TestNuevoVerificadorHMACAudienciaPorDefecto(t *testing.T) {
	v, err := NuevoVerificadorHMAC(secretoPrueba, "")
	if err != nil {
		t.Fatalf("error inesperado: %v", err)
	}
	if v.audiencia != AudienciaPorDefecto {
		t.Errorf("audiencia = %q, se esperaba %q", v.audiencia, AudienciaPorDefecto)
	}
}

func TestContextoUsuario(t *testing.T) {
	usuario := domain.Usuario{ID: domain.NewID(), Email: "ana@demo.cl", Rol: domain.RolAnalista, Activo: true}
	ctx := ConUsuario(context.Background(), usuario)

	obtenido, ok := UsuarioDesde(ctx)
	if !ok {
		t.Fatal("UsuarioDesde no encontró el usuario")
	}
	if obtenido != usuario {
		t.Errorf("usuario = %+v, se esperaba %+v", obtenido, usuario)
	}

	if _, ok := UsuarioDesde(context.Background()); ok {
		t.Error("UsuarioDesde encontró un usuario donde no había")
	}
}

func TestVerificarTokenDemasiadoLargo(t *testing.T) {
	token := strings.Repeat("a", largoMaximoToken+1)
	if _, err := nuevoVerificador(t, AudienciaPorDefecto).Verificar(context.Background(), token); !errors.Is(err, ErrTokenInvalido) {
		t.Fatalf("token largo = %v, se esperaba ErrTokenInvalido", err)
	}
}

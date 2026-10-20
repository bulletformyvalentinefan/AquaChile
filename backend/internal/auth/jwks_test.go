package auth

import (
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

const kidPrueba = "kid-prueba-1"

type claimsPrueba struct {
	Email string `json:"email"`
	Role  string `json:"role"`
	jwt.RegisteredClaims
}

// firmarEC crea un token ES256 con la clave privada indicada.
func firmarEC(t *testing.T, priv *ecdsa.PrivateKey, claims claimsPrueba) string {
	t.Helper()
	token := jwt.NewWithClaims(jwt.SigningMethodES256, claims)
	token.Header["kid"] = kidPrueba
	firmado, err := token.SignedString(priv)
	if err != nil {
		t.Fatalf("SignedString() falló: %v", err)
	}
	return firmado
}

// jwksDeClave arma el documento JWKS con la clave pública de la privada.
func jwksDeClave(t *testing.T, priv *ecdsa.PrivateKey) string {
	t.Helper()
	coordX := base64.RawURLEncoding.EncodeToString(priv.PublicKey.X.Bytes())
	coordY := base64.RawURLEncoding.EncodeToString(priv.PublicKey.Y.Bytes())
	doc := map[string]any{
		"keys": []map[string]string{{
			"kty": "EC", "kid": kidPrueba, "alg": "ES256", "use": "sig",
			"crv": "P-256", "x": coordX, "y": coordY,
		}},
	}
	raw, err := json.Marshal(doc)
	if err != nil {
		t.Fatalf("json.Marshal() falló: %v", err)
	}
	return string(raw)
}

// servidorJWKS levanta un servidor que responde el documento dado.
func servidorJWKS(t *testing.T, cuerpo string) *httptest.Server {
	t.Helper()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(cuerpo))
	}))
	t.Cleanup(srv.Close)
	return srv
}

func clavePrivada(t *testing.T) *ecdsa.PrivateKey {
	t.Helper()
	priv, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatalf("GenerateKey() falló: %v", err)
	}
	return priv
}

func TestVerificadorJWKSValidaTokenFirmado(t *testing.T) {
	priv := clavePrivada(t)
	srv := servidorJWKS(t, jwksDeClave(t, priv))

	verificador, err := NuevoVerificadorJWKS(srv.URL, "authenticated")
	if err != nil {
		t.Fatalf("NuevoVerificadorJWKS() devolvió error: %v", err)
	}

	token := firmarEC(t, priv, claimsPrueba{
		Email: "ana@aquademo.cl",
		Role:  "authenticated",
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:   "c6047fea-ca94-40e8-836b-8f19f1911e7b",
			Audience:  jwt.ClaimStrings{"authenticated"},
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour)),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
		},
	})

	identidad, err := verificador.Verificar(context.Background(), token)
	if err != nil {
		t.Fatalf("Verificar() devolvió error inesperado: %v", err)
	}
	if identidad.UsuarioID.String() != "c6047fea-ca94-40e8-836b-8f19f1911e7b" {
		t.Errorf("UsuarioID = %s, se esperaba el sub del token", identidad.UsuarioID)
	}
	if identidad.Email != "ana@aquademo.cl" {
		t.Errorf("Email = %q, se esperaba ana@aquademo.cl", identidad.Email)
	}
	if identidad.RolAuth != "authenticated" {
		t.Errorf("RolAuth = %q, se esperaba authenticated", identidad.RolAuth)
	}
}

func TestVerificadorJWKSRechazaTokenInvalido(t *testing.T) {
	priv := clavePrivada(t)
	otra := clavePrivada(t)
	srv := servidorJWKS(t, jwksDeClave(t, priv))

	verificador, err := NuevoVerificadorJWKS(srv.URL, "authenticated")
	if err != nil {
		t.Fatalf("NuevoVerificadorJWKS() devolvió error: %v", err)
	}

	casos := []struct {
		nombre string
		token  string
	}{
		{"vacío", ""},
		{"formato inválido", "no-es-un-jwt"},
		{"sin exp", firmarEC(t, priv, claimsPrueba{
			RegisteredClaims: jwt.RegisteredClaims{
				Subject:  "c6047fea-ca94-40e8-836b-8f19f1911e7b",
				Audience: jwt.ClaimStrings{"authenticated"},
			},
		})},
		{"aun no vigente", firmarEC(t, priv, claimsPrueba{
			RegisteredClaims: jwt.RegisteredClaims{
				Subject:   "c6047fea-ca94-40e8-836b-8f19f1911e7b",
				Audience:  jwt.ClaimStrings{"authenticated"},
				ExpiresAt: jwt.NewNumericDate(time.Now().Add(2 * time.Hour)),
				NotBefore: jwt.NewNumericDate(time.Now().Add(time.Hour)),
			},
		})},
		{"firma de otra clave", firmarEC(t, otra, claimsPrueba{
			RegisteredClaims: jwt.RegisteredClaims{
				Subject:   "c6047fea-ca94-40e8-836b-8f19f1911e7b",
				Audience:  jwt.ClaimStrings{"authenticated"},
				ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour)),
			},
		})},
		{"audiencia ajena", firmarEC(t, priv, claimsPrueba{
			RegisteredClaims: jwt.RegisteredClaims{
				Subject:   "c6047fea-ca94-40e8-836b-8f19f1911e7b",
				Audience:  jwt.ClaimStrings{"otra-audiencia"},
				ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour)),
			},
		})},
		{"expirado", firmarEC(t, priv, claimsPrueba{
			RegisteredClaims: jwt.RegisteredClaims{
				Subject:   "c6047fea-ca94-40e8-836b-8f19f1911e7b",
				Audience:  jwt.ClaimStrings{"authenticated"},
				ExpiresAt: jwt.NewNumericDate(time.Now().Add(-time.Hour)),
			},
		})},
		{"sub no UUID", firmarEC(t, priv, claimsPrueba{
			RegisteredClaims: jwt.RegisteredClaims{
				Subject:   "no-soy-uuid",
				Audience:  jwt.ClaimStrings{"authenticated"},
				ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour)),
			},
		})},
	}

	for _, caso := range casos {
		t.Run(caso.nombre, func(t *testing.T) {
			identidad, err := verificador.Verificar(context.Background(), caso.token)
			if !errors.Is(err, ErrTokenInvalido) {
				t.Errorf("error = %v, se esperaba ErrTokenInvalido", err)
			}
			if identidad != (Identidad{}) {
				t.Error("un token rechazado no debe devolver identidad")
			}
		})
	}
}

func TestVerificadorJWKSRechazaConfusionDeAlgoritmo(t *testing.T) {
	priv := clavePrivada(t)
	srv := servidorJWKS(t, jwksDeClave(t, priv))

	verificador, err := NuevoVerificadorJWKS(srv.URL, "authenticated")
	if err != nil {
		t.Fatalf("NuevoVerificadorJWKS() devolvió error: %v", err)
	}

	// Token firmado con HS256 usando la clave pública como secreto: el ataque
	// clásico contra validadores que eligen el algoritmo por la clave.
	claims := jwt.MapClaims{
		"sub": "c6047fea-ca94-40e8-836b-8f19f1911e7b",
		"aud": "authenticated",
		"exp": time.Now().Add(time.Hour).Unix(),
	}
	hs := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	hs.Header["kid"] = kidPrueba
	secreto := base64.RawURLEncoding.EncodeToString(priv.PublicKey.X.Bytes())
	firmado, err := hs.SignedString([]byte(secreto))
	if err != nil {
		t.Fatalf("SignedString() falló: %v", err)
	}

	if _, err := verificador.Verificar(context.Background(), firmado); err == nil {
		t.Error("Verificar() aceptó un token HS256 (confusión de algoritmo)")
	}
}

func TestVerificadorJWKSCacheaLasClaves(t *testing.T) {
	priv := clavePrivada(t)
	peticiones := 0
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		peticiones++
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(jwksDeClave(t, priv)))
	}))
	t.Cleanup(srv.Close)

	verificador, err := NuevoVerificadorJWKS(srv.URL, "authenticated")
	if err != nil {
		t.Fatalf("NuevoVerificadorJWKS() devolvió error: %v", err)
	}

	token := firmarEC(t, priv, claimsPrueba{
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:   "c6047fea-ca94-40e8-836b-8f19f1911e7b",
			Audience:  jwt.ClaimStrings{"authenticated"},
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour)),
		},
	})

	for i := 0; i < 3; i++ {
		if _, err := verificador.Verificar(context.Background(), token); err != nil {
			t.Fatalf("Verificar() en la iteración %d falló: %v", i, err)
		}
	}
	if peticiones != 1 {
		t.Errorf("el servidor JWKS recibió %d peticiones, se esperaba 1 (caché)", peticiones)
	}
}

func TestVerificadorJWKSRechazaJWKSSinClavesUtilizables(t *testing.T) {
	srv := servidorJWKS(t, `{"keys":[]}`)

	verificador, err := NuevoVerificadorJWKS(srv.URL, "authenticated")
	if err != nil {
		t.Fatalf("NuevoVerificadorJWKS() devolvió error: %v", err)
	}

	token := jwt.NewWithClaims(jwt.SigningMethodES256, claimsPrueba{
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:   "c6047fea-ca94-40e8-836b-8f19f1911e7b",
			Audience:  jwt.ClaimStrings{"authenticated"},
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour)),
		},
	})
	firmado, err := token.SignedString(clavePrivada(t))
	if err != nil {
		t.Fatalf("SignedString() falló: %v", err)
	}

	if _, err := verificador.Verificar(context.Background(), firmado); err == nil {
		t.Error("Verificar() aceptó un token con un JWKS sin claves")
	}
}

func TestNuevoVerificadorJWKSRechazaURLVacia(t *testing.T) {
	if _, err := NuevoVerificadorJWKS("  ", "authenticated"); err == nil {
		t.Error("NuevoVerificadorJWKS() aceptó una URL vacía")
	}
}

func TestVerificadorJWKSMantieneAudienciaPorDefecto(t *testing.T) {
	verificador, err := NuevoVerificadorJWKS("https://example.supabase.co/auth/v1/.well-known/jwks.json", "")
	if err != nil {
		t.Fatalf("NuevoVerificadorJWKS() devolvió error: %v", err)
	}
	if verificador.audiencia != AudienciaPorDefecto {
		t.Errorf("audiencia = %q, se esperaba %q", verificador.audiencia, AudienciaPorDefecto)
	}
}

func TestVerificadorJWKSCacheExpira(t *testing.T) {
	priv := clavePrivada(t)
	peticiones := 0
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		peticiones++
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(jwksDeClave(t, priv)))
	}))
	t.Cleanup(srv.Close)

	verificador, err := NuevoVerificadorJWKS(srv.URL, "authenticated")
	if err != nil {
		t.Fatalf("NuevoVerificadorJWKS() devolvió error: %v", err)
	}
	verificador.ConTTL(time.Hour)

	token := firmarEC(t, priv, claimsPrueba{
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:   "c6047fea-ca94-40e8-836b-8f19f1911e7b",
			Audience:  jwt.ClaimStrings{"authenticated"},
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour)),
		},
	})

	for i := 0; i < 2; i++ {
		if i == 1 {
			// Expirar la caché sin depender de la precisión del reloj del sistema.
			verificador.mu.Lock()
			verificador.cacheAt = time.Now().Add(-2 * time.Hour)
			verificador.mu.Unlock()
		}
		if _, err := verificador.Verificar(context.Background(), token); err != nil {
			t.Fatalf("Verificar() en la iteración %d falló: %v", i, err)
		}
	}
	if peticiones != 2 {
		t.Errorf("el servidor JWKS recibió %d peticiones, se esperaban 2 (caché expirada)", peticiones)
	}
}

func TestVerificadorJWKSInformaKidDesconocido(t *testing.T) {
	priv := clavePrivada(t)
	srv := servidorJWKS(t, jwksDeClave(t, priv))

	verificador, err := NuevoVerificadorJWKS(srv.URL, "authenticated")
	if err != nil {
		t.Fatalf("NuevoVerificadorJWKS() devolvió error: %v", err)
	}

	token := jwt.NewWithClaims(jwt.SigningMethodES256, claimsPrueba{
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:   "c6047fea-ca94-40e8-836b-8f19f1911e7b",
			Audience:  jwt.ClaimStrings{"authenticated"},
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour)),
		},
	})
	token.Header["kid"] = "kid-inexistente"
	firmado, err := token.SignedString(priv)
	if err != nil {
		t.Fatalf("SignedString() falló: %v", err)
	}

	_, err = verificador.Verificar(context.Background(), firmado)
	if err == nil {
		t.Fatal("Verificar() aceptó un token con kid desconocido")
	}
	if !strings.Contains(err.Error(), "kid") {
		t.Errorf("el error %q no menciona el kid", err)
	}
}

func TestVerificadorJWKSNoAmplificaConKidsDesconocidos(t *testing.T) {
	priv := clavePrivada(t)
	peticiones := 0
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		peticiones++
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(jwksDeClave(t, priv)))
	}))
	t.Cleanup(srv.Close)

	verificador, err := NuevoVerificadorJWKS(srv.URL, "authenticated")
	if err != nil {
		t.Fatalf("NuevoVerificadorJWKS() devolvió error: %v", err)
	}
	verificador.ConIntervaloMinimo(time.Hour)

	for i := 0; i < 5; i++ {
		token := jwt.NewWithClaims(jwt.SigningMethodES256, claimsPrueba{
			RegisteredClaims: jwt.RegisteredClaims{
				Subject:   "c6047fea-ca94-40e8-836b-8f19f1911e7b",
				Audience:  jwt.ClaimStrings{"authenticated"},
				ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour)),
			},
		})
		token.Header["kid"] = fmt.Sprintf("kid-inexistente-%d", i)
		firmado, err := token.SignedString(priv)
		if err != nil {
			t.Fatalf("SignedString() falló: %v", err)
		}
		if _, err := verificador.Verificar(context.Background(), firmado); err == nil {
			t.Fatalf("Verificar() aceptó un token con kid desconocido (iteración %d)", i)
		}
	}

	// Una sola descarga: los kids desconocidos no vuelven a pedir el JWKS.
	if peticiones != 1 {
		t.Errorf("el servidor JWKS recibió %d peticiones, se esperaba 1 (cache negativo)", peticiones)
	}
}

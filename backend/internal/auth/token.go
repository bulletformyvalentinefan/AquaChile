// Package auth valida tokens de Supabase Auth y expone la identidad resuelta.
// El rol NUNCA se lee del token: se resuelve contra la tabla usuarios.
package auth

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// ErrTokenInvalido agrupa todos los rechazos de token (firma, formato, tiempo).
var ErrTokenInvalido = errors.New("token inválido")

// AudienciaPorDefecto es el valor de `aud` que emite Supabase Auth.
const AudienciaPorDefecto = "authenticated"

// largoMaximoToken acota tokens anómalos antes de procesarlos.
const largoMaximoToken = 8192

// Identidad es el resultado de validar un token. Solo contiene datos firmados
// que usaremos como clave de búsqueda, no el rol.
type Identidad struct {
	UsuarioID domain.ID
	Email     string
	RolAuth   string
}

// Verificador valida un token de acceso y devuelve la identidad.
type Verificador interface {
	Verificar(ctx context.Context, token string) (Identidad, error)
}

// VerificadorHMAC valida JWT firmados con HS256 usando el JWT secret de
// Supabase. Es intercambiable por un verificador asimétrico (JWKS) sin tocar
// el resto del backend.
type VerificadorHMAC struct {
	secreto    []byte
	audiencia  string
	ahora      func() time.Time
	tolerancia time.Duration
}

// NuevoVerificadorHMAC construye el verificador. Falla si el secreto está vacío.
func NuevoVerificadorHMAC(secreto, audiencia string) (*VerificadorHMAC, error) {
	if strings.TrimSpace(secreto) == "" {
		return nil, errors.New("secreto JWT vacío")
	}
	if strings.TrimSpace(audiencia) == "" {
		audiencia = AudienciaPorDefecto
	}
	return &VerificadorHMAC{
		secreto:    []byte(secreto),
		audiencia:  audiencia,
		ahora:      time.Now,
		tolerancia: 30 * time.Second,
	}, nil
}

// ConReloj reemplaza la fuente de tiempo (pruebas deterministas).
func (v *VerificadorHMAC) ConReloj(ahora func() time.Time) *VerificadorHMAC {
	v.ahora = ahora
	return v
}

// ConTolerancia ajusta la tolerancia de reloj aplicada a exp/nbf.
func (v *VerificadorHMAC) ConTolerancia(tolerancia time.Duration) *VerificadorHMAC {
	v.tolerancia = tolerancia
	return v
}

// claims son los campos del payload que nos interesan.
type claims struct {
	Sub   string          `json:"sub"`
	Email string          `json:"email"`
	Role  string          `json:"role"`
	Exp   int64           `json:"exp"`
	Nbf   int64           `json:"nbf"`
	Aud   json.RawMessage `json:"aud"`
}

// Verificar valida formato, algoritmo, firma, tiempos y audiencia.
func (v *VerificadorHMAC) Verificar(_ context.Context, token string) (Identidad, error) {
	token = strings.TrimSpace(token)
	if token == "" || len(token) > largoMaximoToken {
		return Identidad{}, fmt.Errorf("%w: largo", ErrTokenInvalido)
	}

	partes := strings.Split(token, ".")
	if len(partes) != 3 {
		return Identidad{}, fmt.Errorf("%w: formato", ErrTokenInvalido)
	}

	cabecera, err := decodificar(partes[0])
	if err != nil {
		return Identidad{}, fmt.Errorf("%w: cabecera", ErrTokenInvalido)
	}
	var meta struct {
		Alg string `json:"alg"`
	}
	if err := json.Unmarshal(cabecera, &meta); err != nil {
		return Identidad{}, fmt.Errorf("%w: cabecera no JSON", ErrTokenInvalido)
	}
	if !strings.EqualFold(meta.Alg, "HS256") {
		return Identidad{}, fmt.Errorf("%w: algoritmo %q no permitido", ErrTokenInvalido, meta.Alg)
	}

	firma, err := decodificar(partes[2])
	if err != nil {
		return Identidad{}, fmt.Errorf("%w: firma", ErrTokenInvalido)
	}
	mac := hmac.New(sha256.New, v.secreto)
	mac.Write([]byte(partes[0] + "." + partes[1]))
	if !hmac.Equal(firma, mac.Sum(nil)) {
		return Identidad{}, fmt.Errorf("%w: firma no coincide", ErrTokenInvalido)
	}

	payload, err := decodificar(partes[1])
	if err != nil {
		return Identidad{}, fmt.Errorf("%w: payload", ErrTokenInvalido)
	}
	var datos claims
	if err := json.Unmarshal(payload, &datos); err != nil {
		return Identidad{}, fmt.Errorf("%w: payload no JSON", ErrTokenInvalido)
	}

	if err := v.validarTiempos(datos); err != nil {
		return Identidad{}, err
	}
	if !datos.audienciaValida(v.audiencia) {
		return Identidad{}, fmt.Errorf("%w: audiencia esperada %q", ErrTokenInvalido, v.audiencia)
	}

	id, err := domain.ParseID(datos.Sub)
	if err != nil {
		return Identidad{}, fmt.Errorf("%w: sub no es UUID", ErrTokenInvalido)
	}

	return Identidad{UsuarioID: id, Email: datos.Email, RolAuth: datos.Role}, nil
}

func (v *VerificadorHMAC) validarTiempos(datos claims) error {
	ahora := v.ahora()
	if datos.Exp == 0 {
		return fmt.Errorf("%w: sin exp", ErrTokenInvalido)
	}
	if ahora.After(time.Unix(datos.Exp, 0).Add(v.tolerancia)) {
		return fmt.Errorf("%w: expirado", ErrTokenInvalido)
	}
	if datos.Nbf != 0 && ahora.Add(v.tolerancia).Before(time.Unix(datos.Nbf, 0)) {
		return fmt.Errorf("%w: aún no vigente", ErrTokenInvalido)
	}
	return nil
}

// audienciaValida acepta `aud` como string o como arreglo de strings.
func (c claims) audienciaValida(esperada string) bool {
	if len(c.Aud) == 0 {
		return false
	}
	var unica string
	if err := json.Unmarshal(c.Aud, &unica); err == nil {
		return unica == esperada
	}
	var lista []string
	if err := json.Unmarshal(c.Aud, &lista); err == nil {
		for _, audiencia := range lista {
			if audiencia == esperada {
				return true
			}
		}
	}
	return false
}

func decodificar(segmento string) ([]byte, error) {
	return base64.RawURLEncoding.DecodeString(segmento)
}

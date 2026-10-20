package auth

import (
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"math/big"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/golang-jwt/jwt/v5"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// ErrJWKSIndisponible indica que no se pudieron obtener las claves públicas.
var ErrJWKSIndisponible = errors.New("JWKS no disponible")

// jwksCacheTTL es la vigencia de las claves públicas cacheadas. Supabase rota
// las claves con poca frecuencia, así que una caché corta es suficiente.
const jwksCacheTTL = 15 * time.Minute

// jwksDocumento es la respuesta del endpoint JWKS de Supabase.
type jwksDocumento struct {
	Keys []struct {
		Kty string `json:"kty"`
		Kid string `json:"kid"`
		Alg string `json:"alg"`
		Use string `json:"use"`
		Crv string `json:"crv"`
		X   string `json:"x"`
		Y   string `json:"y"`
	} `json:"keys"`
}

// VerificadorJWKS valida tokens firmados con ES256 usando las claves públicas
// publicadas por Supabase en su endpoint JWKS. El rol nunca sale del token:
// se resuelve contra la tabla usuarios (REQ-SEC-02).
type VerificadorJWKS struct {
	url       string
	audiencia string
	cliente   *http.Client
	ttl       time.Duration

	mu      sync.Mutex
	cache   map[string]any
	cacheAt time.Time
}

// NuevoVerificadorJWKS construye el verificador. Falla si la URL está vacía.
func NuevoVerificadorJWKS(url, audiencia string) (*VerificadorJWKS, error) {
	if strings.TrimSpace(url) == "" {
		return nil, errors.New("URL de JWKS vacía")
	}
	if strings.TrimSpace(audiencia) == "" {
		audiencia = AudienciaPorDefecto
	}
	return &VerificadorJWKS{
		url:       url,
		audiencia: audiencia,
		cliente:   &http.Client{Timeout: 10 * time.Second},
		ttl:       jwksCacheTTL,
		cache:     map[string]any{},
	}, nil
}

// ConTTL ajusta la vigencia de la caché de claves (pruebas).
func (v *VerificadorJWKS) ConTTL(ttl time.Duration) *VerificadorJWKS {
	v.ttl = ttl
	return v
}

// ConClienteHTTP reemplaza el cliente HTTP (pruebas).
func (v *VerificadorJWKS) ConClienteHTTP(cliente *http.Client) *VerificadorJWKS {
	v.cliente = cliente
	return v
}

// Verificar valida firma, audiencia y tiempos del token.
func (v *VerificadorJWKS) Verificar(ctx context.Context, token string) (Identidad, error) {
	token = strings.TrimSpace(token)
	if token == "" || len(token) > largoMaximoToken {
		return Identidad{}, fmt.Errorf("%w: largo", ErrTokenInvalido)
	}

	parsed, err := jwt.Parse(token, func(t *jwt.Token) (any, error) {
		// Solo ES256: un token con "alg":"none" u otro algoritmo se rechaza.
		if _, ok := t.Method.(*jwt.SigningMethodECDSA); !ok {
			return nil, fmt.Errorf("algoritmo %q no permitido", t.Header["alg"])
		}
		kid, _ := t.Header["kid"].(string)
		return v.clave(ctx, kid)
	}, jwt.WithAudience(v.audiencia), jwt.WithValidMethods([]string{"ES256"}), jwt.WithExpirationRequired())
	if err != nil {
		return Identidad{}, fmt.Errorf("%w: %v", ErrTokenInvalido, err)
	}
	if !parsed.Valid {
		return Identidad{}, fmt.Errorf("%w: token inválido", ErrTokenInvalido)
	}

	claims, ok := parsed.Claims.(jwt.MapClaims)
	if !ok {
		return Identidad{}, fmt.Errorf("%w: claims inesperados", ErrTokenInvalido)
	}

	sub, _ := claims["sub"].(string)
	id, err := domain.ParseID(sub)
	if err != nil {
		return Identidad{}, fmt.Errorf("%w: sub no es UUID", ErrTokenInvalido)
	}
	email, _ := claims["email"].(string)
	rolAuth, _ := claims["role"].(string)

	return Identidad{UsuarioID: id, Email: email, RolAuth: rolAuth}, nil
}

// clave devuelve la clave pública para el kid, usando la caché cuando sigue vigente.
func (v *VerificadorJWKS) clave(ctx context.Context, kid string) (any, error) {
	v.mu.Lock()
	defer v.mu.Unlock()

	if v.cache != nil && time.Since(v.cacheAt) < v.ttl {
		if key, ok := v.cache[kid]; ok {
			return key, nil
		}
	}

	claves, err := v.descargar(ctx)
	if err != nil {
		return nil, err
	}
	v.cache = claves
	v.cacheAt = time.Now()

	key, ok := claves[kid]
	if !ok {
		return nil, fmt.Errorf("%w: kid %q desconocido", ErrJWKSIndisponible, kid)
	}
	return key, nil
}

// descargar pide el JWKS y convierte las claves EC a crypto.PublicKey.
func (v *VerificadorJWKS) descargar(ctx context.Context) (map[string]any, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, v.url, nil)
	if err != nil {
		return nil, fmt.Errorf("%w: %v", ErrJWKSIndisponible, err)
	}
	resp, err := v.cliente.Do(req)
	if err != nil {
		return nil, fmt.Errorf("%w: %v", ErrJWKSIndisponible, err)
	}
	defer func() { _ = resp.Body.Close() }()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("%w: HTTP %d", ErrJWKSIndisponible, resp.StatusCode)
	}

	var documento jwksDocumento
	if err := json.NewDecoder(resp.Body).Decode(&documento); err != nil {
		return nil, fmt.Errorf("%w: %v", ErrJWKSIndisponible, err)
	}

	claves := make(map[string]any, len(documento.Keys))
	for _, key := range documento.Keys {
		if key.Kty != "EC" || key.Crv != "P-256" {
			continue
		}
		parsed, err := parseECPublicKey(key.X, key.Y)
		if err != nil {
			continue
		}
		claves[key.Kid] = parsed
	}
	if len(claves) == 0 {
		return nil, fmt.Errorf("%w: el documento no trae claves EC utilizables", ErrJWKSIndisponible)
	}
	return claves, nil
}

// parseECPublicKey reconstruye una clave pública P-256 desde sus coordenadas
// base64url, tal como las publica el JWKS de Supabase.
func parseECPublicKey(x, y string) (*ecdsa.PublicKey, error) {
	coordX, err := base64.RawURLEncoding.DecodeString(x)
	if err != nil {
		return nil, fmt.Errorf("coordenada X inválida: %w", err)
	}
	coordY, err := base64.RawURLEncoding.DecodeString(y)
	if err != nil {
		return nil, fmt.Errorf("coordenada Y inválida: %w", err)
	}
	return &ecdsa.PublicKey{
		Curve: elliptic.P256(),
		X:     new(big.Int).SetBytes(coordX),
		Y:     new(big.Int).SetBytes(coordY),
	}, nil
}

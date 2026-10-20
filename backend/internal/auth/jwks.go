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

// jwksKidDesconocidoTTL es la vigencia del cache negativo por kid. Un token
// invalido con un kid que no existe no puede provocar una descarga nueva del
// JWKS en cada peticion (REQ-SEC-01).
const jwksKidDesconocidoTTL = 5 * time.Minute

// jwksIntervaloMinimo limita la frecuencia de descarga del JWKS aunque la
// cache siga vigente: acota la amplificacion contra el proveedor de identidad.
const jwksIntervaloMinimo = time.Minute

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
	intervalo time.Duration

	mu             sync.Mutex
	cache          map[string]any
	cacheAt        time.Time
	ultimaDescarga time.Time
	desconocidos   map[string]time.Time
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
		url:          url,
		audiencia:    audiencia,
		cliente:      &http.Client{Timeout: 10 * time.Second},
		ttl:          jwksCacheTTL,
		intervalo:    jwksIntervaloMinimo,
		cache:        map[string]any{},
		desconocidos: map[string]time.Time{},
	}, nil
}

// ConTTL ajusta la vigencia de la caché de claves (pruebas).
func (v *VerificadorJWKS) ConTTL(ttl time.Duration) *VerificadorJWKS {
	v.ttl = ttl
	return v
}

// ConIntervaloMinimo ajusta el intervalo mínimo entre descargas (pruebas).
func (v *VerificadorJWKS) ConIntervaloMinimo(intervalo time.Duration) *VerificadorJWKS {
	v.intervalo = intervalo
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
//
// La descarga no ocurre con el mutex tomado: un token inválido no puede
// bloquear las verificaciones en curso. Un kid desconocido se cachea como
// negativo para no pedir el JWKS en cada petición (REQ-SEC-01).
func (v *VerificadorJWKS) clave(ctx context.Context, kid string) (any, error) {
	v.mu.Lock()
	cacheVigente := v.cache != nil && time.Since(v.cacheAt) < v.ttl
	if cacheVigente {
		if key, ok := v.cache[kid]; ok {
			v.mu.Unlock()
			return key, nil
		}
		if visto, ok := v.desconocidos[kid]; ok && time.Since(visto) < jwksKidDesconocidoTTL {
			v.mu.Unlock()
			return nil, fmt.Errorf("%w: kid %q desconocido", ErrJWKSIndisponible, kid)
		}
	}
	puedeDescargar := !cacheVigente || time.Since(v.ultimaDescarga) >= v.intervalo
	v.mu.Unlock()

	if !puedeDescargar {
		v.marcarDesconocido(kid)
		return nil, fmt.Errorf("%w: kid %q desconocido", ErrJWKSIndisponible, kid)
	}

	claves, err := v.descargar(ctx)
	if err != nil {
		return nil, err
	}

	v.mu.Lock()
	v.cache = claves
	v.cacheAt = time.Now()
	v.ultimaDescarga = v.cacheAt
	v.desconocidos = map[string]time.Time{}
	key, ok := claves[kid]
	if !ok {
		v.desconocidos[kid] = v.cacheAt
	}
	v.mu.Unlock()

	if !ok {
		return nil, fmt.Errorf("%w: kid %q desconocido", ErrJWKSIndisponible, kid)
	}
	return key, nil
}

// marcarDesconocido recuerda un kid ausente del JWKS para no volver a
// descargar las claves durante la ventana de cache negativo.
func (v *VerificadorJWKS) marcarDesconocido(kid string) {
	v.mu.Lock()
	defer v.mu.Unlock()
	if v.desconocidos == nil {
		v.desconocidos = map[string]time.Time{}
	}
	v.desconocidos[kid] = time.Now()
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

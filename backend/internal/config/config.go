// Package config carga y valida la configuración del backend AquaChile desde
// variables de entorno. En producción exige las credenciales mínimas para no
// arrancar con una configuración incompleta.
package config

import (
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/bulletformyvalentinefan/AquaChileProyectoGanador/backend/internal/domain"
)

// Entornos soportados por el backend.
const (
	EnvDevelopment = "development"
	EnvTest        = "test"
	EnvProduction  = "production"
)

// UsuarioDemo describe un perfil interno sembrado en memoria para desarrollo.
type UsuarioDemo struct {
	ID     string
	Email  string
	Nombre string
	Rol    string
}

// Buckets agrupa los nombres de los buckets privados de Supabase Storage.
type Buckets struct {
	CV           string
	Descriptores string
	Informes     string
}

// DefaultPIIHashSecret es el secreto de desarrollo para hashear PII. En
// producción debe reemplazarse por un valor propio.
const DefaultPIIHashSecret = "dev-pepper-cambiar-en-produccion"

// RateLimit define los límites del endpoint público de postulación.
type RateLimit struct {
	PublicPerHour    int
	PublicBlockAfter int
}

// Config es la configuración efectiva del proceso.
type Config struct {
	Env                    string
	Port                   int
	ShutdownTimeout        time.Duration
	CORSOrigins            []string
	TrustedProxies         []string
	DatabaseURL            string
	SupabaseURL            string
	SupabaseAnonKey        string
	SupabaseServiceRoleKey string
	SupabaseJWTSecret      string
	SupabaseJWKSURL        string
	SupabaseJWTAudience    string
	PIIHashSecret          string
	Buckets                Buckets
	RateLimit              RateLimit
	UsuariosDemo           []UsuarioDemo
}

// Lookup permite inyectar el origen de variables para pruebas deterministas.
type Lookup func(key string) (string, bool)

// Load lee la configuración desde el entorno real del proceso.
func Load() (Config, error) {
	return load(os.LookupEnv)
}

func load(lookup Lookup) (Config, error) {
	port, err := intOrFirst(lookup, []string{"BACKEND_PORT", "PORT"}, 8080)
	if err != nil {
		return Config{}, err
	}
	shutdown, err := durationOr(lookup, "SHUTDOWN_TIMEOUT", 10*time.Second)
	if err != nil {
		return Config{}, err
	}
	publicPerHour, err := intOr(lookup, "RATE_LIMIT_PUBLIC_PER_HOUR", 5)
	if err != nil {
		return Config{}, err
	}
	publicBlockAfter, err := intOr(lookup, "RATE_LIMIT_PUBLIC_BLOCK_AFTER", 10)
	if err != nil {
		return Config{}, err
	}
	usuariosDemo, err := usuariosDemoOr(lookup)
	if err != nil {
		return Config{}, err
	}

	cfg := Config{
		Env:             strings.ToLower(stringOr(lookup, "APP_ENV", EnvDevelopment)),
		Port:            port,
		ShutdownTimeout: shutdown,
		CORSOrigins:     csvOr(lookup, "CORS_ORIGINS", []string{"http://localhost:5173"}),
		// Sin proxies de confianza la cabecera X-Forwarded-For se ignora: el
		// limitador de tasa y el hash de IP no pueden ser falseados por el
		// cliente (REQ-SEC-06).
		TrustedProxies:         csvOr(lookup, "TRUSTED_PROXY_IPS", nil),
		DatabaseURL:            stringOr(lookup, "DATABASE_URL", ""),
		SupabaseURL:            stringOr(lookup, "SUPABASE_URL", ""),
		SupabaseAnonKey:        firstOf(lookup, "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_ANON_KEY"),
		SupabaseServiceRoleKey: firstOf(lookup, "SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY"),
		SupabaseJWTSecret:      stringOr(lookup, "SUPABASE_JWT_SECRET", ""),
		SupabaseJWKSURL:        stringOr(lookup, "SUPABASE_JWKS_URL", ""),
		SupabaseJWTAudience:    stringOr(lookup, "SUPABASE_JWT_AUD", "authenticated"),
		PIIHashSecret:          stringOr(lookup, "PII_HASH_SECRET", DefaultPIIHashSecret),
		Buckets: Buckets{
			CV:           stringOr(lookup, "STORAGE_BUCKET_CV", "cv"),
			Descriptores: stringOr(lookup, "STORAGE_BUCKET_DESCRIPTORES", "descriptores"),
			Informes:     stringOr(lookup, "STORAGE_BUCKET_INFORMES", "informes"),
		},
		RateLimit: RateLimit{
			PublicPerHour:    publicPerHour,
			PublicBlockAfter: publicBlockAfter,
		},
		UsuariosDemo: usuariosDemo,
	}

	if err := cfg.validate(); err != nil {
		return Config{}, err
	}
	return cfg, nil
}

func (c Config) validate() error {
	switch c.Env {
	case EnvDevelopment, EnvTest, EnvProduction:
	default:
		return fmt.Errorf("APP_ENV inválido: %q (use %s, %s o %s)", c.Env, EnvDevelopment, EnvTest, EnvProduction)
	}
	if c.Port < 1 || c.Port > 65535 {
		return fmt.Errorf("PORT fuera de rango: %d", c.Port)
	}
	if c.ShutdownTimeout <= 0 {
		return fmt.Errorf("SHUTDOWN_TIMEOUT debe ser mayor a cero")
	}
	if c.RateLimit.PublicPerHour <= 0 {
		return fmt.Errorf("RATE_LIMIT_PUBLIC_PER_HOUR debe ser mayor a cero")
	}
	if c.RateLimit.PublicBlockAfter < c.RateLimit.PublicPerHour {
		return fmt.Errorf("RATE_LIMIT_PUBLIC_BLOCK_AFTER debe ser mayor o igual a RATE_LIMIT_PUBLIC_PER_HOUR")
	}
	if len(c.UsuariosDemo) > 0 && c.Env == EnvProduction {
		return fmt.Errorf("USUARIOS_DEMO no está permitido en producción")
	}
	if c.Env == EnvProduction && c.PIIHashSecret == DefaultPIIHashSecret {
		return fmt.Errorf("PII_HASH_SECRET debe configurarse con un valor propio en producción")
	}
	if c.Env != EnvProduction {
		return nil
	}

	required := []struct {
		key   string
		value string
	}{
		{"DATABASE_URL", c.DatabaseURL},
		{"SUPABASE_URL", c.SupabaseURL},
		{"SUPABASE_SERVICE_ROLE_KEY", c.SupabaseServiceRoleKey},
	}
	for _, item := range required {
		if item.value == "" {
			return fmt.Errorf("%s es obligatoria en producción", item.key)
		}
	}
	// Supabase firma con ES256 (JWKS). El secreto HS256 se acepta solo como
	// compatibilidad con proyectos antiguos; sin ninguno no hay validación.
	if c.SupabaseJWKSURL == "" && c.SupabaseJWTSecret == "" {
		return fmt.Errorf("SUPABASE_JWKS_URL o SUPABASE_JWT_SECRET es obligatoria en producción")
	}
	if len(c.CORSOrigins) == 0 {
		return fmt.Errorf("CORS_ORIGINS es obligatoria en producción")
	}
	for _, origin := range c.CORSOrigins {
		if origin == "*" {
			return fmt.Errorf("CORS_ORIGINS no puede ser * en producción")
		}
	}
	return nil
}

func stringOr(lookup Lookup, key, fallback string) string {
	if value, ok := lookup(key); ok {
		if trimmed := strings.TrimSpace(value); trimmed != "" {
			return trimmed
		}
	}
	return fallback
}

// firstOf devuelve el primer valor no vacío entre varias claves. Permite
// aceptar el nombre canónico del proyecto y su alias histórico.
func firstOf(lookup Lookup, keys ...string) string {
	for _, key := range keys {
		if value, ok := lookup(key); ok {
			if trimmed := strings.TrimSpace(value); trimmed != "" {
				return trimmed
			}
		}
	}
	return ""
}

// intOrFirst devuelve el primer entero no vacío entre varias claves.
func intOrFirst(lookup Lookup, keys []string, fallback int) (int, error) {
	for _, key := range keys {
		raw, ok := lookup(key)
		if !ok || strings.TrimSpace(raw) == "" {
			continue
		}
		value, err := strconv.Atoi(strings.TrimSpace(raw))
		if err != nil {
			return 0, fmt.Errorf("%s debe ser un número entero: %q", key, raw)
		}
		return value, nil
	}
	return fallback, nil
}

func intOr(lookup Lookup, key string, fallback int) (int, error) {
	raw, ok := lookup(key)
	if !ok || strings.TrimSpace(raw) == "" {
		return fallback, nil
	}
	value, err := strconv.Atoi(strings.TrimSpace(raw))
	if err != nil {
		return 0, fmt.Errorf("%s debe ser un número entero: %q", key, raw)
	}
	return value, nil
}

func durationOr(lookup Lookup, key string, fallback time.Duration) (time.Duration, error) {
	raw, ok := lookup(key)
	if !ok || strings.TrimSpace(raw) == "" {
		return fallback, nil
	}
	value, err := time.ParseDuration(strings.TrimSpace(raw))
	if err != nil {
		return 0, fmt.Errorf("%s debe ser una duración válida (ej. 10s): %q", key, raw)
	}
	return value, nil
}

func csvOr(lookup Lookup, key string, fallback []string) []string {
	raw, ok := lookup(key)
	if !ok || strings.TrimSpace(raw) == "" {
		return fallback
	}
	parts := strings.Split(raw, ",")
	values := make([]string, 0, len(parts))
	for _, part := range parts {
		if trimmed := strings.TrimSpace(part); trimmed != "" {
			values = append(values, trimmed)
		}
	}
	if len(values) == 0 {
		return fallback
	}
	return values
}

// usuariosDemoOr parsea USUARIOS_DEMO con formato id|email|nombre|rol separados
// por ';'. Solo para desarrollo y pruebas (rechazado en producción).
func usuariosDemoOr(lookup Lookup) ([]UsuarioDemo, error) {
	raw, ok := lookup("USUARIOS_DEMO")
	if !ok || strings.TrimSpace(raw) == "" {
		return nil, nil
	}

	entradas := strings.Split(raw, ";")
	usuarios := make([]UsuarioDemo, 0, len(entradas))
	for _, entrada := range entradas {
		entrada = strings.TrimSpace(entrada)
		if entrada == "" {
			continue
		}
		campos := strings.Split(entrada, "|")
		if len(campos) != 4 {
			return nil, fmt.Errorf("USUARIOS_DEMO: %q debe tener el formato id|email|nombre|rol", entrada)
		}
		id := strings.TrimSpace(campos[0])
		if _, err := domain.ParseID(id); err != nil {
			return nil, fmt.Errorf("USUARIOS_DEMO: id inválido en %q: %w", entrada, err)
		}
		rol := strings.TrimSpace(campos[3])
		if _, err := domain.ParseRol(rol); err != nil {
			return nil, fmt.Errorf("USUARIOS_DEMO: %w", err)
		}
		usuarios = append(usuarios, UsuarioDemo{
			ID:     id,
			Email:  strings.TrimSpace(campos[1]),
			Nombre: strings.TrimSpace(campos[2]),
			Rol:    rol,
		})
	}
	return usuarios, nil
}

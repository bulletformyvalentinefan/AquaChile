package config

import (
	"strings"
	"testing"
	"time"
)

func lookupFrom(values map[string]string) Lookup {
	return func(key string) (string, bool) {
		value, ok := values[key]
		return value, ok
	}
}

func TestLoadDefaults(t *testing.T) {
	cfg, err := load(lookupFrom(map[string]string{}))
	if err != nil {
		t.Fatalf("load() devolvió error inesperado: %v", err)
	}
	if cfg.Env != EnvDevelopment {
		t.Errorf("Env = %q, se esperaba %q", cfg.Env, EnvDevelopment)
	}
	if cfg.Port != 8080 {
		t.Errorf("Port = %d, se esperaba 8080", cfg.Port)
	}
	if cfg.ShutdownTimeout != 10*time.Second {
		t.Errorf("ShutdownTimeout = %s, se esperaba 10s", cfg.ShutdownTimeout)
	}
	if len(cfg.CORSOrigins) != 1 || cfg.CORSOrigins[0] != "http://localhost:5173" {
		t.Errorf("CORSOrigins = %v, se esperaba [http://localhost:5173]", cfg.CORSOrigins)
	}
	if cfg.Buckets.CV != "cv" || cfg.Buckets.Descriptores != "descriptores" || cfg.Buckets.Informes != "informes" {
		t.Errorf("Buckets = %+v, se esperaban los valores por defecto", cfg.Buckets)
	}
	if cfg.RateLimit.PublicPerHour != 5 || cfg.RateLimit.PublicBlockAfter != 10 {
		t.Errorf("RateLimit = %+v, se esperaba {5 10}", cfg.RateLimit)
	}
}

func TestLoadOverrides(t *testing.T) {
	cfg, err := load(lookupFrom(map[string]string{
		"APP_ENV":                       "test",
		"PORT":                          "9090",
		"SHUTDOWN_TIMEOUT":              "5s",
		"CORS_ORIGINS":                  "https://app.example.cl, https://admin.example.cl",
		"DATABASE_URL":                  "postgres://user:pass@localhost:5432/db",
		"SUPABASE_URL":                  "https://example.supabase.co",
		"SUPABASE_ANON_KEY":             "anon-key",
		"SUPABASE_SERVICE_ROLE_KEY":     "service-key",
		"SUPABASE_JWT_SECRET":           "jwt-secret",
		"STORAGE_BUCKET_CV":             "cv-test",
		"RATE_LIMIT_PUBLIC_PER_HOUR":    "3",
		"RATE_LIMIT_PUBLIC_BLOCK_AFTER": "6",
	}))
	if err != nil {
		t.Fatalf("load() devolvió error inesperado: %v", err)
	}
	if cfg.Env != EnvTest {
		t.Errorf("Env = %q, se esperaba %q", cfg.Env, EnvTest)
	}
	if cfg.Port != 9090 {
		t.Errorf("Port = %d, se esperaba 9090", cfg.Port)
	}
	if cfg.ShutdownTimeout != 5*time.Second {
		t.Errorf("ShutdownTimeout = %s, se esperaba 5s", cfg.ShutdownTimeout)
	}
	if len(cfg.CORSOrigins) != 2 {
		t.Fatalf("CORSOrigins = %v, se esperaban 2 elementos", cfg.CORSOrigins)
	}
	if cfg.Buckets.CV != "cv-test" {
		t.Errorf("Buckets.CV = %q, se esperaba cv-test", cfg.Buckets.CV)
	}
	if cfg.RateLimit.PublicPerHour != 3 || cfg.RateLimit.PublicBlockAfter != 6 {
		t.Errorf("RateLimit = %+v, se esperaba {3 6}", cfg.RateLimit)
	}
}

func TestLoadSinProxiesDeConfianza(t *testing.T) {
	cfg, err := load(lookupFrom(map[string]string{"APP_ENV": "test"}))
	if err != nil {
		t.Fatalf("load() devolvió error inesperado: %v", err)
	}
	if len(cfg.TrustedProxies) != 0 {
		t.Errorf("TrustedProxies = %v, se esperaba una lista vacía", cfg.TrustedProxies)
	}
}

func TestLoadAceptaProxiesDeConfianza(t *testing.T) {
	cfg, err := load(lookupFrom(map[string]string{
		"APP_ENV":           "test",
		"TRUSTED_PROXY_IPS": "10.0.0.0/8, 198.51.100.4",
	}))
	if err != nil {
		t.Fatalf("load() devolvió error inesperado: %v", err)
	}
	if len(cfg.TrustedProxies) != 2 {
		t.Fatalf("TrustedProxies = %v, se esperaban 2 elementos", cfg.TrustedProxies)
	}
	if cfg.TrustedProxies[0] != "10.0.0.0/8" || cfg.TrustedProxies[1] != "198.51.100.4" {
		t.Errorf("TrustedProxies = %v, se esperaba [10.0.0.0/8 198.51.100.4]", cfg.TrustedProxies)
	}
}

func TestLoadRejectsInvalidEnvironment(t *testing.T) {
	_, err := load(lookupFrom(map[string]string{"APP_ENV": "staging"}))
	if err == nil {
		t.Fatal("load() debía fallar con APP_ENV inválido")
	}
	if !strings.Contains(err.Error(), "APP_ENV inválido") {
		t.Errorf("error = %q, se esperaba mención a APP_ENV inválido", err)
	}
}

func TestLoadRejectsInvalidPort(t *testing.T) {
	cases := map[string]string{"PORT": "abc"}
	if _, err := load(lookupFrom(cases)); err == nil {
		t.Fatal("load() debía fallar con PORT no numérico")
	}
	if _, err := load(lookupFrom(map[string]string{"PORT": "70000"})); err == nil {
		t.Fatal("load() debía fallar con PORT fuera de rango")
	}
}

func TestLoadRejectsInvalidDuration(t *testing.T) {
	_, err := load(lookupFrom(map[string]string{"SHUTDOWN_TIMEOUT": "diez segundos"}))
	if err == nil {
		t.Fatal("load() debía fallar con SHUTDOWN_TIMEOUT inválido")
	}
}

func TestLoadRejectsInvalidRateLimit(t *testing.T) {
	_, err := load(lookupFrom(map[string]string{
		"RATE_LIMIT_PUBLIC_PER_HOUR":    "10",
		"RATE_LIMIT_PUBLIC_BLOCK_AFTER": "5",
	}))
	if err == nil {
		t.Fatal("load() debía fallar si el bloqueo es menor que el límite por hora")
	}
}

func TestLoadProductionRequiresSecrets(t *testing.T) {
	_, err := load(lookupFrom(map[string]string{"APP_ENV": "production"}))
	if err == nil {
		t.Fatal("load() debía fallar en producción sin secretos")
	}
}

func TestLoadProductionRejectsWildcardCORS(t *testing.T) {
	_, err := load(lookupFrom(map[string]string{
		"APP_ENV":                   "production",
		"DATABASE_URL":              "postgres://user:pass@localhost:5432/db",
		"SUPABASE_URL":              "https://example.supabase.co",
		"SUPABASE_SERVICE_ROLE_KEY": "service-key",
		"SUPABASE_JWT_SECRET":       "jwt-secret",
		"CORS_ORIGINS":              "*",
	}))
	if err == nil {
		t.Fatal("load() debía rechazar CORS * en producción")
	}
}

func TestLoadProductionSucceeds(t *testing.T) {
	cfg, err := load(lookupFrom(map[string]string{
		"APP_ENV":                   "production",
		"DATABASE_URL":              "postgres://user:pass@localhost:5432/db",
		"SUPABASE_URL":              "https://example.supabase.co",
		"SUPABASE_SERVICE_ROLE_KEY": "service-key",
		"SUPABASE_JWT_SECRET":       "jwt-secret",
		"PII_HASH_SECRET":           "pepper-propio",
		"CORS_ORIGINS":              "https://aquachile.vercel.app",
	}))
	if err != nil {
		t.Fatalf("load() devolvió error inesperado: %v", err)
	}
	if cfg.Env != EnvProduction {
		t.Errorf("Env = %q, se esperaba %q", cfg.Env, EnvProduction)
	}
}

func TestLoadProduccionRechazaPepperPorDefecto(t *testing.T) {
	_, err := load(lookupFrom(map[string]string{
		"APP_ENV":                   "production",
		"DATABASE_URL":              "postgres://user:pass@localhost:5432/db",
		"SUPABASE_URL":              "https://example.supabase.co",
		"SUPABASE_SERVICE_ROLE_KEY": "service-key",
		"SUPABASE_JWT_SECRET":       "jwt-secret",
		"CORS_ORIGINS":              "https://aquachile.vercel.app",
	}))
	if err == nil {
		t.Fatal("load() debía rechazar el pepper por defecto en producción")
	}
}

func TestCSVOrTrimsAndDropsEmpty(t *testing.T) {
	got := csvOr(lookupFrom(map[string]string{"CORS_ORIGINS": " a , ,b, "}), "CORS_ORIGINS", []string{"fallback"})
	if len(got) != 2 || got[0] != "a" || got[1] != "b" {
		t.Errorf("csvOr() = %v, se esperaba [a b]", got)
	}
}

func TestLoadUsuariosDemoValidos(t *testing.T) {
	cfg, err := load(lookupFrom(map[string]string{
		"USUARIOS_DEMO": "11111111-1111-4111-8111-111111111111|ana@demo.cl|Ana|analista;" +
			"22222222-2222-4222-8222-222222222222|eva@demo.cl|Eva|evaluador",
	}))
	if err != nil {
		t.Fatalf("load() devolvió error inesperado: %v", err)
	}
	if len(cfg.UsuariosDemo) != 2 {
		t.Fatalf("UsuariosDemo tiene %d entradas, se esperaban 2", len(cfg.UsuariosDemo))
	}
	if cfg.UsuariosDemo[0].Nombre != "Ana" || cfg.UsuariosDemo[1].Rol != "evaluador" {
		t.Errorf("UsuariosDemo = %+v", cfg.UsuariosDemo)
	}
	if cfg.SupabaseJWTAudience != "authenticated" {
		t.Errorf("SupabaseJWTAudience = %q, se esperaba authenticated", cfg.SupabaseJWTAudience)
	}
}

func TestLoadUsuariosDemoInvalidos(t *testing.T) {
	casos := map[string]string{
		"campos faltantes": "11111111-1111-4111-8111-111111111111|ana@demo.cl|Ana",
		"id inválido":      "no-es-uuid|ana@demo.cl|Ana|analista",
		"rol inválido":     "11111111-1111-4111-8111-111111111111|ana@demo.cl|Ana|superuser",
	}
	for nombre, valor := range casos {
		t.Run(nombre, func(t *testing.T) {
			if _, err := load(lookupFrom(map[string]string{"USUARIOS_DEMO": valor})); err == nil {
				t.Fatalf("load() debía rechazar USUARIOS_DEMO=%q", valor)
			}
		})
	}
}

func TestLoadUsuariosDemoRechazadoEnProduccion(t *testing.T) {
	_, err := load(lookupFrom(map[string]string{
		"APP_ENV":                   "production",
		"DATABASE_URL":              "postgres://user:pass@localhost:5432/db",
		"SUPABASE_URL":              "https://example.supabase.co",
		"SUPABASE_SERVICE_ROLE_KEY": "service-key",
		"SUPABASE_JWT_SECRET":       "jwt-secret",
		"CORS_ORIGINS":              "https://aquachile.vercel.app",
		"USUARIOS_DEMO":             "11111111-1111-4111-8111-111111111111|ana@demo.cl|Ana|analista",
	}))
	if err == nil {
		t.Fatal("load() debía rechazar USUARIOS_DEMO en producción")
	}
}

func TestLoadAceptaNombresCanonicosDelProyecto(t *testing.T) {
	cfg, err := load(lookupFrom(map[string]string{
		"BACKEND_PORT":             "9091",
		"SUPABASE_PUBLISHABLE_KEY": "publishable-key",
		"SUPABASE_SECRET_KEY":      "secret-key",
		"SUPABASE_JWKS_URL":        "https://example.supabase.co/auth/v1/.well-known/jwks.json",
	}))
	if err != nil {
		t.Fatalf("load() devolvió error inesperado: %v", err)
	}
	if cfg.Port != 9091 {
		t.Errorf("Port = %d, se esperaba 9091 (BACKEND_PORT)", cfg.Port)
	}
	if cfg.SupabaseAnonKey != "publishable-key" {
		t.Errorf("SupabaseAnonKey = %q, se esperaba publishable-key", cfg.SupabaseAnonKey)
	}
	if cfg.SupabaseServiceRoleKey != "secret-key" {
		t.Errorf("SupabaseServiceRoleKey = %q, se esperaba secret-key", cfg.SupabaseServiceRoleKey)
	}
	if cfg.SupabaseJWKSURL == "" {
		t.Error("SupabaseJWKSURL quedó vacío con SUPABASE_JWKS_URL configurado")
	}
}

func TestLoadPrefiereAliasCanónicosSobreLosHistóricos(t *testing.T) {
	cfg, err := load(lookupFrom(map[string]string{
		"BACKEND_PORT":              "9091",
		"PORT":                      "7070",
		"SUPABASE_PUBLISHABLE_KEY":  "publishable-key",
		"SUPABASE_ANON_KEY":         "legacy-anon",
		"SUPABASE_SECRET_KEY":       "secret-key",
		"SUPABASE_SERVICE_ROLE_KEY": "legacy-service",
	}))
	if err != nil {
		t.Fatalf("load() devolvió error inesperado: %v", err)
	}
	if cfg.Port != 9091 {
		t.Errorf("Port = %d, se esperaba 9091", cfg.Port)
	}
	if cfg.SupabaseAnonKey != "publishable-key" {
		t.Errorf("SupabaseAnonKey = %q, se esperaba publishable-key", cfg.SupabaseAnonKey)
	}
	if cfg.SupabaseServiceRoleKey != "secret-key" {
		t.Errorf("SupabaseServiceRoleKey = %q, se esperaba secret-key", cfg.SupabaseServiceRoleKey)
	}
}

func TestLoadProductionExigeJWKSOSecreto(t *testing.T) {
	base := map[string]string{
		"APP_ENV":                   "production",
		"DATABASE_URL":              "postgres://user:pass@localhost:5432/db",
		"SUPABASE_URL":              "https://example.supabase.co",
		"SUPABASE_SERVICE_ROLE_KEY": "service-key",
		"PII_HASH_SECRET":           "pepper-propio",
		"CORS_ORIGINS":              "https://aquachile.vercel.app",
	}

	_, err := load(lookupFrom(base))
	if err == nil {
		t.Fatal("load() debía fallar en producción sin JWKS ni secreto JWT")
	}
	if !strings.Contains(err.Error(), "SUPABASE_JWKS_URL") {
		t.Errorf("error = %q, se esperaba mención a SUPABASE_JWKS_URL", err)
	}

	conJWKS := map[string]string{}
	for k, v := range base {
		conJWKS[k] = v
	}
	conJWKS["SUPABASE_JWKS_URL"] = "https://example.supabase.co/auth/v1/.well-known/jwks.json"
	if _, err := load(lookupFrom(conJWKS)); err != nil {
		t.Errorf("load() falló con SUPABASE_JWKS_URL configurado: %v", err)
	}
}

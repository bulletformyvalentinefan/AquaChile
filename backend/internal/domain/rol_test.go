package domain

import "testing"

func TestParseRolValidos(t *testing.T) {
	casos := []struct {
		entrada string
		espera  Rol
	}{
		{"analista", RolAnalista},
		{"EVALUADOR", RolEvaluador},
		{"  jefatura  ", RolJefatura},
		{"Admin", RolAdmin},
	}
	for _, caso := range casos {
		obtenido, err := ParseRol(caso.entrada)
		if err != nil {
			t.Fatalf("ParseRol(%q) error inesperado: %v", caso.entrada, err)
		}
		if obtenido != caso.espera {
			t.Errorf("ParseRol(%q) = %q, se esperaba %q", caso.entrada, obtenido, caso.espera)
		}
	}
}

func TestParseRolInvalido(t *testing.T) {
	for _, entrada := range []string{"", "superuser", "123", "analista!"} {
		if _, err := ParseRol(entrada); err == nil {
			t.Errorf("ParseRol(%q) no devolvió error", entrada)
		}
	}
}

func TestRolEsValido(t *testing.T) {
	if !RolAdmin.EsValido() {
		t.Error("admin debería ser válido")
	}
	if Rol("x").EsValido() {
		t.Error("x no debería ser válido")
	}
	if RolAnalista.String() != "analista" {
		t.Errorf("String() = %q, se esperaba analista", RolAnalista.String())
	}
}

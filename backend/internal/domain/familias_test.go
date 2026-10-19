package domain

import "testing"

func TestFamiliaCanonica(t *testing.T) {
	casos := []struct {
		entrada string
		espera  string
		ok      bool
	}{
		{"OPERATIVO", "OPERATIVO", true},
		{"  operativo   calificado  ", "OPERATIVO CALIFICADO", true},
		{"técnico a", "TÉCNICO A", true},
		{"Gerente de Unidad", "GERENTE DE UNIDAD", true},
		{"FAMILIA INVENTADA", "", false},
		{"", "", false},
	}
	for _, caso := range casos {
		obtenido, ok := FamiliaCanonica(caso.entrada)
		if ok != caso.ok || obtenido != caso.espera {
			t.Errorf("FamiliaCanonica(%q) = (%q, %v), se esperaba (%q, %v)", caso.entrada, obtenido, ok, caso.espera, caso.ok)
		}
	}
}

func TestEsFamiliaValida(t *testing.T) {
	if !EsFamiliaValida("jefatura") {
		t.Error("jefatura debería ser válida")
	}
	if EsFamiliaValida("CEO") {
		t.Error("CEO no debería ser válida")
	}
}

func TestFamiliasCanonicasSonCatorce(t *testing.T) {
	if len(FamiliasCanonicas) != 14 {
		t.Fatalf("hay %d familias, se esperaban 14", len(FamiliasCanonicas))
	}
}

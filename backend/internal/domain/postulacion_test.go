package domain

import "testing"

func entradaValida() EntradaPostulacion {
	return EntradaPostulacion{
		NombreCompleto: "Ana Pérez",
		Correo:         "ana@demo.cl",
		CargoInteres:   "Operario de planta",
		FamiliaCargo:   "OPERATIVO",
		Consentimiento: true,
	}
}

func TestEntradaPostulacionValida(t *testing.T) {
	if errores := entradaValida().Validar(); errores != nil {
		t.Fatalf("Validar() devolvió errores inesperados: %v", errores)
	}
}

func TestEntradaPostulacionRechazaCampos(t *testing.T) {
	casos := map[string]func(e *EntradaPostulacion){
		"nombre_completo": func(e *EntradaPostulacion) { e.NombreCompleto = "ab" },
		"correo":          func(e *EntradaPostulacion) { e.Correo = "sin-arroba" },
		"cargo_interes":   func(e *EntradaPostulacion) { e.CargoInteres = "" },
		"familia_cargo":   func(e *EntradaPostulacion) { e.FamiliaCargo = "INVENTADA" },
		"consentimiento":  func(e *EntradaPostulacion) { e.Consentimiento = false },
	}
	for campo, mutar := range casos {
		t.Run(campo, func(t *testing.T) {
			entrada := entradaValida()
			mutar(&entrada)
			errores := entrada.Validar()
			if errores == nil {
				t.Fatalf("Validar() no reportó %q", campo)
			}
			if _, ok := errores[campo]; !ok {
				t.Errorf("errores = %v, faltaba %q", errores, campo)
			}
		})
	}
}

func TestEntradaPostulacionAceptaFamiliaNormalizada(t *testing.T) {
	entrada := entradaValida()
	entrada.FamiliaCargo = "  operativo   calificado "
	if errores := entrada.Validar(); errores != nil {
		t.Fatalf("familia normalizada rechazada: %v", errores)
	}
}

func TestErroresDeValidacionError(t *testing.T) {
	errores := ErroresDeValidacion{"b": "x", "a": "y"}
	if got := errores.Error(); got != "campos inválidos: a, b" {
		t.Errorf("Error() = %q", got)
	}
}

func TestPostulacionStringNoExponePII(t *testing.T) {
	postulacion := PostulacionPublica{ID: NewID(), Estado: PostulacionPendiente, CorreoHash: "hash"}
	texto := postulacion.String()
	if texto == "" || texto == postulacion.CorreoHash {
		t.Fatalf("String() inesperado: %q", texto)
	}
}

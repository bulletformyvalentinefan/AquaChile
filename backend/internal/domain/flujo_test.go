package domain

import (
	"errors"
	"testing"
)

func TestValidarTransicionMatrizCompleta(t *testing.T) {
	estados := []EstadoFlujo{FlujoEvaluacionRecibida, FlujoEntrevistaAgendada, FlujoEntrevistaRealizada, FlujoInformeEnviado}
	permitidas := map[[2]EstadoFlujo][]Rol{
		{FlujoEvaluacionRecibida, FlujoEntrevistaAgendada}:  {RolAnalista, RolEvaluador, RolAdmin},
		{FlujoEntrevistaAgendada, FlujoEntrevistaRealizada}: {RolEvaluador, RolAdmin},
	}
	for _, rol := range RolesValidos {
		for _, desde := range estados {
			for _, hacia := range estados {
				err := ValidarTransicion(rol, desde, hacia)
				roles, existe := permitidas[[2]EstadoFlujo{desde, hacia}]
				switch {
				case !existe && !errors.Is(err, ErrTransicionInvalida):
					t.Errorf("%s %s→%s: se esperaba ErrTransicionInvalida, vino %v", rol, desde, hacia, err)
				case existe && contieneRol(roles, rol) && err != nil:
					t.Errorf("%s %s→%s: debía permitirse, vino %v", rol, desde, hacia, err)
				case existe && !contieneRol(roles, rol) && !errors.Is(err, ErrNoAutorizado):
					t.Errorf("%s %s→%s: se esperaba ErrNoAutorizado, vino %v", rol, desde, hacia, err)
				}
			}
		}
	}
}

func contieneRol(roles []Rol, rol Rol) bool {
	for _, r := range roles {
		if r == rol {
			return true
		}
	}
	return false
}

func TestAlcancePorRol(t *testing.T) {
	analista := Usuario{ID: NewID(), Rol: RolAnalista}
	otroAnalista := Usuario{ID: NewID(), Rol: RolAnalista}
	evaluador := Usuario{ID: NewID(), Rol: RolEvaluador}
	asignado := Usuario{ID: NewID(), Rol: RolEvaluador}
	jefatura := Usuario{ID: NewID(), Rol: RolJefatura}
	s := Solicitud{AnalistaID: &analista.ID, Asignados: []ID{asignado.ID}}

	casos := []struct {
		usuario              Usuario
		ver, editar, evaluar bool
	}{
		{analista, true, true, false},
		{otroAnalista, false, false, false},
		{evaluador, false, false, false},
		{asignado, true, true, true},
		{jefatura, true, false, false},
		{Usuario{Rol: RolAdmin}, true, true, true},
	}
	for _, caso := range casos {
		if got := PuedeVerSolicitud(caso.usuario, s); got != caso.ver {
			t.Errorf("%s ver = %v", caso.usuario.Rol, got)
		}
		if got := PuedeEditarSolicitud(caso.usuario, s); got != caso.editar {
			t.Errorf("%s editar = %v", caso.usuario.Rol, got)
		}
		if got := PuedeEvaluar(caso.usuario, s); got != caso.evaluar {
			t.Errorf("%s evaluar = %v", caso.usuario.Rol, got)
		}
	}
}

func TestParseEstadoFlujo(t *testing.T) {
	if _, err := ParseEstadoFlujo("Entrevista_Agendada"); err != nil {
		t.Fatal(err)
	}
	if _, err := ParseEstadoFlujo("Entrevista Agendada"); err == nil {
		t.Fatal("la etiqueta de UI no es un estado de la base")
	}
}

func TestNuevaSolicitudValidaYNormaliza(t *testing.T) {
	no := false
	n := NuevaSolicitud{
		Reclutador: "Camila Muñoz", NombreCandidato: "  ana   pérez ", Origen: "externo", Familia: "operativo",
		Cargo: "operario", Ubicacion: "PLANTA CALBUCO", RequiereReferencias: &no, CECO: "40210",
	}.Normalizar()
	if errores := n.Validar(); errores != nil {
		t.Fatalf("válida, vino %v", errores)
	}
	if n.NombreCandidato != "ANA PÉREZ" || n.Familia != "OPERATIVO" || n.Origen != "EXTERNO" {
		t.Fatalf("normalización inesperada: %+v", n)
	}

	n.Origen, n.Referido, n.RequiereReferencias = "INTERNO", true, nil
	errores := n.Validar()
	if errores["referido"] == "" || errores["requiere_referencias"] == "" {
		t.Fatalf("faltan errores cruzados: %v", errores)
	}
}

func TestEvaluacionCompletaParaAprobar(t *testing.T) {
	e := Evaluacion{Sintesis: "s", Fortalezas: "f", Brechas: "b", Ajuste: "ALTO"}
	for _, c := range CompetenciasCanonicas {
		e.Competencias = append(e.Competencias, PuntajeCompetencia{Competencia: c, Puntaje: 3})
	}
	if errores := e.ValidarParaAprobar("Recomendado"); errores != nil {
		t.Fatalf("completa, vino %v", errores)
	}
	if errores := e.ValidarParaAprobar("Excelente"); errores["categoria"] == "" {
		t.Fatal("categoría fuera del catálogo debía fallar")
	}
	e.Competencias = append(e.Competencias[:4], PuntajeCompetencia{Competencia: CompetenciasCanonicas[0], Puntaje: 3})
	if errores := e.ValidarBorrador(); errores["competencias"] == "" {
		t.Fatal("competencia repetida debía fallar")
	}
}

func TestCambiosSolicitudValidaFechaYReferido(t *testing.T) {
	fecha, si := "10/09 12:30", true
	errores := CambiosSolicitud{FechaEntrevista: &fecha, Referido: &si}.Validar(Solicitud{Origen: "INTERNO"})
	if errores["fecha_entrevista"] == "" || errores["referido"] == "" {
		t.Fatalf("se esperaban errores de fecha y referido: %v", errores)
	}
	if !(CambiosSolicitud{}).Vacio() {
		t.Fatal("sin campos debe estar vacío")
	}
}

func TestCatalogosCanonicos(t *testing.T) {
	if !EsMotivoRechazoValido(" Duplicada ") || EsMotivoRechazoValido("otro") {
		t.Fatal("lista cerrada de motivos mal aplicada")
	}
	unido := UnirCatalogo([]string{"A", "B"}, []string{"b", "C", " "})
	if len(unido) != 3 || unido[2] != "C" {
		t.Fatalf("UnirCatalogo = %v", unido)
	}
}

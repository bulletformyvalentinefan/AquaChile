package domain

import "strings"

// Catálogos canónicos del MVP (ERS §4.3 y CONTEXTO §1). Son la base de los
// catálogos que expone la API: con una base recién migrada, sin solicitudes ni
// rechazos, el formulario y el triaje siguen teniendo opciones válidas.
var (
	ReclutadoresCanonicos = []string{
		"Belén del Río",
		"Camila Muñoz",
		"Carolina Hott",
		"Cristóbal Bunster",
		"Daniela Machuca",
	}

	UbicacionesCanonicas = []string{
		"OFICINA CENTRAL",
		"PLANTA MAGALLANES",
		"PLANTA CALBUCO",
		"PLANTA PUERTO NATALES",
	}

	// CompetenciasCanonicas son las 5 competencias de la plantilla genérica
	// del informe, evaluadas en escala 1 a 5.
	CompetenciasCanonicas = []string{
		"Adaptación",
		"Comunicación",
		"Trabajo en equipo",
		"Responsabilidad",
		"Ajuste técnico",
	}

	// MotivosRechazo es la lista cerrada de motivos del triaje (RF-TRI-03).
	MotivosRechazo = []string{
		"Perfil no calza con cargo",
		"CV ilegible o incompleto",
		"Duplicada",
		"Fuera de plazo",
	}
)

// EsMotivoRechazoValido indica si el motivo pertenece a la lista cerrada.
func EsMotivoRechazoValido(motivo string) bool {
	return contiene(MotivosRechazo, strings.TrimSpace(motivo))
}

// EsCompetenciaValida indica si la competencia pertenece a la plantilla.
func EsCompetenciaValida(nombre string) bool {
	return contiene(CompetenciasCanonicas, strings.TrimSpace(nombre))
}

// UnirCatalogo combina la base canónica con los valores registrados, sin
// duplicados y conservando primero el orden canónico.
func UnirCatalogo(base, registrados []string) []string {
	resultado := make([]string, 0, len(base)+len(registrados))
	vistos := make(map[string]bool, len(base)+len(registrados))
	for _, lista := range [][]string{base, registrados} {
		for _, valor := range lista {
			limpio := strings.TrimSpace(valor)
			clave := strings.ToLower(limpio)
			if limpio == "" || vistos[clave] {
				continue
			}
			vistos[clave] = true
			resultado = append(resultado, limpio)
		}
	}
	return resultado
}

func contiene(lista []string, valor string) bool {
	for _, item := range lista {
		if item == valor {
			return true
		}
	}
	return false
}

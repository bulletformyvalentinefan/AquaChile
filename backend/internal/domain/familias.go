package domain

import "strings"

// FamiliasCanonicas son las 14 familias de cargo del catálogo (ERS §4.3).
var FamiliasCanonicas = []string{
	"OPERATIVO",
	"OPERATIVO CALIFICADO",
	"OPERATIVO CALIFICADO AM",
	"ADMINISTRATIVO",
	"TÉCNICO B C",
	"TÉCNICO A",
	"PROFESIONAL B C",
	"PROFESIONAL A",
	"PROFESIONAL B",
	"SUPERVISOR A",
	"JEFATURA",
	"SUBGERENTE",
	"GERENTE",
	"GERENTE DE UNIDAD",
}

// FamiliaCanonica devuelve la forma canónica de la familia si es válida.
func FamiliaCanonica(nombre string) (string, bool) {
	objetivo := normalizarFamilia(nombre)
	for _, familia := range FamiliasCanonicas {
		if normalizarFamilia(familia) == objetivo {
			return familia, true
		}
	}
	return "", false
}

// EsFamiliaValida indica si el texto corresponde a una familia del catálogo,
// comparando sin distinguir mayúsculas ni espacios redundantes.
func EsFamiliaValida(nombre string) bool {
	_, ok := FamiliaCanonica(nombre)
	return ok
}

func normalizarFamilia(nombre string) string {
	return strings.ToUpper(strings.Join(strings.Fields(nombre), " "))
}

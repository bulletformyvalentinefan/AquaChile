package domain

import (
	"fmt"
	"strings"
)

// Rol es el rol interno de un usuario. Se resuelve siempre desde la tabla
// usuarios, nunca desde el JWT ni desde user_metadata (REQ-SEC-02).
type Rol string

const (
	RolAnalista  Rol = "analista"
	RolEvaluador Rol = "evaluador"
	RolJefatura  Rol = "jefatura"
	RolAdmin     Rol = "admin"
)

// RolesValidos lista los roles soportados por el MVP.
var RolesValidos = []Rol{RolAnalista, RolEvaluador, RolJefatura, RolAdmin}

// ParseRol valida y normaliza un rol recibido como texto.
func ParseRol(raw string) (Rol, error) {
	normalizado := Rol(strings.ToLower(strings.TrimSpace(raw)))
	if normalizado.EsValido() {
		return normalizado, nil
	}
	return "", fmt.Errorf("rol inválido: %q", raw)
}

// EsValido indica si el rol está soportado.
func (r Rol) EsValido() bool {
	for _, rol := range RolesValidos {
		if r == rol {
			return true
		}
	}
	return false
}

// String devuelve el nombre canónico del rol.
func (r Rol) String() string {
	return string(r)
}

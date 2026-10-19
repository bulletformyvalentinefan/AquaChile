package domain

import "fmt"

// ParseEstadoFlujo valida un estado del Planner recibido como texto.
func ParseEstadoFlujo(raw string) (EstadoFlujo, error) {
	switch estado := EstadoFlujo(raw); estado {
	case FlujoEvaluacionRecibida, FlujoEntrevistaAgendada, FlujoEntrevistaRealizada, FlujoInformeEnviado:
		return estado, nil
	}
	return "", fmt.Errorf("estado inválido: %q", raw)
}

// transiciones es la matriz de ERS §4.4: solo se avanza un paso y cada paso
// tiene sus roles. Es espejo de public.transicionar_solicitud; la API Go entra
// con rol privilegiado, por eso valida la matriz antes de llamar a la función.
// Informe_Enviado no se alcanza moviendo la tarjeta: lo fija la aprobación de
// la evaluación (AprobarEvaluacion), que exige el informe completo.
var transiciones = map[EstadoFlujo]map[EstadoFlujo][]Rol{
	FlujoEvaluacionRecibida: {
		FlujoEntrevistaAgendada: {RolAnalista, RolEvaluador, RolAdmin},
	},
	FlujoEntrevistaAgendada: {
		FlujoEntrevistaRealizada: {RolEvaluador, RolAdmin},
	},
}

// ValidarTransicion devuelve ErrTransicionInvalida si el paso no existe y
// ErrNoAutorizado si el rol no puede darlo. Jefatura nunca mueve tarjetas.
func ValidarTransicion(rol Rol, actual, destino EstadoFlujo) error {
	destinos, ok := transiciones[actual]
	if !ok {
		return ErrTransicionInvalida
	}
	roles, ok := destinos[destino]
	if !ok {
		return ErrTransicionInvalida
	}
	for _, permitido := range roles {
		if permitido == rol {
			return nil
		}
	}
	return ErrNoAutorizado
}

// PuedeVerSolicitud aplica el alcance por rol de ERS §4.3 a una solicitud.
func PuedeVerSolicitud(usuario Usuario, solicitud Solicitud) bool {
	switch usuario.Rol {
	case RolAdmin, RolJefatura:
		return true
	case RolAnalista:
		return solicitud.AnalistaID != nil && *solicitud.AnalistaID == usuario.ID
	case RolEvaluador:
		return solicitud.EstaAsignadaA(usuario.ID)
	}
	return false
}

// PuedeEditarSolicitud indica si el usuario puede modificar la solicitud:
// admin siempre, el analista dueño y el evaluador asignado. Jefatura solo lee.
func PuedeEditarSolicitud(usuario Usuario, solicitud Solicitud) bool {
	switch usuario.Rol {
	case RolAdmin:
		return true
	case RolAnalista:
		return solicitud.AnalistaID != nil && *solicitud.AnalistaID == usuario.ID
	case RolEvaluador:
		return solicitud.EstaAsignadaA(usuario.ID)
	}
	return false
}

// PuedeEvaluar indica si el usuario puede guardar o aprobar la evaluación:
// el evaluador asignado o admin.
func PuedeEvaluar(usuario Usuario, solicitud Solicitud) bool {
	switch usuario.Rol {
	case RolAdmin:
		return true
	case RolEvaluador:
		return solicitud.EstaAsignadaA(usuario.ID)
	}
	return false
}

// EstaAsignadaA indica si el evaluador está asignado a la solicitud.
func (s Solicitud) EstaAsignadaA(id ID) bool {
	if s.EvaluadorID != nil && *s.EvaluadorID == id {
		return true
	}
	for _, asignado := range s.Asignados {
		if asignado == id {
			return true
		}
	}
	return false
}

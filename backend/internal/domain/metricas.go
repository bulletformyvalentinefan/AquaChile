package domain

// ConteoCategoria es el número de solicitudes por categoría de evaluación.
type ConteoCategoria struct {
	Categoria string `json:"categoria"`
	Cantidad  int    `json:"cantidad"`
}

// ConteoFamiliaOrigen es el número de solicitudes por familia y origen.
type ConteoFamiliaOrigen struct {
	Familia  string `json:"familia"`
	Origen   string `json:"origen"`
	Cantidad int    `json:"cantidad"`
}

// ConteoReclutador es el número de solicitudes por reclutador.
type ConteoReclutador struct {
	Reclutador string `json:"reclutador"`
	Cantidad   int    `json:"cantidad"`
}

// PuntoMensual es la tendencia mensual de solicitudes.
type PuntoMensual struct {
	Mes      string `json:"mes"`
	Cantidad int    `json:"cantidad"`
}

// ResumenMetricas es el agregado que consume el dashboard. Las cifras salen
// siempre de la base: no hay valores fijos (REQ-MET-01).
type ResumenMetricas struct {
	Total            int                   `json:"total"`
	PorCategoria     []ConteoCategoria     `json:"por_categoria"`
	PorFamiliaOrigen []ConteoFamiliaOrigen `json:"por_familia_origen"`
	PorReclutador    []ConteoReclutador    `json:"por_reclutador"`
	PorMes           []PuntoMensual        `json:"por_mes"`
	TimingPromedio   *float64              `json:"timing_promedio_dias"`
}

// EstadoCatalogo es un estado del Planner con su orden.
type EstadoCatalogo struct {
	Nombre string `json:"nombre"`
	Orden  int    `json:"orden"`
}

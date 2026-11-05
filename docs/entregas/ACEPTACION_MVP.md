# Aceptacion del MVP academico

Usar solo datos ficticios en una base de demostracion, nunca una base productiva.
No ingresar CV, informes ni antecedentes reales. Los avisos y filtros no pueden
certificar automaticamente que el contenido introducido sea ficticio.

## Antes de publicar

1. Revisar y versionar los cambios de `mvp-fullstack`, sin secretos. Publicar la rama y comprobar que CI y los tres builds de imagen terminen correctamente.
2. En el servidor, comprobar migraciones existentes, variables y Secrets. No ejecutar seed ni reset sobre una base con datos que deban conservarse.
3. Configurar las IP de proxies confiables y verificar las etiquetas de Traefik antes de aplicar la politica de red. Seguir `docs/despliegue/K3S.md`; no inventar subredes ni confiar en todos los pods.
4. Comprobar si Flux ya selecciono las nuevas imagenes. Con Flux activo, mantener cambios de tags y configuracion en la rama reconciliada (`main`); un `set image` manual puede ser revertido. Si no se usa Flux, desplegar las imagenes de la version verificada para frontend, backend y asistente. Registrar el SHA/tag y esperar los tres rollouts.
5. Comprobar `/api/salud` y `/api/salud/ready`. Un readiness correcto no reemplaza la prueba de escritura y lectura siguiente.

## Prueba manual minima

- [ ] Abrir inicio, formulario publico y login. Debe verse que es una demo academica no oficial y que solo admite datos ficticios.
- [ ] Como analista, registrar un candidato ficticio con correo unico terminado en `.test`, cargo, familia y telefono de prueba; editar un dato y recargar para comprobar que permanece.
- [ ] Crear una solicitud para ese candidato y asignar a Elena Evaluadora. Guardar y recargar el detalle: debe seguir Pendiente con su responsable.
- [ ] Como evaluador, buscar la solicitud por candidato/responsable y marcar En proceso. No debe existir un boton para finalizarla manualmente.
- [ ] Registrar una evaluacion Borrador con fecha, resultado y observaciones ficticias. Recargar: la evaluacion debe persistir y la solicitud seguir En proceso.
- [ ] Editar la evaluacion a Completada. Recargar: deben persistir la evaluacion Completada y la solicitud Finalizada.
- [ ] En `/planner`, mover una solicitud a `Entrevista Agendada`, registrar la fecha y recargar: la etapa y la fecha deben persistir.
- [ ] En `/archivos`, subir un PDF, un Word y un Excel ficticios dentro de una solicitud, recargar y descargar: deben persistir y descargarse con sesion.
- [ ] Verificar que Evaluaciones completadas aumenta en uno respecto del valor anterior y que el estado se refleja en los listados.
- [ ] Como jefatura, comprobar consulta sin acciones de escritura. Sin sesion, abrir `/panel` y comprobar redireccion al login.
- [ ] A 375 px de ancho y en escritorio, revisar avisos, navegacion, formularios, tablas y chat sin contenido inaccesible ni botones tapados.

Para esta prueba crear una solicitud nueva. Los casos antiguos cerrados sin
evaluacion no se reparan ni se eliminan automaticamente; no se cuentan como
evaluaciones completadas.

## Evidencia

Registrar fecha, URL, version desplegada, persona que verifica y resultado.
Adjuntar solo capturas de datos ficticios, sin variables de entorno, Secrets
ni informacion interna. No marcar pasos sin haberlos ejecutado en esa version.

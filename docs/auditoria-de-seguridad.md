# Auditoría de seguridad

> 22 de diciembre de 2026, antes de abrir la app. La hizo Claude, que también escribió el código: no es una revisión independiente. Módulo: [SPEC-launch](../SPEC-launch.md)

## Resultado

No se encontró ninguna forma de que alguien lea o cambie las cuentas de un Plan que no es suyo, ni las de otra persona dentro del suyo.

Se encontraron cuatro abusos de baja gravedad y una defensa pendiente. Todo está corregido y cada corrección tiene una prueba.

## Cómo se hizo

- Se leyó el código completo de lo que decide permisos o recibe datos de fuera: las migraciones de la base de datos, las rutas del Worker, el login, los tickets, los avisos, la tarea diaria, los archivos para descargar, el service worker y los flujos de GitHub.
- Cada sospecha se reprodujo en la base de datos o el navegador locales, con personas ficticias. **No se atacó el sitio publicado.**
- Se buscaron llaves y correos personales en todo el historial de git, con expresiones regulares: no hay.
- `npm audit`: cero vulnerabilidades conocidas en las dependencias.

## Lo que se corrigió

| # | Quién podía | Qué podía hacer | Corrección | Prueba |
|---|---|---|---|---|
| 1 | Quien tuviera un link de invitación | Pedir entrar, cancelar y repetir: un aviso a cada admin del Plan, cada vez y sin límite | Quien cancela tres solicitudes a un Plan en un día espera al siguiente | `abuse_limits.test.sql` |
| 2 | Un miembro de un Plan | Cambiar gastos sin parar y llenar el historial, que nunca se borra y comparte los 500 MB de la base | 500 cambios por persona al día en cada Plan. Salir y borrar la cuenta siempre se puede | `abuse_limits.test.sql` |
| 3 | Un miembro de un Plan | Guardar cualquier texto, de cualquier tamaño, dentro de un gasto recurrente | Solo se guardan los campos conocidos | `abuse_limits.test.sql` |
| 4 | Una persona con cuenta | Empezar las 100 lecturas de tickets del día de todos, y saltarse su límite mensual con lecturas que nunca terminan | 20 al día por persona, terminen como terminen | `abuse_limits.test.sql` |
| 5 | Quien encontrara cómo meter un script en una página (no se encontró cómo) | Leer la sesión de quien la abre | Cada página lleva la lista de sus scripts y el navegador rechaza los demás ([ADR-0004](adr/0004-strict-scripts-in-static-pages.md)) | `e2e/security.spec.ts` |

## Lo que se revisó y está bien

- **Permisos.** RLS en todas las tablas; sin sesión no se lee nada; el esquema `private` está cerrado; todas las funciones con permisos elevados fijan su `search_path` y comprueban quién llama.
- **Invitaciones.** El link lleva 32 bytes al azar y la base solo guarda su huella. Entrar siempre necesita la aprobación de un admin.
- **Fotos de tickets.** Bucket privado, links firmados que vencen, tipo y tamaño comprobados, sin ubicación.
- **IA.** La respuesta se valida con un esquema y se revisa antes de guardar: lo que diga un ticket no puede ejecutar nada ni registrar un gasto.
- **Avisos push.** Solo salen hacia los servicios de los navegadores y van cifrados.
- **Regresar después de entrar.** Solo lleva a pantallas de la app, nunca a otro sitio.
- **Archivos.** El Excel nunca escribe fórmulas, así que un concepto como `=HYPERLINK(…)` es solo texto.
- **Publicación.** Un pull request no puede publicar ni leer secretos.

## Lo que se acepta por ahora

| Qué | Por qué se acepta | Cuándo cambiarlo |
|---|---|---|
| Los topes de fotos (10 de perfil, 60 de tickets al día) se pueden pasar un poco subiendo varias al mismo tiempo | Supabase revisa y guarda en dos pasos; el exceso son unas cuantas fotos | Si el espacio se acerca al 80 % |
| Cinco cuentas de acuerdo pueden acabarse las 100 lecturas del día | El tope protege el dinero; registrar a mano sigue funcionando | Al abrir el registro: subir el tope con el presupuesto |
| La invitación de alguien que ya no es admin sigue viva hasta que vence | No deja entrar: otro admin tiene que aprobar, y también la puede cancelar | — |
| El plan gratis de Cloudflare tiene 100,000 peticiones al día y alguien podría gastarlas | Limitar por visitante necesita un dominio propio | Con el dominio: una regla de límite en Cloudflare (guía, sección 17) |
| Las sesiones viven en cookies que JavaScript puede leer | Las pantallas consultan Supabase desde el navegador (ADR-0001) | La corrección 5 lo compensa |

## Lo que esta auditoría no cubre

- Una revisión hecha por alguien que no escribió el código.
- La configuración del proyecto de producción, que todavía no existe: la guía trae la lista para revisarla.
- La parte legal del aviso de privacidad y los términos.

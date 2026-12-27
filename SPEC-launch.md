# SPEC-launch: seguridad, rendimiento, respaldos y publicación

> **Estado:** construida el 22 de diciembre de 2026; falta que el autor la pruebe con la sección 17 de la [guía](docs/guia-de-pruebas.md). Las decisiones marcadas con ◆ las tomó Claude y se pueden cambiar · **Plan:** [tasks/plan.md](tasks/plan.md) · **Módulo:** 14 de 14 (`launch`) · **Depende de:** todos
> Especificación general: [SPEC.md](SPEC.md) §5, §7, §8 y §20 · Decisiones que aplica: [ADR-0001](docs/adr/0001-hosting-cloudflare-supabase.md), [ADR-0003](docs/adr/0003-rls-as-security-boundary.md) y [ADR-0004](docs/adr/0004-strict-scripts-in-static-pages.md)

## 1. Objetivo

Que la app se pueda abrir a otras personas con tranquilidad: revisada por dentro, medida con las pantallas reales, con respaldos que sí se pueden recuperar y con una forma de publicarla que se niega a hacerlo si falta algo.

## 2. Alcance

**Incluye:**
- Una auditoría de seguridad de todo el código, con sus correcciones y una prueba para cada una.
- La regla estricta de scripts en el navegador (`script-src`), pendiente desde `identity`.
- Medir otra vez la CPU del Worker, como pide SPEC §7.
- El respaldo semanal cifrado y la prueba de recuperarlo.
- La publicación en producción: las migraciones se aplican solas y nada sale con ajustes de prueba.
- El README final y la lista de lo que hace el autor.

**No incluye, porque solo lo puede hacer el autor:**
- Comprar el dominio y crear el segundo proyecto de Supabase.
- Poner llaves, contraseñas y secretos.
- La revisión legal del aviso y los términos.
- Abrir el registro a otras personas (SPEC §19).

## 3. Decisiones del módulo

| Tema | Decisión |
|---|---|
| Cómo se audita | Leyendo el código y probando en la base de datos y el navegador locales. Nunca se ataca el sitio publicado. El resultado queda en [docs/auditoria-de-seguridad.md](docs/auditoria-de-seguridad.md) ◆ |
| Scripts | Cada página lleva la lista de sus propios scripts por su huella (SHA-256), que se calcula al construir ([ADR-0004](docs/adr/0004-strict-scripts-in-static-pages.md)). No gasta CPU del Worker |
| Desarrollo y producción | El Worker `ya-quedamos-dev` se publica solo con cada cambio en `main`. `ya-quedamos` (producción) se publica a mano, desde GitHub, con el botón "Run workflow" ◆: así una versión se prueba antes en desarrollo |
| Qué frena a producción | Falta un ajuste o un dato de contacto del aviso, la base de datos es la misma de desarrollo, o el CI de ese commit no pasó |
| Migraciones | Se aplican antes de publicar, en el mismo flujo. En desarrollo, mientras no esté la llave, se aplican con `npm run db:push:dev`, y nada se publica si la base va atrás de la app; en producción son obligatorias |
| Respaldo | Cada domingo, en un repositorio **privado** aparte ◆: ahí viven sus llaves y sus registros, y GitHub no apaga las tareas programadas por falta de actividad, como sí hace en los públicos |
| Qué se respalda | Las cuentas y todos los datos de la app, sin las sesiones abiertas ni las direcciones IP. Las fotos no ◆: son hasta 1 GB, y sin ellas las cuentas de los Planes quedan completas |
| Cifrado | GPG con AES-256 y una frase que solo tiene el autor. Se cifra antes de guardarse |
| Cómo se sabe que sirve | Cada domingo, después de guardar la copia, el mismo flujo la recupera en una base vacía y cuenta las filas ◆. Si algo no llega, GitHub manda un correo |
| Cuánto dura | 90 días ◆. Quien borra su cuenta desaparece también de los respaldos en ese plazo, y el aviso de privacidad lo dice |
| `/diseno` | Se queda, sin links desde la app y sin que los buscadores la guarden ◆: es parte del portafolio |

## 4. Lo que encontró la auditoría

Nadie puede leer ni cambiar las cuentas de un Plan ajeno, ni las de otra persona dentro del suyo. Lo que faltaba eran topes para una cuenta que quisiera molestar o llenar lo que se comparte:

| Antes | Ahora |
|---|---|
| Pedir entrar, cancelar y volver a pedir mandaba un aviso a cada admin, sin fin | Quien cancela tres solicitudes en un día espera al siguiente (`asked_too_often`) |
| Cambiar un gasto sin parar llenaba el historial, que nunca se borra | 500 cambios al día por persona en cada Plan (`too_many_changes`). Salir del Plan y borrar la cuenta siempre se puede |
| Un gasto recurrente guardaba cualquier cosa que viniera junto a sus partes, de cualquier tamaño | Solo se guarda lo que un gasto necesita |
| Una persona podía acabarse sola las 100 lecturas de tickets del día de todos | 20 al día por persona, terminen como terminen (`too_many_scans_today`) |
| Un script ajeno que se colara en una página se habría ejecutado | El navegador solo ejecuta los de la app y el de Turnstile |

Medir y recorrer la app completa encontró otras seis cosas:

| Antes | Ahora |
|---|---|
| Las dos rutas con llaves secretas gastaban hasta 128 ms de CPU al despertar a Next.js | Las atiende el propio Worker: 2 ms como máximo (ADR-0001) |
| Nada avisaba que el espacio gratis de Supabase se acababa | La tarea diaria lo mide y al 80 % abre una alerta en el panel y manda un correo |
| Quien entraba a un Plan mientras otra persona ya tenía la app abierta quedaba fuera del siguiente gasto, sin aviso | Participa como todos, salvo que ya se haya elegido entre quiénes |
| Con la app abierta desde ayer, un gasto nuevo salía con la fecha de ayer | Si no habías escrito nada, sale con la de hoy |
| Al publicar una versión nueva, la app que alguien tenía abierta fallaba al cambiar de pantalla, con un mensaje de Next.js en inglés | Se recarga sola y sigue donde iba. Cualquier otro error tiene su pantalla en español |
| Si los estilos de una página se atoraban en el camino, el navegador la dejaba en blanco mientras los esperaba. Si faltaba su código, se quedaba en "Cargando…" | A los 2.5 segundos dice que está cargando y a los 8 que está tardando, con **Reintentar** ◆. Si el archivo ya no existe porque hay una versión nueva, se recarga sola una vez (`src/lib/errors/late-page.ts`) |
| Quien pedía unirse no se enteraba de que lo aceptaron | Le llega un aviso y su pantalla cambia sola |

## 5. Cómo se prueba

| Qué | Cómo |
|---|---|
| Los topes | pgTAP (`supabase/tests/abuse_limits.test.sql`) |
| La lista de scripts | Vitest para las huellas; Playwright abre todas las pantallas en los tres navegadores sin que se bloquee nada propio, y comprueba que uno ajeno no corre |
| El respaldo | Se hace uno de la base local, se cifra, se descifra y se recupera en una base vacía. Se compara tabla por tabla |
| La publicación | Un ensayo (`wrangler deploy --dry-run`) para cada entorno, y las comprobaciones previas con ajustes incompletos |
| CPU | `npm run cpu`: `wrangler tail` mientras se abren las pantallas publicadas, como en ADR-0001 |
| El Worker de verdad | `npm run test:worker`: tickets, avisos, encabezados y el recorrido completo contra lo que se publica, en workerd |
| Una pantalla que no se puede dibujar | `e2e/errors.spec.ts`: faltan los archivos de la versión anterior, los estilos o el código se atoran o ya no existen, falla el código de una pantalla y falla el marco de la app. En los tres navegadores y en workerd |
| El recorrido de SPEC §18 | `e2e/journey.spec.ts`: dos personas nuevas en dos dispositivos, sin recargar |

## 6. Criterios de aceptación

1. Cada problema confirmado de la auditoría tiene su corrección y una prueba que antes fallaba.
2. Ninguna página permite scripts que no son suyos, y todas las pantallas funcionan igual en Chrome, Android y iPhone.
3. Un respaldo cifrado se recupera completo en una base vacía.
4. El flujo de producción se niega a publicar sin ajustes, sin datos de contacto o con la base de datos de desarrollo.
5. La CPU de las pantallas prerenderizadas sigue dentro de los 10 ms. (Resultado: sí con el Worker en caliente; en frío llega a 20 ms de vez en cuando, sin un solo error. ADR-0001 explica por qué se acepta.)
6. El README explica el proyecto a quien llega por primera vez, con capturas y demo, en español y en inglés.
7. La guía de pruebas tiene, paso a paso, todo lo que le toca al autor.
8. CI en verde y el Worker dentro de `CONSTRAINTS.md`.

## 7. Fuentes

- Cómo se publica y cómo se abre producción: [docs/produccion.md](docs/produccion.md). Cómo se recupera un respaldo: [ops/backup](ops/backup/README.md)
- Política de seguridad de contenido: https://www.w3.org/TR/CSP3/ y `node_modules/next/dist/docs/app/guides/content-security-policy.md`
- Turnstile y CSP: https://developers.cloudflare.com/turnstile/reference/content-security-policy/
- Respaldar y recuperar con la CLI de Supabase: https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore
- Tareas programadas de GitHub Actions: https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule
- Entornos de Wrangler: https://developers.cloudflare.com/workers/wrangler/environments/

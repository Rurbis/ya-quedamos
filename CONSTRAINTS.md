# Restricciones de calidad

La barra mínima para que un cambio entre a `main`. Cada número dice por qué está ahí y qué comando lo revisa. Si una regla no tiene comando, todavía no es una restricción: está en "Planeado".

- **Última revisión:** 22 de diciembre de 2026.
- **De dónde salen los números:** SPEC.md §17 a §20, SPEC-foundation §5 y ADR-0001.
- **Regla de oro:** este archivo no se relaja para que pase un cambio. Subir la barra es libre; bajarla necesita su propio PR que explique por qué.

## Piso (siempre, sin excepción)

- Nada de `any`, `@ts-ignore` ni `@ts-expect-error` sin explicación. Lo revisa ESLint (`@typescript-eslint/no-explicit-any` y `@typescript-eslint/ban-ts-comment` están en error).
- Ningún `eslint-disable`, `istanbul ignore` ni `v8 ignore` nuevo sin una línea que diga por qué.
- Nada a medias: ni `throw new Error("Not implemented")` ni `catch {}` vacío.
- Ninguna prueba saltada (`.skip`, `.only`) ni borrada para que pase el CI.
- Ningún secreto en el código. La llave secreta de Supabase nunca llega al navegador.
- Cada tabla nueva tiene RLS activo (ADR-0003).
- El dinero se maneja en enteros de centavos (ADR-0002).

## Con números (bloquean el merge)

| Dimensión | Regla | Lo revisa | Cuándo |
| --- | --- | --- | --- |
| Tipos | 0 errores | `npm run typecheck` | CI |
| Lint | 0 errores | `npm run lint` | al commitear (lint-staged) y en CI |
| Formato | Todo con Prettier | `npm run format:check` | al commitear (lint-staged) y en CI |
| Commits | Conventional Commits | commitlint | al commitear (hook) y en CI |
| Lógica de dinero | Cobertura ≥ 95 % en sentencias, ramas, funciones y líneas de `src/lib/money` | `npm run test:coverage` (umbral en `vitest.config.mts`) | CI |
| Resto de `src/lib` | Cobertura ≥ 80 % en sentencias, ramas, funciones y líneas | `npm run test:coverage` (umbral en `vitest.config.mts`) | CI |
| Reglas del dinero | Las partes de una división siempre suman el total | pruebas de propiedades con fast-check en `npm test` | CI |
| Prueba de humo | La página principal carga en escritorio, en un Android y en un iPhone emulados | `npm run test:e2e` | CI |
| Entrar y cuenta | Cada recorrido de SPEC-identity §8 funciona contra un Supabase real: crear cuenta, código, contraseña, foto, tema, cerrar sesión y eliminar cuenta | `npm run test:e2e` (`e2e/identity.spec.ts`) | CI |
| Planes y miembros | Cada recorrido de SPEC-plans §7 funciona contra un Supabase real: crear, editar, agregar y sacar personas, archivar, eliminar, recuperar de la papelera y borrar para siempre; al saldarse pasa a "Ya quedaron" y con otro gasto regresa; un Plan ajeno no se distingue de uno que no existe; en el tarjetero cada tarjeta se alcanza con el dedo y con el teclado | `npm run test:e2e` (`e2e/plans.spec.ts`, `e2e/wallet.spec.ts`) | CI |
| Invitaciones | Cada recorrido de SPEC-invitations §7 funciona con dos personas a la vez: invitar, pedir unirse, aceptar como miembro sin cuenta, rechazar y cancelar; un link que no sirve dice lo mismo sea cual sea la razón | `npm run test:e2e` (`e2e/invitations.spec.ts`) | CI |
| Gastos | Cada recorrido de SPEC-ledger §7 funciona contra un Supabase real: las cuatro formas de dividir, varios pagadores, editar, eliminar y restaurar; lo que se ve antes de guardar es lo que se guarda | `npm run test:e2e` (`e2e/ledger.spec.ts`) | CI |
| Reparto igual en los dos lados | El navegador y la base de datos reparten los centavos igual, con los mismos casos | `npm test` (`src/lib/money/allocate.test.ts`) y `npx supabase test db` | CI |
| Pagos | Un pago cuenta solo cuando lo confirma quien lo recibió; el detalle de cada persona suma su saldo y los saldos de un Plan suman 0 | `npx supabase test db` (`balances.test.sql`) y `npm run test:e2e` (`e2e/balances.spec.ts`) | CI |
| Tickets | De la foto al gasto: nada se guarda sin que alguien lo confirme, un ticket cerrado a medias no se vuelve a leer, una foto que ya está en el Plan no se lee sin avisar, lo que no cuadra se dice, cada quien paga lo que pidió y nadie ve ni borra fotos de un Plan ajeno ni pasa del límite de lecturas | `npx supabase test db` (`receipts.test.sql`, `same_ticket.test.sql`) y `npm run test:e2e` (`e2e/receipts.spec.ts`, con una IA de mentira) | CI |
| Gráficas y archivos | Las gráficas suman al centavo y cada monto se lee sin pasar el mouse; el Excel abre sin reparar, con montos y fechas que se suman y filtran; el PDF lleva todo en letras que se pueden dibujar; los saldos de los archivos son los de "Saldos" y su código llega solo al pedir un archivo | `npm test` (`src/lib/insights`, `src/lib/export`) y `npm run test:e2e` (`e2e/insights.spec.ts`) | CI |
| Gastos recurrentes | Cada uno se anota una sola vez por fecha que toca aunque la tarea corra dos veces; editar no toca lo ya anotado; se pausa solo y dice por qué; nunca se borra la foto de un gasto; las fechas que tocan son las mismas en la base de datos y en el navegador | `npx supabase test db` (`recurring.test.sql`), `npm test` (`src/lib/recurring`, `src/lib/daily`) y `npm run test:e2e` (`e2e/recurring.spec.ts`, con la tarea diaria contra el Supabase local) | CI |
| Avisos | Cada aviso le llega solo a quien debe y por los canales que eligió, nunca a quien lo causó; la campanita se enciende sola; un push sale cifrado para su dispositivo, firmado con VAPID y solo a los servicios de push de los navegadores; recordar, una vez cada 24 horas | `npx supabase test db` (`notifications.test.sql`), `npm test` (`src/lib/push` con los vectores de RFC 8291, `src/lib/notifications`, `src/lib/daily`) y `npm run test:e2e` (`e2e/notifications.spec.ts`, con un servicio de push de mentira que revisa la firma) | CI |
| Panel de la plataforma | Solo el autor ve `/admin` y la base de datos le niega cada función a cualquier otra persona; el panel solo da conteos, sin nombres, correos ni Planes; el interruptor y los límites cambian la lectura para todos; el correo de una alerta sale una vez cada 24 horas como máximo y se regresa si Resend falla; cada vuelta de la tarea diaria queda registrada | `npx supabase test db` (`platform_admin.test.sql`), `npm test` (`src/lib/platform`, `src/lib/daily`, `src/lib/receipts`, con un Resend de mentira) y `npm run test:e2e` (`e2e/platform-admin.spec.ts` y, al final, `e2e/platform-controls.spec.ts`) | CI |
| Página principal y legales | El ticket se salda hasta "¡Ya quedaron!" con las cuentas de la app; el nombre escrito llega a "Nuevo Plan"; todo se lee sin JavaScript; ningún título pasa de dos líneas; el aviso de privacidad y los términos están donde se aceptan; el manifest y sus archivos existen; solo las tres páginas públicas se pueden indexar | `npm test` (`src/lib/landing`, `src/lib/install`) y `npm run test:e2e` (`e2e/landing.spec.ts`) | CI |
| Rendimiento | Lighthouse en celular, mediana de tres vueltas en `/`, `/privacidad` y `/terminos`: Rendimiento ≥ 90, Accesibilidad ≥ 95, Buenas prácticas ≥ 95, SEO ≥ 95, LCP < 2.5 s, CLS < 0.1 (SPEC §20) | `npm run lighthouse` (límites en `lighthouserc.json`) | CI |
| El recorrido completo | Dos personas nuevas, cada una en su dispositivo: del link de invitación a "¡Ya quedaron!", con un gasto a mano, un ticket y un pago, sin recargar ninguna pantalla (SPEC §18) | `npm run test:e2e` y `npm run test:worker` (`e2e/journey.spec.ts`) | CI |
| Errores al dibujar | Ninguna pantalla se queda en blanco ni en inglés; tampoco si sus archivos se atoran o ya no existen; con una versión nueva publicada, la app abierta se recarga sola una vez | `npm test` (`src/lib/errors`) y `npm run test:e2e` (`e2e/errors.spec.ts`) | CI |
| Encabezados de seguridad | Toda página dice al navegador con quién puede hablar, qué scripts puede ejecutar y que nadie la meta dentro de otra | `npm run test:e2e` (`e2e/identity.spec.ts` y `e2e/security.spec.ts`) y `npm run check:pages` antes de publicar | CI y cada publicación |
| El Worker de verdad | En el runtime de Cloudflare, las rutas con llaves responden sin despertar a Next.js, y los tickets, los avisos y la lista de scripts funcionan igual que en Node | `npm run test:worker` | CI |
| Seguridad de datos | Toda tabla tiene RLS, nada se alcanza sin sesión y cada regla tiene su prueba de lo permitido y lo prohibido | `npx supabase test db` (pgTAP) | CI |
| Tipos de la base de datos | `database.types.ts` coincide con las migraciones | `npm run db:types` y `git diff` | CI |
| Accesibilidad | 0 violaciones de axe (WCAG 2.2 AA) en cada pantalla y cada hoja, en tema claro y oscuro | `npm run test:e2e` (`e2e/accessibility.spec.ts`) | CI |
| Contraste | 4.5:1 en texto normal y 3:1 en texto grande, íconos y bordes, en los dos temas | `npm test` para los tokens y `npm run test:e2e` para el texto sobre degradados | CI |
| Colores | Ningún color escrito a mano fuera de `tokens.css`, y `tokens.css` igual a `DESIGN.md` | `npm test` (`src/styles/tokens.test.ts`) | CI |
| Áreas táctiles | Cada control responde en al menos 44 × 44 px, salvo los enlaces dentro de una frase | `npm run test:e2e` | CI |
| Letra grande | Con la letra al 200 % en un celular de 360 px nada se corta ni se desborda | `npm run test:e2e` | CI |
| Foco | Todo control se nota cuando tiene el foco del teclado | `npm run test:e2e` | CI |
| Dependencias | Ninguna vulnerabilidad alta o crítica | `npm audit --audit-level=high` | CI |
| Secretos | GitHub rechaza el push si detecta una llave | escaneo de secretos y protección al hacer push | cada push |
| Despliegue | La página de `workers.dev` responde después de desplegar, con su lista de scripts, y las dos rutas con llaves también | `curl` al final de `deploy.yml` | cada merge a `main` |

**Por qué estos números:**

- **95 % en dinero.** Un error de redondeo hace que alguien pague de más. Es la parte del producto que no se puede equivocar (SPEC §18).
- **80 % en lo demás.** Es la meta de SPEC §18. Hoy está en 96.1 %; lo que falta solo existe dentro de un navegador (reducir la foto, cargar Turnstile) y lo recorren las pruebas de Playwright.
- **Vulnerabilidad alta o crítica.** Debajo de eso casi todo es ruido. Las moderadas las sigue avisando Dependabot.
- **axe en cero, no solo lo grave.** La app ya cumple así, y aceptar una violación "leve" abre la puerta a las demás.
- **44 px.** Es el tamaño que recomiendan Apple y WCAG (2.5.5) para tocar con el dedo sin fallar.
- **Lighthouse.** Son los números de SPEC §20. El 22 de diciembre de 2026 las tres páginas sacan 100 en las cuatro notas, con LCP de 1.1 s y CLS de 0; el margen es para que una máquina lenta del CI no tire un cambio bueno.
- **Revisiones externas.** axe, Lighthouse, `npm audit`, el escaneo de secretos y el `curl` al Worker no dependen de pruebas que escribimos nosotros, así que no se pueden "convencer".

## Medido, todavía no obligatorio (no puede empeorar)

| Métrica | Hoy | Dirección | Por qué no bloquea todavía |
| --- | --- | --- | --- |
| Tamaño del Worker | 6,498.3 KiB sin comprimir (9.9 % de 64 MiB) | no pasa de 80 % del límite (SPEC-foundation §5) | El CI lo reporta con `wrangler deploy --dry-run`, pero aún no lo compara |
| CPU por petición | Pantallas: mediana de 1 a 5 ms; máximo de 7 a 20 ms según la corrida, por el Worker en frío (ADR-0001, revisión en `launch`). Rutas con llaves secretas: 2 ms como máximo, sin sesión | p99 ≤ 8 ms. Hoy se cumple con el Worker en caliente, no siempre en frío; 0 errores 1102 | Solo se mide con el sitio publicado: `npm run cpu` |
| Cálculo de una vuelta de push | 1.8 ms de mediana y 2.5 ms como máximo para 10 dispositivos (cifrar y firmar, sin red, en Node) | ≤ 5 ms, para que `/api/push` quepa en 10 ms | Falta medirlo en el Worker con `npm run cpu`, cuando las llaves VAPID estén puestas |

Tolerancia: 0.5 puntos, para que un archivo que no tiene nada que ver no rompa el trinquete.

## Planeado (se instala en su módulo)

Nada por ahora.

## Excepciones

Ninguna. Una excepción necesita regla, ruta, motivo, responsable y fecha de vencimiento (máximo 90 días).

| ID | Regla | Ruta | Motivo | Responsable | Vence |
| --- | --- | --- | --- | --- | --- |

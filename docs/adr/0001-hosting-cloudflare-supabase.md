# ADR-0001: Hosting en Cloudflare Workers y Supabase

- **Estado:** Aceptado: opción A. Revisado el 22 de diciembre de 2026 en el módulo `launch`: se mantiene.
- **Fecha:** 17 de diciembre de 2026
- **Módulo:** `foundation`, tarea 10 (SPEC-foundation §5)
- **Evidencia:** rama `spike/cloudflare-free-tier`, carpeta `docs/spike/2026-12-17/`

## Contexto

SPEC.md (§7 y §8) aloja Ya Quedamos en Cloudflare Workers con OpenNext y usa Supabase para Postgres, RLS y Auth. El riesgo más grande del proyecto es el límite del plan gratis de Workers: **10 ms de CPU por petición**. El tiempo que se espera a la base de datos no cuenta como CPU.

La prueba se desplegó en `https://ya-quedamos-dev.rurbis.workers.dev` con el proyecto de Supabase `ya-quedamos-dev` (us-east-1).

**Criterios para pasar** (SPEC-foundation §5):

- el Worker queda bajo el límite de tamaño con al menos 20 % de margen;
- la CPU p99 es de 8 ms o menos en las tres páginas;
- hay 0 errores 1102.

**Límites vigentes**, según la documentación oficial consultada el 17 de diciembre de 2026:

| | Workers Free | Workers Paid |
|---|---|---|
| CPU por petición HTTP | 10 ms | 30 s por defecto, hasta 5 min |
| Tamaño del Worker | 64 MiB sin comprimir (desde el 4 de septiembre de 2026 ya no hay límite comprimido) | 64 MiB sin comprimir |
| Peticiones | 100,000 al día | 10 millones al mes incluidas |
| Precio | $0 | $5 USD al mes, con 30 millones de ms de CPU incluidos |

La misma página de límites aclara que cada isolate tolera que el Worker pase el límite de vez en cuando; si lo pasa de forma constante, la ejecución se corta con el error 1102.

## Qué se midió

| Ruta | Qué simula |
|---|---|
| `/spike/static` | La landing: página estática |
| `/spike/panel` | La pantalla más pesada del panel, renderizada en el servidor. Lee la sesión con `getClaims()` y arma 100 gastos con saldos |
| `/spike/panel-client` | La misma pantalla, armada en el navegador. El Worker solo entrega HTML prerenderizado; el navegador lee la sesión y consulta Supabase directamente, y RLS decide qué puede ver |
| `/api/spike/expenses` | Una ruta de API: `getClaims()` y una consulta de 100 filas |

**Método:**

- Cada corrida manda 250 peticiones a cada ruta con `scripts/spike/load-test.mjs`.
- Al mismo tiempo, `wrangler tail` registra la CPU de cada invocación, y `scripts/spike/cpu-from-tail.mjs` la resume.
- El tail toma una muestra cuando hay mucho tráfico: entre 22 y 110 invocaciones por ruta en cada corrida.

## Resultados

### Tamaño: pasa

El último despliegue pesó 5,400.60 KiB sin comprimir (1,118.69 KiB con gzip). Eso es el 8.2 % de los 64 MiB del límite: queda 91.8 % de margen.

### Errores 1102: pasa

Hubo 0 errores 1102 en las 3,000 peticiones de las cinco corridas, incluso con invocaciones que pasaron de 10 ms.

### CPU: pasa lo que se sirve prerenderizado; no pasa lo que se renderiza en el servidor

**Primera optimización.** Sin una caché incremental, OpenNext volvía a renderizar la página estática en cada petición: CPU p50 de 20 ms y p99 de 208 ms (corrida 1). Con la caché de assets estáticos (`staticAssetsIncrementalCache` con `enableCacheInterception`), el Worker responde con el HTML generado al compilar, sin arrancar Next.js, y la mediana bajó a 1 ms.

**Las dos corridas con más muestras** (CPU en ms):

| Ruta | Corrida 4, 6 min después de desplegar: p50 / p99 / invocaciones > 10 ms | Corrida 5, 70 s después de desplegar: p50 / p99 / invocaciones > 10 ms | ¿p99 ≤ 8 ms? |
|---|---|---|---|
| `/spike/static` | 1 / 6 / 0 de 82 | 2 / 14 / 5 de 95 | Sí con el Worker en caliente. Los picos de la corrida 5 son arranques en frío justo después de desplegar |
| `/spike/panel-client` | no existía todavía | 1 / 6 / 0 de 87 | **Sí** |
| `/spike/panel` (servidor) | 13 / 35 / 70 de 79 | 22 / 313 / 88 de 88 | **No.** Hasta la mediana pasa de 10 ms |
| `/api/spike/expenses` | 5 / 18 / 4 de 89 | 9 / 88 / 36 de 110 | **No** |

**Latencia vista desde México** (p50, corrida 5):

- `/spike/static`: 45 ms;
- `/spike/panel-client`: 47 ms, más la consulta que el navegador hace después a Supabase;
- `/spike/panel`: 59 ms;
- `/api/spike/expenses`: 109 ms.

**Comprobaciones del panel armado en el navegador:**

- Con la sesión del usuario de prueba, Chromium arma las 100 filas (`scripts/spike/check-client-panel.mjs`).
- Sin sesión, la API de Supabase responde `401 permission denied for table spike_expenses`. RLS está activo y solo el rol `authenticated` tiene permiso de lectura.

### Lectura de los números

1. Lo que el Worker entrega como HTML prerenderizado cabe con holgura en 10 ms.
2. Renderizar en el servidor con Supabase no cabe: todas las peticiones pasan de 10 ms.
3. Las rutas de servidor quedan al borde. Su mediana es de 5 a 9 ms, pero su p99 va de 18 a 88 ms.
4. Cloudflare toleró esos excesos durante la prueba, pero la documentación dice que si se vuelven constantes corta la ejecución. No se puede contar con esa tolerancia.

## Opciones

### A. Seguir gratis, con el panel armado en el navegador (elegida)

Reglas de arquitectura:

1. **Pantallas.** Toda pantalla se prerenderiza (`force-static`) y se sirve desde la caché de assets estáticos. Los datos se leen en el navegador directamente de Supabase, y RLS es la frontera de seguridad. El diagrama de SPEC.md §7 ya conecta el navegador con Supabase.
2. **Escrituras con reglas.** Las acciones con varias reglas, como aceptar una invitación o confirmar un pago, se hacen con funciones de Postgres que el navegador llama por RPC, no con rutas del Worker.
3. **Rutas del Worker.** Solo para lo que necesita llaves secretas: escaneo con IA, push, cron y alertas. Tienen poco tráfico.
4. **Sesión.** No hay un `proxy.ts` que corra en cada petición: el cliente del navegador renueva la sesión, y cada ruta del Worker la valida preguntándole a Supabase (en la prueba, con `getClaims()`).
5. **Volver a medir.** En el módulo `launch` se mide de nuevo con las pantallas reales antes de abrir a usuarios. Si aparecen errores 1102, se pasa a la opción B.

**A favor:**

- cuesta $0;
- las peticiones a archivos estáticos (JS, CSS, imágenes) son gratis e ilimitadas;
- el Worker casi no gasta CPU.

**En contra:**

- el panel muestra un estado de carga breve antes de los datos;
- hay más lógica en el navegador;
- las pocas rutas de servidor aún pueden pasar de 10 ms de vez en cuando.

### B. Workers Paid ($5 USD al mes, $60 USD al año)

Se renderiza en el servidor como en `/spike/panel`, con 30 s de CPU por petición por defecto, 10 millones de peticiones al mes y 30 millones de ms de CPU incluidos. No obliga a cambiar la arquitectura de SPEC.md.

Cuesta dinero, así que **requiere tu aprobación** (SPEC-foundation §5).

### C. Otro hosting gratuito

No hace falta: la opción A cumple los criterios con las pantallas armadas en el navegador.

## Decisión

**Opción A**, aprobada por el dueño del proyecto el 17 de diciembre de 2026. Ya Quedamos sigue en Workers Free con las cinco reglas de arquitectura de la opción A.

La decisión entre A y B se vuelve a tomar en el módulo `launch`, con números de las pantallas reales. Pasar a la opción B cuesta dinero y requiere una nueva aprobación.

## Consecuencias

- **SPEC.md.** Se actualizan §7 (cómo se renderizan las pantallas y cuándo usar rutas del Worker) y la fila de Cloudflare en §8.
- **Módulo `identity`.** No usa un `proxy.ts` global. Las rutas de servidor validan con `getClaims()`.
- **Pruebas de RLS.** Las pruebas pgTAP de RLS se vuelven todavía más importantes, porque el navegador habla directamente con la base de datos.
- **CSP.** Como en cualquier app con Supabase en el navegador, la sesión vive en cookies que JavaScript puede leer. Se necesita una política CSP estricta contra XSS.
- **Configuración de OpenNext.** `open-next.config.ts` en `main` adopta la caché de assets estáticos.

## Capturas de las métricas

Pendientes: Workers Metrics y Workers Logs del Worker `ya-quedamos-dev` en el panel de Cloudflare. Claude in Chrome no estaba conectado cuando se escribió este documento.

## Fuentes

- Límites de Workers (CPU, tolerancia del isolate, error 1102): https://developers.cloudflare.com/workers/platform/limits/#cpu-time
- Fin del límite de tamaño comprimido: https://developers.cloudflare.com/changelog/post/2026-09-04-increased-worker-size-limit/
- Precios de Workers Paid y assets estáticos gratis: https://developers.cloudflare.com/workers/platform/pricing/
- Caché de OpenNext para Cloudflare: https://opennext.js.org/cloudflare/caching

## Revisión en `launch` (22 de diciembre de 2026)

Con la app terminada y publicada en el mismo Worker. `npm run cpu` abre las pantallas, unas cinco por segundo, y lee la CPU de cada visita con `wrangler tail`, que solo muestra una parte. Todas las cifras son de CPU, en ms.

**Las dos rutas con llaves secretas no cabían.** `/api/push` y `/api/receipts/scan` eran rutas de Next.js: con el Worker en caliente tardaban 3 ms de mediana, pero despertar a Next.js para la primera costaba 128 y 81. Ahora las atiende el propio Worker antes de llegar a Next.js, con el mismo código (`worker.js` y `src/lib/worker/secret-routes.ts`):

| Ruta, sin sesión | Antes: mediana / máximo / en frío | Ahora: mediana / máximo de 73 visitas |
|---|---|---|
| `/api/push` | 3 / 62 / 128 | 0 / 1 |
| `/api/receipts/scan` | 3 / 8 / 81 | 0 / 2 |

Falta medirlas con las llaves puestas, que solo tiene el autor. Una vuelta de push cuesta unos 2 ms más (cifrar y firmar para 10 dispositivos, medido en Node).

**Las pantallas siguen igual que en la primera prueba.** Cinco corridas el mismo día, 1,120 visitas en total:

| Corrida | Pantallas medidas | Mediana de cada pantalla | Máximo | Más de 10 ms |
|---|---|---|---|---|
| 4 s, después de un rato sin visitas | 8 | 2–10 | 10 | 0 |
| 60 s | 48 | 2–4 | 15 | 1 |
| 60 s | 47 | 2–3 | 8 | 0 |
| 60 s | 85 | 3–5 | 20 | 11 |
| 40 s | 36 | 1–3 | 7 | 0 |

- Todas respondieron bien: 0 errores 1102.
- Lo que pasa de 10 ms es la primera visita a un Worker recién despertado; las siguientes cuestan de 1 a 4 ms. Cloudflare permite pasarse de vez en cuando, no de forma constante.
- El tamaño subió de 5,400.60 a 6,498.25 KiB: 9.9 % del límite.

**Se mantiene la opción A.** La señal para pasar a la B sigue siendo la misma: que aparezcan errores 1102 en el panel de Cloudflare.

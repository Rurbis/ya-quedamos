# Restricciones de calidad

La barra mínima para que un cambio entre a `main`. Cada número dice por qué está ahí y qué comando lo revisa. Si una regla no tiene comando, todavía no es una restricción: está en "Planeado".

- **Última revisión:** 17 de diciembre de 2026.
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
| Reglas del dinero | Las partes de una división siempre suman el total | pruebas de propiedades con fast-check en `npm test` | CI |
| Prueba de humo | La página principal carga en escritorio y en celular emulado | `npm run test:e2e` | CI |
| Dependencias | Ninguna vulnerabilidad alta o crítica | `npm audit --audit-level=high` | CI |
| Secretos | GitHub rechaza el push si detecta una llave | escaneo de secretos y protección al hacer push | cada push |
| Despliegue | La página de `workers.dev` responde después de desplegar | `curl` al final de `deploy.yml` | cada merge a `main` |

**Por qué estos números:**

- **95 % en dinero.** Un error de redondeo hace que alguien pague de más. Es la parte del producto que no se puede equivocar (SPEC §18).
- **Vulnerabilidad alta o crítica.** Debajo de eso casi todo es ruido. Las moderadas las sigue avisando Dependabot.
- **Revisiones externas.** `npm audit`, el escaneo de secretos y el `curl` al Worker no dependen de pruebas que escribimos nosotros, así que no se pueden "convencer".

## Medido, todavía no obligatorio (no puede empeorar)

| Métrica | Hoy | Dirección | Por qué no bloquea todavía |
| --- | --- | --- | --- |
| Cobertura de `src/lib` | 79.5 % sentencias, 76.3 % líneas | no baja; meta ≥ 80 % (SPEC §18) | Lo que falta son los clientes de Supabase, que se prueban de verdad en `identity` |
| Tamaño del Worker | 5,400.6 KiB sin comprimir (8.2 % de 64 MiB) | no pasa de 80 % del límite (SPEC-foundation §5) | El CI lo reporta con `wrangler deploy --dry-run`, pero aún no lo compara |
| CPU por petición | p99 de 6 ms en pantallas prerenderizadas (ADR-0001) | ≤ 8 ms | Solo se mide con carga real; se repite en `launch` |

Tolerancia: 0.5 puntos, para que un archivo que no tiene nada que ver no rompa el trinquete.

## Planeado (se instala en su módulo)

| Dimensión | Regla | Herramienta | Módulo |
| --- | --- | --- | --- |
| Seguridad de datos | Cada política RLS tiene su prueba: un no-miembro no lee nada, un miembro no edita gastos ajenos, solo quien recibe confirma un pago | pgTAP con `npx supabase test db` | `identity` (primeras tablas) |
| Cobertura de `src/lib` | ≥ 80 % | umbral en `vitest.config.mts` | `identity` |
| Accesibilidad | 0 violaciones críticas o serias de axe (WCAG 2.2 AA) en tema claro y oscuro | axe-core dentro de Playwright | `design-system` |
| Rendimiento | Lighthouse en celular: Rendimiento ≥ 90, Accesibilidad ≥ 95, Buenas prácticas ≥ 95, SEO ≥ 95, LCP < 2.5 s, CLS < 0.1 (SPEC §20) | Lighthouse CI | `landing` |

## Excepciones

Ninguna. Una excepción necesita regla, ruta, motivo, responsable y fecha de vencimiento (máximo 90 días).

| ID | Regla | Ruta | Motivo | Responsable | Vence |
| --- | --- | --- | --- | --- | --- |

# Plan de implementación: módulo `foundation`

> Especificación: [SPEC-foundation.md](../../SPEC-foundation.md) · Lista de tareas: [foundation-todo.md](foundation-todo.md)

## Resumen

Montar el esqueleto profesional del repo (Next.js + TypeScript, calidad, pruebas, CI) y medir si el stack cabe en el plan gratis de Cloudflare Workers antes de construir funciones.

## Decisiones de arquitectura

- **Versiones** (verificadas en npm y en la documentación oficial el 17 de diciembre de 2026):

  | Paquete | Versión |
  |---|---|
  | Next.js | 16.5.x |
  | React | 19.x |
  | `@opennextjs/cloudflare` | 1.21.x |
  | Wrangler | 4.x |
  | TypeScript | 6.0.x (no la 7: `eslint-config-next` y `typescript-eslint` piden `<6.1`) |
  | ESLint | 9 (los plugins de `eslint-config-next` para React, import y jsx-a11y todavía no aceptan la 10) |
  | Tailwind CSS | 4 |
  | Vitest | 5 |
  | Playwright | 1.66 |

- **Sin `create-next-app`:** se instala a mano, siguiendo la instalación manual de la documentación de Next.js, para que `package.json` se llame `ya-quedamos` y no haya problemas con los espacios en la ruta.
- **Ramas:**
  - las tareas 1 y 2 van directo a `main`, porque el repo todavía no existe o no tiene CI;
  - de la 3 a la 7 van en la rama `chore/project-setup`, con commits atómicos y un solo PR que se integra con "Rebase and merge";
  - después del CI, todo entra por PR.
- **Despliegues** solo desde GitHub Actions (Linux), porque OpenNext no garantiza soporte completo en Windows.
- **R2 como caché incremental de Next.js:** no se activa en este módulo (la documentación de OpenNext lo marca como opcional). Se evalúa si la prueba de despliegue lo pide.

## Fases

1. **Repo:** tareas 1–2.
2. **Esqueleto y calidad:** tareas 3–7. Cierra con el checkpoint A.
3. **Cloudflare y Supabase:** tareas 8–9.
4. **Prueba de despliegue y despliegue automático:** tareas 10–11. Cierra con el checkpoint B.
5. **Documentación:** tarea 12. Cierra con el checkpoint final.

## Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| El render de Next.js pasa de 10 ms de CPU en el plan gratis | Alto | Se mide en la tarea 10 antes de construir funciones; las alternativas están en SPEC-foundation §5 |
| `npm run preview` falla en Windows | Medio | Probar desde CI (Linux) o WSL |
| Conflictos de versiones entre peer dependencies (ESLint, TypeScript) | Bajo | Fijar las versiones que acepten todos; nunca usar `--force` ni `--legacy-peer-deps` sin documentarlo |
| Se escapa el correo personal en un commit | Medio | Identidad de git local con el correo `noreply` desde el primer commit, y revisión con `git log` antes del push |

## Lo que necesita al autor

Ver SPEC-foundation §3. Pendiente:
- confirmar la creación del repo público (tarea 2);
- `npx wrangler login` y `npx supabase login` (tareas 8 y 9);
- crear el proyecto `ya-quedamos-dev` (tarea 9);
- el token de Cloudflare en los secretos de GitHub (tarea 11).

# Tareas: módulo `foundation`

> Plan: [foundation-plan.md](foundation-plan.md) · Especificación: [SPEC-foundation.md](../../SPEC-foundation.md)

## Fase 1: Repo

- [x] **Tarea 1: Repo local con archivos base**
  - Aceptación:
    - `git init` en la rama `main`, con `user.email` local igual al correo `noreply` de GitHub;
    - existen `.gitignore`, `.gitattributes`, `.editorconfig`, `.nvmrc`, `LICENSE`, el esqueleto de `README.md`, las especificaciones y `tasks/`.
  - Verificar: `git log --format='%an <%ae>'` solo muestra el correo `noreply`, y `git status` está limpio.
  - Archivos: archivos de configuración de la raíz, `LICENSE`, `README.md`.
  - Tamaño: S.

- [x] **Tarea 2: Repo público en GitHub** (requiere confirmación del autor)
  - Aceptación:
    - existe `Rurbis/ya-quedamos`, público, con descripción y temas;
    - `main` está subida;
    - el escaneo de secretos y la protección al hacer push están activos.
  - Verificar: `gh repo view Rurbis/ya-quedamos` y `gh api repos/Rurbis/ya-quedamos --jq .security_and_analysis`.
  - Depende de: 1.
  - Tamaño: XS.

## Fase 2: Esqueleto y calidad (rama `chore/project-setup`)

- [x] **Tarea 3: Next.js + TypeScript + Tailwind**
  - Aceptación:
    - `npm run dev` y `npm run build` funcionan;
    - la página provisional dice "Ya Quedamos — en construcción";
    - TypeScript en modo `strict` + `noUncheckedIndexedAccess`.
  - Verificar: `npm run build` y `npm run typecheck`.
  - Archivos: `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `src/app/{layout,page}.tsx`, `src/app/globals.css`.
  - Depende de: 1.
  - Tamaño: M.

- [x] **Tarea 4: ESLint, Prettier y hooks de commit**
  - Aceptación:
    - `npm run lint` y `npm run format:check` pasan;
    - el hook de pre-commit formatea lo que se va a commitear;
    - un mensaje de commit inválido es rechazado.
  - Verificar: un commit de prueba con el mensaje "bad message" falla.
  - Archivos: `eslint.config.mjs`, `.prettierrc`, `.prettierignore`, `commitlint.config.mjs`, `.husky/*`, `package.json`.
  - Depende de: 3.
  - Tamaño: M.

- [x] **Tarea 5: Vitest + `allocate` con TDD**
  - Aceptación:
    - las pruebas se escriben primero y fallan;
    - `allocate` las pasa;
    - las propiedades (fast-check) se cumplen: la suma es igual al total, cada parte difiere en menos de un centavo de su proporción exacta y el resultado es determinista;
    - la cobertura de `src/lib/money` es de al menos 95 %.
  - Verificar: `npm test` y `npm run test:coverage`.
  - Archivos: `vitest.config.ts`, `src/lib/money/allocate.ts`, `src/lib/money/allocate.test.ts`.
  - Depende de: 3.
  - Tamaño: S.

- [x] **Tarea 6: Prueba de humo con Playwright**
  - Aceptación: la página provisional carga en Chromium de escritorio y en un celular emulado.
  - Verificar: `npm run test:e2e`.
  - Archivos: `playwright.config.ts`, `e2e/smoke.spec.ts`.
  - Depende de: 3.
  - Tamaño: S.

- [x] **Tarea 7: CI, plantilla de PR y Dependabot; después, proteger `main`**
  - Aceptación:
    - `ci.yml` corre lint, formato, typecheck, pruebas unitarias con cobertura, build y e2e;
    - el PR de `chore/project-setup` sale en verde;
    - `main` exige PR y que el CI pase.
  - Verificar: `gh pr checks` y `gh api repos/Rurbis/ya-quedamos/branches/main/protection`.
  - Archivos: `.github/workflows/ci.yml`, `.github/pull_request_template.md`, `.github/dependabot.yml`.
  - Depende de: 2, 4, 5, 6.
  - Tamaño: S.

### Checkpoint A
- [x] CI en verde, PR integrado con "Rebase and merge" y `main` protegida.
- [x] Revisión con el autor.

## Fase 3: Cloudflare y Supabase

- [x] **Tarea 8: OpenNext + Wrangler**
  - Aceptación:
    - `npm run preview` sirve la app en el runtime de Workers (en local o en CI);
    - `public/_headers` cachea `/_next/static/*`.
  - Verificar: `npm run preview` (o el build de OpenNext en CI).
  - Archivos: `wrangler.jsonc`, `open-next.config.ts`, `next.config.ts`, `.dev.vars.example`, `public/_headers`, `package.json`.
  - Depende de: Checkpoint A. Necesita `npx wrangler login`.
  - Tamaño: M.

- [x] **Tarea 9: Supabase local y proyecto de desarrollo**
  - Aceptación:
    - `npx supabase start` levanta el stack en Docker;
    - `ya-quedamos-dev` está enlazado;
    - existen los clientes de servidor y de navegador;
    - `.env.example` está completo.
  - Verificar: `npx supabase status` y `npm run typecheck`.
  - Archivos: `supabase/config.jsonc`, `src/lib/supabase/{server,client}.ts`, `.env.example`.
  - Depende de: Checkpoint A. Necesita `npx supabase login` y que el autor cree el proyecto.
  - Tamaño: M.

## Fase 4: Prueba de despliegue

- [x] **Tarea 10: Spike en `spike/cloudflare-free-tier`** (ADR-0001: opción A, seguir en Workers Free)
  - Aceptación: se despliegan y se miden 3 páginas (estática, protegida con 100 gastos y API) según SPEC-foundation §5.
  - Verificar:
    - el tamaño reportado por `wrangler`;
    - la CPU p50/p99 en las métricas de Workers;
    - 0 errores 1102.
  - Resultado: ADR-0001 con números y decisión.
  - Depende de: 8, 9.
  - Tamaño: M.

- [x] **Tarea 11: Despliegue automático**
  - Aceptación: cada merge a `main` despliega a `workers.dev` y la página responde.
  - Verificar: la ejecución de `deploy.yml` en Actions y un `curl` a la URL.
  - Archivos: `.github/workflows/deploy.yml`.
  - Depende de: 10. Necesita el token de Cloudflare en los secretos de GitHub.
  - Tamaño: S.

### Checkpoint B
- [x] La decisión de hosting está documentada y el despliegue automático funciona.
- [x] Revisión con el autor (aprobada el 17 de diciembre de 2026).

## Fase 5: Documentación

- [x] **Tarea 12: CONSTRAINTS.md, ADR-0002, ADR-0003 y README**
  - Aceptación: los umbrales de calidad están escritos y el README bilingüe explica el estado, el stack y cómo correr el proyecto.
  - Verificar: revisión del autor en GitHub.
  - Archivos: `CONSTRAINTS.md`, `docs/adr/0002-*.md`, `docs/adr/0003-*.md`, `README.md`.
  - Depende de: 11.
  - Tamaño: S.

### Checkpoint final
- [x] Se cumplen los 11 criterios de aceptación de SPEC-foundation §9 (revisados el 17 de diciembre de 2026).

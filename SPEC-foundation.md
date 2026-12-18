# SPEC-foundation: Base del proyecto

> **Estado:** aprobada · **Módulo:** 1 de 14 (`foundation`) · **Depende de:** nada · **Plan:** [tasks/archive/foundation-plan.md](tasks/archive/foundation-plan.md)
> Especificación general: [SPEC.md](SPEC.md)

## 1. Objetivo

Este módulo tiene dos metas:

1. **Dejar listo el esqueleto profesional del proyecto.** Cualquier persona que visite el repo verá un proyecto ordenado, con pruebas, CI en verde y decisiones documentadas, aunque la app todavía no haga nada visible.
2. **Comprobar con números que el stack cabe en el plan gratis de Cloudflare** (10 ms de CPU por petición y un límite de tamaño) antes de construir cualquier función. Es el riesgo más grande del proyecto, así que se resuelve primero.

## 2. Alcance

**Incluye:**
- El repositorio público y sus reglas.
- Next.js + TypeScript con las herramientas de calidad.
- Pruebas unitarias y de punta a punta funcionando, con una primera función real: `allocate`, el reparto de centavos.
- CI/CD.
- La configuración de Cloudflare.
- Supabase en local (Docker) y el proyecto de desarrollo.
- La prueba de despliegue y la documentación base.

**No incluye:**
- El login real (llega en `identity`).
- El diseño visual: la página será provisional y sin el estilo final (llega en `design-system`).
- Las tablas de la base de datos (llegan en `identity` y `plans`).
- El dominio y el entorno de producción (llegan en `launch`).

## 3. Lo que necesito de ti

Son cosas que solo tú puedes hacer: tus cuentas, contraseñas y permisos.

| Cuándo | Qué | Por qué |
|---|---|---|
| Antes de empezar | En GitHub → **Settings → Emails**, activar *"Keep my email addresses private"* y *"Block command line pushes that expose my email"* | Tu git usa hoy tu correo personal. En un repo público quedaría visible en cada commit. Con esto, los commits usan tu correo privado de GitHub y siguen contando en tu gráfica |
| Antes de empezar | Abrir **Docker Desktop** | Supabase local corre ahí. Ahora mismo Docker está instalado pero no está corriendo |
| Antes de empezar | Crear tus cuentas gratuitas de **Cloudflare** y **Supabase** (si no las tienes) | Las cuentas son tuyas |
| Cuando te lo pida | En el dashboard de Supabase, crear el proyecto **`ya-quedamos-dev`** en la región más cercana a México que ofrezca. Guarda la contraseña de la base de datos en tu gestor de contraseñas | Crear el proyecto implica elegir una contraseña, y esa no la manejo yo |
| Cuando te lo pida | Correr en tu terminal `npx wrangler login` y `npx supabase login` (abren el navegador para iniciar sesión) | Yo no escribo tus contraseñas |
| Cuando te lo pida | Crear un token de API de Cloudflare con permiso para editar Workers y guardarlo en GitHub con `gh secret set CLOUDFLARE_API_TOKEN` (te pide el valor; no lo pegues en el chat) | Para que GitHub Actions pueda desplegar |
| Antes del primer push | Confirmar que creo el repositorio **público** `Rurbis/ya-quedamos` | Publicar es visible para todos y, aunque se borre, puede quedar en cachés |
| Durante la prueba de despliegue | Abrir la URL de prueba en tu celular | Probar en un dispositivo real |

## 4. Decisiones del módulo

| Tema | Decisión |
|---|---|
| Node.js | v24 LTS (la que ya tienes: 24.22.1), fijada en `.nvmrc` y en `engines` de `package.json` |
| Gestor de paquetes | npm (ya instalado). `package-lock.json` va en el repo |
| Next.js | 16.5.x, la última estable al 17 de diciembre de 2026 y compatible con `@opennextjs/cloudflare` 1.21 (que pide `>=16.5.2`). App Router, carpeta `src/`, alias `@/*`, Tailwind CSS 4 |
| TypeScript | 6.0.x con `strict` + `noUncheckedIndexedAccess`. La 7 ya existe, pero `eslint-config-next` y `typescript-eslint` todavía piden `<6.1` |
| Calidad | ESLint (configuración de Next.js) y Prettier (con el plugin de Tailwind) |
| Commits | Husky + lint-staged (formatea y revisa lo que vas a commitear) + commitlint (rechaza mensajes que no sigan Conventional Commits) |
| Pruebas | Vitest + cobertura v8 + fast-check para pruebas de propiedades. Playwright con Chromium en escritorio y en celular emulado |
| Cloudflare | Wrangler + `@opennextjs/cloudflare`. Worker `ya-quedamos-dev` en la dirección gratuita `workers.dev`. El Worker de producción se crea en `launch` |
| Supabase | CLI como dependencia de desarrollo (`npx supabase`), `@supabase/supabase-js` y `@supabase/ssr`. Local en Docker + proyecto `ya-quedamos-dev`. Producción se crea en `launch` |
| Saltos de línea | `.gitattributes` con `* text=auto eol=lf`, para que Windows no mezcle formatos |
| Identidad de git en este repo | Tu nombre, como ya lo tienes configurado, con tu correo privado de GitHub (`<id>+Rurbis@users.noreply.github.com`), configurado solo para este repo |
| Ramas | `main` protegida: todo entra por Pull Request con el CI en verde. Se usa **"Rebase and merge"** para que cada commit atómico quede en `main` y cuente en tu gráfica |
| Licencia | `LICENSE` propietario: "Copyright (c) 2026 Rubén Rascón Félix. All rights reserved." El código se puede ver en GitHub, pero no copiar ni reutilizar |

## 5. Prueba de despliegue (spike)

**Pregunta que responde:** ¿Next.js con Supabase cabe en el plan gratis de Cloudflare Workers?

**Dónde:** en la rama `spike/cloudflare-free-tier`. Esa rama no se mezcla a `main`; queda en el repo como evidencia y sus resultados se documentan.

**Qué se despliega:**
- Una página estática de prueba (simula la landing).
- Una página protegida que lee la sesión de Supabase y arma en el servidor una lista de 100 gastos ficticios con totales. Simula la pantalla más pesada del panel.
  - Para entrar se usa correo y contraseña en el proyecto de desarrollo.
  - La confirmación por correo se desactiva solo en ese proyecto.
- Una ruta de API que consulta Supabase.

**Cómo se mide:**
- **Tamaño:** el tamaño comprimido del Worker que reporta `wrangler`, comparado con el límite vigente del plan gratis.
- **CPU:** 200 o más peticiones a cada página, para sacar el tiempo de CPU por petición (p50 y p99) de las métricas y los logs de Workers.
- **Errores:** cuántas respuestas salen con el error 1102 (el Worker excedió sus recursos).

**Pasa si:**
- el Worker queda bajo el límite de tamaño con al menos 20 % de margen;
- la CPU p99 es de 8 ms o menos en las tres páginas, para dejar margen para crecer;
- hay 0 errores 1102.

**Si no pasa**, en este orden:
1. Optimizar (más páginas estáticas, mover trabajo al navegador, quitar dependencias pesadas) y volver a medir.
2. Proponerte Workers Paid (~$5 USD al mes, por verificar). **Requiere tu aprobación.**
3. Proponerte otro hosting gratuito mientras no se cobre. Se actualizan SPEC.md y el ADR.

**Resultado:** `docs/adr/0001-hosting-cloudflare-supabase.md`, con los números, capturas de las métricas y la decisión tomada.

## 6. CI/CD y reglas del repositorio

- **`ci.yml`**, en cada Pull Request y en cada push a `main`:
  - instalar con `npm ci` y caché;
  - lint, revisión de formato y typecheck;
  - pruebas unitarias con cobertura (falla si baja del umbral);
  - `next build` y el build de OpenNext, para detectar a tiempo lo que no funcione en Workers;
  - reporte del tamaño del Worker;
  - prueba de humo con Playwright.
- **`deploy.yml`**, en cada push a `main` y solo si el CI pasó: build y despliegue a `ya-quedamos-dev.rurbis.workers.dev`, usando los secretos `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID`, y al final revisa que la página responda.
- **Dependabot** cada semana, con las actualizaciones de npm agrupadas, más las de GitHub Actions.
- **Protección de `main`:**
  - Pull Request obligatorio;
  - checks del CI obligatorios;
  - historial lineal;
  - sin aprobaciones requeridas, porque eres el único desarrollador y GitHub no deja aprobar tu propio PR.
- **Escaneo de secretos y protección al hacer push:** se verifica que estén activos.
- **Plantilla de Pull Request:** qué cambia, cómo se probó y qué sección de la especificación implementa.

## 7. Archivos que se crean

```
.github/
  workflows/ci.yml · workflows/deploy.yml · dependabot.yml · pull_request_template.md
.husky/                          # hooks de pre-commit y commit-msg
docs/adr/
  0001-hosting-cloudflare-supabase.md   # con resultados del spike
  0002-nextjs-on-workers-opennext.md
  0003-money-as-integer-minor-units.md
e2e/smoke.spec.ts                # la página carga en escritorio y celular
src/app/layout.tsx · src/app/page.tsx   # página provisional "en construcción"
src/lib/money/allocate.ts        # reparto de centavos (la función de SPEC.md §17)
src/lib/money/allocate.test.ts   # unitarias + propiedades
src/lib/supabase/                # clientes de servidor y navegador (sin usarse todavía)
supabase/config.jsonc            # supabase init (CLI 3 usa JSONC)
.env.example · .dev.vars.example # todas las variables documentadas, sin valores reales
.gitignore · .gitattributes · .editorconfig · .nvmrc · .prettierrc
eslint.config.mjs · commitlint.config.mjs · vitest.config.ts · playwright.config.ts
next.config.ts · open-next.config.ts · wrangler.jsonc · tsconfig.json · package.json
README.md                        # esqueleto bilingüe: estado, stack, cómo correrlo, enlaces a SPEC
CONSTRAINTS.md                   # umbrales de calidad (cobertura, accesibilidad, rendimiento)
LICENSE · SPEC.md · SPEC-foundation.md
```

`.gitignore` excluye siempre `.env*` (excepto los `.example`), `.dev.vars`, `.open-next/`, `.wrangler/`, `node_modules/`, `.next/`, `coverage/`, los reportes de Playwright y `supabase/.temp/`.

## 8. Orden de trabajo

Al aprobar esta especificación se detalló en `tasks/plan.md` y `tasks/todo.md` (ahora en `tasks/archive/`).

1. Verificar en la documentación oficial qué versiones de Next.js soporta OpenNext para Cloudflare. ✅ Next.js 16.5 + OpenNext 1.21.
2. `git init`, archivos base e identidad de git del repo. Primer commit: SPEC.md y esta especificación.
3. **Con tu confirmación:** crear el repo público, hacer el push y revisar el escaneo de secretos.
4. Next.js + TypeScript estricto + ESLint/Prettier + hooks de commit.
5. Vitest + `allocate` con TDD: primero las pruebas, luego el código.
6. Prueba de humo con Playwright.
7. CI (`ci.yml`), plantilla de PR y Dependabot; después, proteger `main`. Va temprano porque no depende del hosting.
8. OpenNext + Wrangler, corriendo en local dentro del runtime de Workers.
9. Supabase: `init`, arrancarlo en Docker, enlazar `ya-quedamos-dev`, clientes y variables.
10. **Prueba de despliegue** en su rama → mediciones → ADR-0001 → decisión.
11. Despliegue automático (`deploy.yml`). Va después de la prueba porque, si cambia el hosting, cambia el flujo de despliegue.
12. CONSTRAINTS.md, ADR-0002 y ADR-0003, y el README.

## 9. Criterios de aceptación

1. Existe el repo público `Rurbis/ya-quedamos` con LICENSE, el esqueleto del README bilingüe, SPEC.md, esta especificación, CONSTRAINTS.md y 3 ADRs.
2. Todos los commits llevan tu nombre y tu correo privado de GitHub. Ninguno expone tu correo personal: `git log --format='%ae %ce'` solo muestra direcciones `noreply`.
3. `npm run dev` muestra una página provisional que dice "Ya Quedamos — en construcción".
4. `npm test` pasa: `allocate` tiene pruebas unitarias y de propiedades, y la cobertura de `src/lib/money` es de al menos 95 %.
5. `npm run test:e2e` pasa la prueba de humo en escritorio y en celular emulado.
6. `npm run lint`, `npm run typecheck` y `npm run format:check` no dan errores, y el hook rechaza un commit con mensaje inválido.
7. Un Pull Request de prueba muestra el CI en verde, y `main` no acepta pushes directos.
8. Cada merge a `main` despliega solo y la dirección `workers.dev` responde.
9. `npx supabase start` levanta Supabase en Docker, el proyecto `ya-quedamos-dev` está enlazado y `.env.example` documenta todas las variables.
10. ADR-0001 tiene las mediciones de la prueba y la decisión. Si la decisión implica gastar dinero, consta tu aprobación.
11. El escaneo de secretos y la protección al hacer push están activos, y no hay ninguna llave en el código.

## 10. Riesgos

| Riesgo | Qué hacemos |
|---|---|
| OpenNext todavía no soporta la última versión de Next.js | Usamos la versión más reciente que sí soporte (se verifica en el paso 1) |
| **Los espacios en la ruta de la carpeta** (`Top Secret`, `Ya Quedamos`) rompen alguna herramienta de Node en Windows | `package.json` se llamará `ya-quedamos` y el proyecto se arma a mano, sin `create-next-app` (que rechaza nombres de carpeta con espacios). Si aun así algo falla por la ruta, te propongo moverlo a una carpeta sin espacios (p. ej. `C:\dev\ya-quedamos`) |
| Docker no está corriendo cuando se necesita | Antes de cada paso con Supabase local te recuerdo abrir Docker Desktop |
| OpenNext "puede usarse en Windows, pero no garantiza soporte completo" (su documentación recomienda WSL o desplegar desde CI en Linux) | Los despliegues siempre salen de GitHub Actions, que corre en Linux. Si `npm run preview` falla en tu computadora, se prueba desde CI o con WSL |
| La prueba no pasa en el plan gratis | El orden de alternativas de la sección 5. Nada que cueste dinero sin tu aprobación |
| Se escapa una llave al repo público | `.gitignore` estricto, `.env.example` sin valores, protección al hacer push y revisión de lo que se va a commitear en cada commit |

## 11. Preguntas resueltas

1. **Nombre en la licencia:** "Copyright (c) 2026 Rubén Rascón Félix".
2. **Carpetas:** la carpeta `Ya Quedamos` es el espacio de trabajo y el repositorio vive dentro, en `Ya Quedamos/ya-quedamos/`. Junto al repo pueden ir otras carpetas que no deben publicarse, como las fotos reales de tickets para medir la IA.

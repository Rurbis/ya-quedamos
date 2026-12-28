# Ya Quedamos

**Split shared expenses with friends — free, in Spanish, with AI receipt scanning.**

[![CI](https://github.com/Rurbis/ya-quedamos/actions/workflows/ci.yml/badge.svg)](https://github.com/Rurbis/ya-quedamos/actions/workflows/ci.yml)
[![Deploy](https://github.com/Rurbis/ya-quedamos/actions/workflows/deploy.yml/badge.svg)](https://github.com/Rurbis/ya-quedamos/actions/workflows/deploy.yml)

**[See the app](https://ya-quedamos-dev.rurbis.workers.dev)** · **[Try the sample Plans](https://ya-quedamos-dev.rurbis.workers.dev/diseno/planes)** · **[Component catalog](https://ya-quedamos-dev.rurbis.workers.dev/diseno)**

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/landing/viaje-dark.webp">
    <img src="public/landing/viaje-light.webp" width="250" alt="A Plan with its balance and what is left to pay">
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/landing/ticket-dark.webp">
    <img src="public/landing/ticket-light.webp" width="250" alt="A receipt read by the AI, ready to be reviewed">
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/landing/saldos-dark.webp">
    <img src="public/landing/saldos-light.webp" width="250" alt="The payments that settle the Plan">
  </picture>
</p>

[English](#english) · [Español](#español)

---

## English

> **Status:** the 15 modules are built and running on the development site. Sign-up is limited to invited people until the app has its own domain; the page, the sample Plans and the catalog are open to everybody.

Ya Quedamos ("we're settled" in Mexican Spanish) is a free, mobile-first web app (PWA) to split expenses between people. Create a **Plan** — a trip, a shared apartment, a party — invite your friends with a link the admin approves, log expenses by hand or by scanning the receipt with AI, and see who owes whom with the fewest transfers.

### Features

- Plans with members, roles and invitations that require admin approval
- Friends, added from a shared Plan, a link or a QR code, who are invited without sending a link
- Five ways to split: equally, exact amounts, percentages, shares, and per receipt item
- Expenses with one or more payers, categories, history and recurring expenses
- Simplified balances and payments confirmed by the person who receives them
- AI receipt scanning (Gemma 4 on Workers AI) with a mandatory human review step
- In-app and push notifications, and payment reminders (email notices wait for the custom domain)
- Charts of a Plan, and its accounts in Excel and PDF
- A panel for the author: AI use and cost, a switch and limits for scanning, free space left, and alerts by email
- Light and dark themes
- Installs on the home screen of Android, iPhone and computers

### Stack

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Supabase (Postgres + RLS, Auth, Storage, Realtime) · Cloudflare Workers via OpenNext · Workers AI · Resend · Vitest + fast-check · Playwright · GitHub Actions

### Architecture

```
Browser / PWA ─┬─► Cloudflare Workers (Next.js via OpenNext)
               │     ├─ prerendered screens, served from static assets
               │     └─ only what needs secret keys, answered before Next.js: AI scan, push, cron, alerts
               └─► Supabase with the user's session: reads under RLS, writes via Postgres functions
```

The whole app runs on free tiers. A load test showed that server-rendering with Supabase goes over the 10 ms CPU limit of Workers Free, so screens render in the browser and the database enforces every permission. The two routes with secret keys are answered by the Worker itself, because waking up Next.js for them took up to 130 ms. Details and numbers in [ADR-0001](docs/adr/0001-hosting-cloudflare-supabase.md).

### Run it locally

Requirements: Node.js 24 and Docker (for the local Supabase).

```bash
npm ci
npx supabase start          # local Postgres, Auth and Studio in Docker
cp .env.example .env.local  # then paste the publishable key printed by `npx supabase status`
npm run dev                 # http://localhost:3000
```

Checks:

```bash
npm run lint && npm run typecheck && npm run format:check
npm test                    # unit and property tests
npm run test:coverage       # with coverage thresholds
npm run test:e2e            # Playwright with axe: desktop, Android and iPhone
npx supabase test db        # access rules, in Postgres (pgTAP)
npm run test:worker         # the routes with secret keys, in the Cloudflare Workers runtime
npm run lighthouse          # Lighthouse on the public pages, as a phone (after npm run build)
npm run preview             # build and run in the Cloudflare Workers runtime (after npx wrangler login)
```

### Design

Violet and cream, with a paper receipt that changes its mood with what is left to pay. Everything is drawn in code (SVG and CSS), with no component or animation library.

- Light and dark themes from one set of tokens, with no flash on load.
- Springs written in CSS `linear()`, and shared-element transitions with React's `<ViewTransition>`. With reduced motion everything only fades.
- Zero axe violations (WCAG 2.2 AA) in every screen and sheet, 44 px touch targets, and a layout that holds with text at 200 %. CI checks all of it.
- The public pages score 100 in the four Lighthouse categories on a phone. CI fails under 90 in performance or 95 in the rest.
- The pictures and the video of the landing page come from the real app: `npm run captures` takes them again.

### Accounts and privacy

- Sign in with Google, with a six-digit code sent by email, or with a password. Answers never tell whether an email has an account.
- Photos are cropped to 256 px on the device, which also removes where they were taken.
- Row Level Security decides who reads what, and pgTAP tests prove it on every pull request. The browser tests run against a Supabase of their own and read the codes from its inbox.
- Push notices are encrypted on the server for each device (RFC 8291): the browser's push service cannot read them. They go only to the push services of the browsers.
- The panel of the platform shows only counts: nothing in it says who anybody is or which Plan it is about. Anybody else who opens it sees a page that does not exist, and the database refuses them every function.
- Anyone can delete their account and all their data from the app.

### Security and operations

- [Security audit](docs/auditoria-de-seguridad.md) of the whole code before launch: nobody could read or change the accounts of a Plan that is not theirs. What was missing were limits against abuse, now in the database with a test each.
- The browser runs only the scripts each page was built with. Their SHA-256 list is written into the page at build time, so it costs the Worker nothing ([ADR-0004](docs/adr/0004-strict-scripts-in-static-pages.md)).
- Every week the database is backed up, encrypted and [restored into an empty one](ops/backup/README.md), in a private repository, to prove that the copy works.
- Production is published by hand, and [refuses to go out](docs/produccion.md) with a missing setting, with the development database, or without green CI on that commit.
- The daily task measures the free space of the database and the photos, and warns the author at 80 %.

### How it is built

- Every change goes through a pull request; `main` is protected and needs green CI.
- Each merge to `main` deploys to the dev Worker automatically.
- Quality bar with numbers: [CONSTRAINTS.md](CONSTRAINTS.md).
- Architecture decisions (Spanish):
  - [ADR-0001: hosting on Cloudflare Workers and Supabase](docs/adr/0001-hosting-cloudflare-supabase.md)
  - [ADR-0002: money as integer cents](docs/adr/0002-money-in-integer-centavos.md)
  - [ADR-0003: Row Level Security as the security boundary](docs/adr/0003-rls-as-security-boundary.md)
  - [ADR-0004: strict scripts in static pages](docs/adr/0004-strict-scripts-in-static-pages.md)

### Documentation

- [Product specification](SPEC.md) (Spanish)
- [Design system](DESIGN.md) (Spanish): colors, type, components and motion
- Modules, in the order they were built (Spanish): [foundation](SPEC-foundation.md), [design-system](SPEC-design-system.md), [identity](SPEC-identity.md), [plans](SPEC-plans.md), [invitations](SPEC-invitations.md), [ledger](SPEC-ledger.md), [balances](SPEC-balances.md), [receipts](SPEC-receipts.md), [insights](SPEC-insights.md), [recurring](SPEC-recurring.md), [notifications](SPEC-notifications.md), [platform-admin](SPEC-platform-admin.md), [landing](SPEC-landing.md), [launch](SPEC-launch.md) and [friends](SPEC-friends.md)
- [Manual testing guide](docs/guia-de-pruebas.md) (Spanish)
- [Publishing and going to production](docs/produccion.md) (Spanish)
- [Implementation plan](tasks/plan.md) (Spanish)

### License

All rights reserved. The source is public for portfolio purposes only; see [LICENSE](LICENSE).

---

## Español

Ya Quedamos es una web app gratuita (PWA, pensada primero para celular) para dividir gastos entre personas. Crea un **Plan** (un viaje, la casa de roomies, una fiesta), invita a tus amigos con un link que el admin aprueba, registra gastos a mano o escaneando el ticket con IA, y ve quién le debe a quién con el menor número de transferencias.

> **Estado:** los 15 módulos están construidos y corren en el sitio de desarrollo. Solo puede entrar gente invitada hasta que la app tenga su propio dominio; la [página principal](https://ya-quedamos-dev.rurbis.workers.dev), los [Planes de ejemplo](https://ya-quedamos-dev.rurbis.workers.dev/diseno/planes) y el [catálogo de componentes](https://ya-quedamos-dev.rurbis.workers.dev/diseno) están abiertos a cualquiera.

### Funciones

- Planes con miembros, roles e invitaciones que el admin aprueba
- Amigos que se agregan desde un Plan en común, con un link o un código QR, y se invitan sin mandar links
- Cinco formas de dividir: iguales, montos exactos, porcentajes, porciones y por artículo del ticket
- Gastos con uno o varios pagadores, categorías, historial y gastos recurrentes
- Saldos simplificados y pagos que confirma quien los recibe
- Escaneo de tickets con IA (Gemma 4 en Workers AI), siempre con revisión del usuario
- Avisos en la app y push, y recordatorios de pago (los avisos por correo esperan al dominio propio)
- Gráficas de cada Plan, y sus cuentas en Excel y PDF
- Un panel para el autor: uso y costo de la IA, interruptor y límites para leer tickets, espacio que queda, y alertas por correo
- Tema claro y oscuro
- Se instala en la pantalla de inicio de Android, iPhone y computadora

### Stack

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Supabase (Postgres + RLS, Auth, Storage, Realtime) · Cloudflare Workers con OpenNext · Workers AI · Resend · Vitest + fast-check · Playwright · GitHub Actions

### Arquitectura

Todo corre en planes gratuitos. Una prueba de carga mostró que armar las pantallas en el servidor con Supabase pasa del límite de 10 ms de CPU de Workers Free. Por eso las pantallas se arman en el navegador, y la base de datos impone todos los permisos con RLS. Las dos rutas que usan llaves secretas las atiende el Worker directamente, porque despertar Next.js para ellas tomaba hasta 130 ms. Los detalles y los números están en [ADR-0001](docs/adr/0001-hosting-cloudflare-supabase.md).

### Cómo correrlo

Necesitas Node.js 24 y Docker (para el Supabase local).

```bash
npm ci
npx supabase start          # Postgres, Auth y Studio locales en Docker
cp .env.example .env.local  # luego pega la llave pública que muestra `npx supabase status`
npm run dev                 # http://localhost:3000
```

Revisiones: `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm test`, `npm run test:coverage`, `npm run test:e2e`, `npx supabase test db`, `npm run test:worker`, `npm run lighthouse` y `npm run preview`.

### Diseño

Violeta y crema, con un ticket de papel que cambia de ánimo según lo que falta por pagar. Todo está dibujado en código (SVG y CSS), sin librerías de componentes ni de animación.

- Tema claro y oscuro con un solo juego de tokens, sin parpadeo al cargar.
- Resortes hechos con `linear()` de CSS y transiciones entre pantallas con `<ViewTransition>` de React. Con movimiento reducido, todo solo se desvanece.
- Cero violaciones de axe (WCAG 2.2 AA) en cada pantalla y hoja, áreas táctiles de 44 px y un acomodo que aguanta la letra al 200 %. El CI lo revisa todo.
- Las páginas públicas sacan 100 en las cuatro notas de Lighthouse en celular. El CI falla con menos de 90 en rendimiento o 95 en lo demás.
- Las capturas y el video de la página principal salen de la app real: `npm run captures` los vuelve a hacer.

### Cuentas y privacidad

- Se entra con Google, con un código de seis números por correo o con contraseña. La app nunca dice si un correo tiene cuenta.
- La foto se recorta a 256 px en el celular, lo que también borra el lugar donde se tomó.
- Row Level Security decide quién lee qué, y las pruebas de pgTAP lo demuestran en cada pull request. Las pruebas de navegador usan un Supabase propio y leen los códigos de su buzón.
- Los avisos push se cifran en el servidor para cada dispositivo (RFC 8291): el servicio de push del navegador no los puede leer. Solo van a los servicios de push de los navegadores.
- El panel de la plataforma solo muestra conteos: nada dice quién es una persona ni de qué Plan se trata. Cualquier otra persona que lo abra ve una página que no existe, y la base de datos le niega cada función.
- Cualquiera puede eliminar su cuenta y todos sus datos desde la app.

### Seguridad y operación

- [Auditoría de seguridad](docs/auditoria-de-seguridad.md) de todo el código antes del lanzamiento: nadie podía leer ni cambiar las cuentas de un Plan ajeno. Lo que faltaba eran topes contra abusos, que ya están en la base de datos, cada uno con su prueba.
- El navegador solo ejecuta los scripts con los que se construyó cada página. Su lista de huellas SHA-256 se escribe en la página al construirla, así que no le cuesta nada al Worker ([ADR-0004](docs/adr/0004-strict-scripts-in-static-pages.md)).
- Cada semana la base de datos se respalda, se cifra y [se recupera en una vacía](ops/backup/README.md), en un repositorio privado, para comprobar que la copia sirve.
- Producción se publica a mano y [se niega a salir](docs/produccion.md) si falta un ajuste, si apunta a la base de datos de desarrollo o si el CI de ese commit no está en verde.
- La tarea diaria mide el espacio gratis de la base de datos y de las fotos, y le avisa al autor al 80 %.

### Cómo se construye

- Cada cambio entra por un Pull Request; `main` está protegida y pide el CI en verde.
- Cada merge a `main` se despliega solo al Worker de desarrollo.
- La barra de calidad, con números: [CONSTRAINTS.md](CONSTRAINTS.md).
- Decisiones de arquitectura: [ADR-0001 (hosting)](docs/adr/0001-hosting-cloudflare-supabase.md), [ADR-0002 (dinero en centavos)](docs/adr/0002-money-in-integer-centavos.md), [ADR-0003 (RLS como frontera de seguridad)](docs/adr/0003-rls-as-security-boundary.md) y [ADR-0004 (scripts estrictos)](docs/adr/0004-strict-scripts-in-static-pages.md).

### Documentación

- [Especificación del producto](SPEC.md)
- [Sistema de diseño](DESIGN.md): colores, letras, componentes y movimiento
- Módulos, en el orden en que se construyeron: [foundation](SPEC-foundation.md), [design-system](SPEC-design-system.md), [identity](SPEC-identity.md), [plans](SPEC-plans.md), [invitations](SPEC-invitations.md), [ledger](SPEC-ledger.md), [balances](SPEC-balances.md), [receipts](SPEC-receipts.md), [insights](SPEC-insights.md), [recurring](SPEC-recurring.md), [notifications](SPEC-notifications.md), [platform-admin](SPEC-platform-admin.md), [landing](SPEC-landing.md), [launch](SPEC-launch.md) y [friends](SPEC-friends.md)
- [Guía de pruebas manuales](docs/guia-de-pruebas.md)
- [Publicar y abrir producción](docs/produccion.md)
- [Plan de implementación](tasks/plan.md)

### Licencia

Todos los derechos reservados. El código es público solo como portafolio; ver [LICENSE](LICENSE).

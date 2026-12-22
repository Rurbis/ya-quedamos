# Ya Quedamos

**Split shared expenses with friends — free, in Spanish, with AI receipt scanning.**

[![CI](https://github.com/Rurbis/ya-quedamos/actions/workflows/ci.yml/badge.svg)](https://github.com/Rurbis/ya-quedamos/actions/workflows/ci.yml)
[![Deploy](https://github.com/Rurbis/ya-quedamos/actions/workflows/deploy.yml/badge.svg)](https://github.com/Rurbis/ya-quedamos/actions/workflows/deploy.yml)

> 🚧 **Status: in development.** Modules 1 to 13 of 14 are done: `foundation` (tooling, CI/CD, hosting decision), `design-system` (tokens, accessible components, app shell), `identity` (sign-in, profile, account deletion), `plans` (Plans, members and roles), `invitations` (links to join, approved by an admin), `ledger` (expenses, four ways to split them, history and trash), `balances` (who pays whom, with the fewest payments, confirmed by whoever receives them), `receipts` (tickets read by AI and reviewed by a person, split by item), `insights` (charts of a Plan and its accounts in Excel and PDF), `recurring` (expenses that write themselves down every week, fortnight or month, with a daily Worker task), `notifications` (a bell that updates live, push notifications encrypted for each device with Web Push written in WebCrypto, and payment reminders through the app or WhatsApp) `platform-admin` (a panel for the author with the use and cost of the AI, a switch and limits for ticket scanning, alerts by email and the record of the daily task, all with counts only) and `landing` (the public page, privacy notice and terms, installing the app, and Lighthouse in CI). Sign-up is limited to a short list of invited people until launch. Everybody can see [the landing page](https://ya-quedamos-dev.rurbis.workers.dev) and try [the sample Plans](https://ya-quedamos-dev.rurbis.workers.dev/diseno/planes) and [the component catalog](https://ya-quedamos-dev.rurbis.workers.dev/diseno).

[English](#english) · [Español](#español)

---

## English

Ya Quedamos ("we're settled" in Mexican Spanish) is a free, mobile-first web app (PWA) to split expenses between people. Create a **Plan** — a trip, a shared apartment, a party — invite your friends with a link the admin approves, log expenses by hand or by scanning the receipt with AI, and see who owes whom with the fewest transfers.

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

### Features

- Plans with members, roles and invitations that require admin approval
- Five ways to split: equally, exact amounts, percentages, shares, and per receipt item
- Expenses with one or more payers, categories, history and recurring expenses
- Simplified balances and payments confirmed by the person who receives them
- AI receipt scanning (Gemini) with a mandatory human review step
- In-app and push notifications, and payment reminders (email notices wait for the custom domain)
- A panel for the author: AI use and cost, a switch and limits for scanning, and alerts by email
- Light and dark themes
- Installs on the home screen of Android, iPhone and computers

### Stack

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Supabase (Postgres + RLS, Auth, Storage, Realtime) · Cloudflare Workers via OpenNext · Gemini API · Resend · Vitest + fast-check · Playwright · GitHub Actions

### Architecture

```
Browser / PWA ─┬─► Cloudflare Workers (Next.js via OpenNext)
               │     ├─ prerendered screens, served from static assets
               │     └─ server routes only for secret keys: AI scan, push, cron, alerts
               └─► Supabase with the user's session: reads under RLS, writes via Postgres functions
```

The whole app runs on free tiers. A load test showed that server-rendering with Supabase goes over the 10 ms CPU limit of Workers Free, so screens render in the browser and the database enforces every permission. Details and numbers in [ADR-0001](docs/adr/0001-hosting-cloudflare-supabase.md).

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
npm run lighthouse          # Lighthouse on the public pages, as a phone (after npm run build)
npm run preview             # build and run in the Cloudflare Workers runtime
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

### How it is built

- Every change goes through a pull request; `main` is protected and needs green CI.
- Each merge to `main` deploys to the dev Worker automatically.
- Quality bar with numbers: [CONSTRAINTS.md](CONSTRAINTS.md).
- Architecture decisions (Spanish):
  - [ADR-0001: hosting on Cloudflare Workers and Supabase](docs/adr/0001-hosting-cloudflare-supabase.md)
  - [ADR-0002: money as integer cents](docs/adr/0002-money-in-integer-centavos.md)
  - [ADR-0003: Row Level Security as the security boundary](docs/adr/0003-rls-as-security-boundary.md)

### Roadmap

`foundation` ✅ → `design-system` ✅ → `identity` ✅ → `plans` ✅ → `invitations` ✅ → `ledger` ✅ → `balances` ✅ → `receipts` ✅ → `insights` ✅ → `recurring` ✅ → `notifications` ✅ → `platform-admin` ✅ → `landing` ✅ → `launch`

### Documentation

- [Product specification](SPEC.md) (Spanish)
- [Design system](DESIGN.md) (Spanish): colors, type, components and motion
- Modules (Spanish): [foundation](SPEC-foundation.md), [design-system](SPEC-design-system.md), [identity](SPEC-identity.md), [plans](SPEC-plans.md), [invitations](SPEC-invitations.md), [ledger](SPEC-ledger.md), [balances](SPEC-balances.md), [receipts](SPEC-receipts.md), [insights](SPEC-insights.md), [recurring](SPEC-recurring.md), [notifications](SPEC-notifications.md), [platform-admin](SPEC-platform-admin.md) and [landing](SPEC-landing.md)
- [Manual testing guide](docs/guia-de-pruebas.md) (Spanish)
- [Implementation plan](tasks/plan.md) (Spanish)

### License

All rights reserved. The source is public for portfolio purposes only; see [LICENSE](LICENSE).

---

## Español

Ya Quedamos es una web app gratuita (PWA, pensada primero para celular) para dividir gastos entre personas. Crea un **Plan** (un viaje, la casa de roomies, una fiesta), invita a tus amigos con un link que el admin aprueba, registra gastos a mano o escaneando el ticket con IA, y ve quién le debe a quién con el menor número de transferencias.

> 🚧 **Estado: en desarrollo.** Están terminados los módulos 1 a 13 de 14: `foundation` (herramientas, CI/CD y decisión de hosting), `design-system` (colores, componentes accesibles y esqueleto de la app), `identity` (entrar, perfil y eliminar la cuenta), `plans` (Planes, miembros y roles), `invitations` (links para unirse, que aprueba un admin), `ledger` (gastos, cuatro formas de dividirlos, historial y papelera), `balances` (quién le paga a quién, con los menos pagos posibles, que confirma quien recibe), `receipts` (tickets que lee la IA y revisa una persona, y división por artículo), `insights` (gráficas del Plan y sus cuentas en Excel y PDF), `recurring` (gastos que se anotan solos cada semana, quincena o mes, con una tarea diaria del Worker), `notifications` (una campanita que se actualiza sola, avisos push cifrados para cada dispositivo con Web Push hecho en WebCrypto, y recordatorios de pago por la app o por WhatsApp) `platform-admin` (un panel para el autor con el uso y el costo de la IA, un interruptor y límites para leer tickets, alertas por correo y el registro de la tarea diaria, todo con conteos) y `landing` (la página principal, el aviso de privacidad y los términos, instalar la app, y Lighthouse en el CI). Hasta el lanzamiento solo puede entrar una lista corta de personas invitadas. Cualquiera puede ver [la página principal](https://ya-quedamos-dev.rurbis.workers.dev) y probar [los Planes de ejemplo](https://ya-quedamos-dev.rurbis.workers.dev/diseno/planes) y [el catálogo de componentes](https://ya-quedamos-dev.rurbis.workers.dev/diseno).

### Funciones

- Planes con miembros, roles e invitaciones que el admin aprueba
- Cinco formas de dividir: iguales, montos exactos, porcentajes, porciones y por artículo del ticket
- Gastos con uno o varios pagadores, categorías, historial y gastos recurrentes
- Saldos simplificados y pagos que confirma quien los recibe
- Escaneo de tickets con IA (Gemini), siempre con revisión del usuario
- Avisos en la app y push, y recordatorios de pago (los avisos por correo esperan al dominio propio)
- Un panel para el autor: uso y costo de la IA, interruptor y límites para leer tickets, y alertas por correo
- Tema claro y oscuro
- Se instala en la pantalla de inicio de Android, iPhone y computadora

### Stack

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Supabase (Postgres + RLS, Auth, Storage, Realtime) · Cloudflare Workers con OpenNext · API de Gemini · Resend · Vitest + fast-check · Playwright · GitHub Actions

### Arquitectura

Todo corre en planes gratuitos. Una prueba de carga mostró que armar las pantallas en el servidor con Supabase pasa del límite de 10 ms de CPU de Workers Free. Por eso las pantallas se arman en el navegador, y la base de datos impone todos los permisos con RLS. Los detalles y los números están en [ADR-0001](docs/adr/0001-hosting-cloudflare-supabase.md).

### Cómo correrlo

Necesitas Node.js 24 y Docker (para el Supabase local).

```bash
npm ci
npx supabase start          # Postgres, Auth y Studio locales en Docker
cp .env.example .env.local  # luego pega la llave pública que muestra `npx supabase status`
npm run dev                 # http://localhost:3000
```

Revisiones: `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm test`, `npm run test:coverage`, `npm run test:e2e`, `npm run lighthouse` y `npm run preview`.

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

### Cómo se construye

- Cada cambio entra por un Pull Request; `main` está protegida y pide el CI en verde.
- Cada merge a `main` se despliega solo al Worker de desarrollo.
- La barra de calidad, con números: [CONSTRAINTS.md](CONSTRAINTS.md).
- Decisiones de arquitectura: [ADR-0001 (hosting)](docs/adr/0001-hosting-cloudflare-supabase.md), [ADR-0002 (dinero en centavos)](docs/adr/0002-money-in-integer-centavos.md) y [ADR-0003 (RLS como frontera de seguridad)](docs/adr/0003-rls-as-security-boundary.md).

### Documentación

- [Especificación del producto](SPEC.md)
- [Sistema de diseño](DESIGN.md): colores, letras, componentes y movimiento
- Módulos: [foundation](SPEC-foundation.md), [design-system](SPEC-design-system.md), [identity](SPEC-identity.md), [plans](SPEC-plans.md), [invitations](SPEC-invitations.md), [ledger](SPEC-ledger.md), [balances](SPEC-balances.md), [receipts](SPEC-receipts.md), [insights](SPEC-insights.md), [recurring](SPEC-recurring.md), [notifications](SPEC-notifications.md), [platform-admin](SPEC-platform-admin.md) y [landing](SPEC-landing.md)
- [Guía de pruebas manuales](docs/guia-de-pruebas.md)
- [Plan de implementación](tasks/plan.md)

### Licencia

Todos los derechos reservados. El código es público solo como portafolio; ver [LICENSE](LICENSE).

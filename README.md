# Ya Quedamos

**Split shared expenses with friends — free, in Spanish, with AI receipt scanning.**

[![CI](https://github.com/Rurbis/ya-quedamos/actions/workflows/ci.yml/badge.svg)](https://github.com/Rurbis/ya-quedamos/actions/workflows/ci.yml)
[![Deploy](https://github.com/Rurbis/ya-quedamos/actions/workflows/deploy.yml/badge.svg)](https://github.com/Rurbis/ya-quedamos/actions/workflows/deploy.yml)

> 🚧 **Status: in development.** Module 1 of 14 (`foundation`: tooling, CI/CD, hosting decision) is done. The dev build at **https://ya-quedamos-dev.rurbis.workers.dev** is still a placeholder page.

[English](#english) · [Español](#español)

---

## English

Ya Quedamos ("we're settled" in Mexican Spanish) is a free, mobile-first web app (PWA) to split expenses between people. Create a **Plan** — a trip, a shared apartment, a party — invite your friends with a link the admin approves, log expenses by hand or by scanning the receipt with AI, and see who owes whom with the fewest transfers.

### Planned features

- Plans with members, roles and invitations that require admin approval
- Five ways to split: equally, exact amounts, percentages, shares, and per receipt item
- Expenses with one or more payers, categories, history and recurring expenses
- Simplified balances and payments confirmed by the person who receives them
- AI receipt scanning (Gemini) with a mandatory human review step
- In-app, email and push notifications
- Light and dark themes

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
npm run test:e2e            # Playwright, desktop and mobile
npm run preview             # build and run in the Cloudflare Workers runtime
```

### How it is built

- Every change goes through a pull request; `main` is protected and needs green CI.
- Each merge to `main` deploys to the dev Worker automatically.
- Quality bar with numbers: [CONSTRAINTS.md](CONSTRAINTS.md).
- Architecture decisions (Spanish):
  - [ADR-0001: hosting on Cloudflare Workers and Supabase](docs/adr/0001-hosting-cloudflare-supabase.md)
  - [ADR-0002: money as integer cents](docs/adr/0002-money-in-integer-centavos.md)
  - [ADR-0003: Row Level Security as the security boundary](docs/adr/0003-rls-as-security-boundary.md)

### Roadmap

`foundation` ✅ → `design-system` → `identity` → `plans` → `invitations` → `ledger` → `balances` → `receipts` → `insights` → `recurring` → `notifications` → `platform-admin` → `landing` → `launch`

### Documentation

- [Product specification](SPEC.md) (Spanish)
- [Module 1: foundation](SPEC-foundation.md) (Spanish)
- [Implementation plan](tasks/plan.md) (Spanish)

### License

All rights reserved. The source is public for portfolio purposes only; see [LICENSE](LICENSE).

---

## Español

Ya Quedamos es una web app gratuita (PWA, pensada primero para celular) para dividir gastos entre personas. Crea un **Plan** (un viaje, la casa de roomies, una fiesta), invita a tus amigos con un link que el admin aprueba, registra gastos a mano o escaneando el ticket con IA, y ve quién le debe a quién con el menor número de transferencias.

> 🚧 **Estado: en desarrollo.** Está terminado el módulo 1 de 14 (`foundation`: herramientas, CI/CD y decisión de hosting). La versión de desarrollo en **https://ya-quedamos-dev.rurbis.workers.dev** todavía es una página provisional.

### Funciones planeadas

- Planes con miembros, roles e invitaciones que el admin aprueba
- Cinco formas de dividir: iguales, montos exactos, porcentajes, porciones y por artículo del ticket
- Gastos con uno o varios pagadores, categorías, historial y gastos recurrentes
- Saldos simplificados y pagos que confirma quien los recibe
- Escaneo de tickets con IA (Gemini), siempre con revisión del usuario
- Notificaciones en la app, por correo y push
- Tema claro y oscuro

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

Revisiones: `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm test`, `npm run test:coverage`, `npm run test:e2e` y `npm run preview`.

### Cómo se construye

- Cada cambio entra por un Pull Request; `main` está protegida y pide el CI en verde.
- Cada merge a `main` se despliega solo al Worker de desarrollo.
- La barra de calidad, con números: [CONSTRAINTS.md](CONSTRAINTS.md).
- Decisiones de arquitectura: [ADR-0001 (hosting)](docs/adr/0001-hosting-cloudflare-supabase.md), [ADR-0002 (dinero en centavos)](docs/adr/0002-money-in-integer-centavos.md) y [ADR-0003 (RLS como frontera de seguridad)](docs/adr/0003-rls-as-security-boundary.md).

### Documentación

- [Especificación del producto](SPEC.md)
- [Módulo 1: foundation](SPEC-foundation.md)
- [Plan de implementación](tasks/plan.md)

### Licencia

Todos los derechos reservados. El código es público solo como portafolio; ver [LICENSE](LICENSE).

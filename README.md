# Ya Quedamos

**Split shared expenses with friends — free, in Spanish, with AI receipt scanning.**

> 🚧 **Status: in development.** The project is being built module by module. Nothing is deployed yet.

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

### Planned stack

Next.js · TypeScript · Tailwind CSS · Supabase (Postgres, Auth, Storage, Realtime) · Cloudflare Workers (OpenNext) · Gemini API · Resend · Vitest · Playwright · GitHub Actions

### Documentation

- [Product specification](SPEC.md) (Spanish)
- [Current module: foundation](SPEC-foundation.md) (Spanish)
- [Implementation plan](tasks/plan.md) (Spanish)

### License

All rights reserved. The source is public for portfolio purposes only; see [LICENSE](LICENSE).

---

## Español

Ya Quedamos es una web app gratuita (PWA, pensada primero para celular) para dividir gastos entre personas. Crea un **Plan** (un viaje, la casa de roomies, una fiesta), invita a tus amigos con un link que el admin aprueba, registra gastos a mano o escaneando el ticket con IA, y ve quién le debe a quién con el menor número de transferencias.

### Funciones planeadas

- Planes con miembros, roles e invitaciones que el admin aprueba
- Cinco formas de dividir: iguales, montos exactos, porcentajes, porciones y por artículo del ticket
- Gastos con uno o varios pagadores, categorías, historial y gastos recurrentes
- Saldos simplificados y pagos que confirma quien los recibe
- Escaneo de tickets con IA (Gemini), siempre con revisión del usuario
- Notificaciones en la app, por correo y push
- Tema claro y oscuro

### Documentación

- [Especificación del producto](SPEC.md)
- [Módulo actual: foundation](SPEC-foundation.md)
- [Plan de implementación](tasks/plan.md)

### Licencia

Todos los derechos reservados. El código es público solo como portafolio; ver [LICENSE](LICENSE).

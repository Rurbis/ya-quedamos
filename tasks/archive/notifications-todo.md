# Tareas: módulo `notifications`

> Plan: [notifications-plan.md](notifications-plan.md) · Especificación: [SPEC-notifications.md](../../SPEC-notifications.md) · Módulo anterior: [recurring-todo.md](recurring-todo.md)

- [x] **Tarea 1: base de datos**
  - Aceptación: tablas, triggers, preferencias, recordatorios y push pendientes; criterios 1, 3 y 5 en pgTAP.
  - Verificar: `npx supabase test db`.
- [x] **Tarea 2: la campanita y Avisos**
  - Aceptación: cuenta sin leer en la barra, lista, leídos y Realtime; criterio 2.
  - Verificar: `npx playwright test notifications`.
- [x] **Tarea 3: preferencias en Ajustes**
  - Aceptación: cuatro grupos por canal; criterio 3 de punta a punta.
  - Verificar: `npx playwright test notifications`.
- [x] **Tarea 4: recordar en Saldos**
  - Aceptación: "Recordar" y "Por WhatsApp"; criterio 5 de punta a punta.
  - Verificar: `npx playwright test notifications`.
- [x] **Tarea 5: cifrado y firma del push**
  - Aceptación: RFC 8291 con sus vectores y VAPID que se verifica; `npm run vapid`.
  - Verificar: `npm test`.
- [x] **Tarea 6: push de punta a punta**
  - Aceptación: service worker, activar en Ajustes, `/api/push`, la tarea diaria; criterios 4 y 6.
  - Verificar: `npx playwright test notifications` con un servicio de push de mentira.
- [x] **Tarea 7: cierre**
  - Aceptación: guía de pruebas, README, SPEC, CONSTRAINTS, Realtime en CI, migración en Supabase, Worker medido.

### Checkpoint final
- [x] Se cumplen los criterios 1 a 8 de SPEC-notifications §9.
- [ ] El autor sigue la guía de pruebas y lo aprueba (pendiente para su regreso).

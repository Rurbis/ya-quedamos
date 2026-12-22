# Tareas: módulo `platform-admin`

> Plan: [plan.md](platform-admin-plan.md) · Especificación: [SPEC-platform-admin.md](../../SPEC-platform-admin.md) · Módulo anterior: [archive/notifications-todo.md](notifications-todo.md)

- [x] **Tarea 1: base de datos**
  - Aceptación: autor, panel, interruptor, límites, alertas, correo una vez cada 24 horas y corridas de la tarea diaria; criterios 1 a 5 en pgTAP.
  - Verificar: `npx supabase test db`.
- [x] **Tarea 2: el panel**
  - Aceptación: `/admin` con todos los números, la gráfica compartida, la fila en Ajustes y "no existe" para los demás; criterios 1, 2 y 6.
  - Verificar: `npx playwright test platform-admin accessibility insights`.
- [x] **Tarea 3: los controles**
  - Aceptación: interruptor, límites, reanudar y cerrar alertas, en el proyecto que corre al final; criterio 3 de punta a punta.
  - Verificar: `npx playwright test --project platform`.
- [x] **Tarea 4: correo al autor y la tarea diaria**
  - Aceptación: el correo sale por la ruta de escaneo y la tarea diaria, se regresa si falla, y cada corrida queda registrada; criterios 4 y 5.
  - Verificar: `npm test`.
- [x] **Tarea 5: cierre**
  - Aceptación: guía de pruebas, README, SPEC, CONSTRAINTS, migración en Supabase, el autor dado de alta, variables del despliegue y el Worker medido.
  - Hecho: migración en `ya-quedamos-dev`, `SITE_URL` en el despliegue, Worker de 6,194.3 KiB (9.5 %) y la tarea diaria probada en workerd.
  - Pendiente del autor: darse de alta (guía 15.1) y la llave de Resend (15.18 y 15.19).

### Checkpoint final
- [x] Se cumplen los criterios 1 a 7 de SPEC-platform-admin §9. El CI de este PR confirma el 7.
- [ ] El autor sigue la guía de pruebas y lo aprueba (pendiente para su regreso).

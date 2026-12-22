# Tareas: módulo `recurring`

> Plan: [plan.md](plan.md) · Especificación: [SPEC-recurring.md](../SPEC-recurring.md) · Módulo anterior: [archive/insights-todo.md](archive/insights-todo.md)

- [ ] **Tarea 1: base de datos**
  - Aceptación: tabla, `recurring_id`, funciones y `run_daily_tasks()`; criterios 1, 2, 4, 5 y 6 en pgTAP.
  - Verificar: `npx supabase test db`.
- [ ] **Tarea 2: fechas en TypeScript**
  - Aceptación: las mismas fechas que la base de datos, con los mismos casos.
  - Verificar: `npm test`.
- [ ] **Tarea 3: crear desde el formulario**
  - Aceptación: "¿Se repite?" en Nuevo gasto; el gasto queda como el primero.
  - Verificar: `npx playwright test recurring`.
- [ ] **Tarea 4: Ajustes, editar y el historial**
  - Aceptación: lista, pausar, reanudar, eliminar y editar; criterio 3 y 7.
  - Verificar: `npx playwright test recurring`.
- [ ] **Tarea 5: la tarea diaria del Worker**
  - Aceptación: `scheduled()` a las 12:00 UTC; anota y borra fotos contra el Supabase local; criterio 8.
  - Verificar: `npm test` y `/cdn-cgi/local/scheduled` en el Worker local.
- [ ] **Tarea 6: cierre**
  - Aceptación: guía de pruebas, README, SPEC y CONSTRAINTS al día; migración en el proyecto de Supabase; Worker medido.

### Checkpoint final
- [ ] Se cumplen los criterios 1 a 8 de SPEC-recurring §9.
- [ ] El autor sigue la guía de pruebas y lo aprueba (pendiente para su regreso).

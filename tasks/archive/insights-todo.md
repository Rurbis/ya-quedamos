# Tareas: módulo `insights`

> Plan: [insights-plan.md](insights-plan.md) · Especificación: [SPEC-insights.md](../../SPEC-insights.md) · Módulo anterior: [receipts-todo.md](receipts-todo.md)

- [x] **Tarea 1: cuentas de las gráficas**
  - Aceptación: criterio 1 con propiedades; periodos y cubetas de día, semana y mes.
  - Verificar: `npm test`.
- [x] **Tarea 2: pantalla de gráficas**
  - Aceptación: criterios 2 y 7; acceso desde el Plan; estados vacío, cargando y error.
  - Verificar: `npx playwright test insights`.
- [x] **Tarea 3: reporte y Excel**
  - Aceptación: criterios 3 y 5; texto como texto; abre en Microsoft Excel.
  - Verificar: `npm test`.
- [x] **Tarea 4: PDF**
  - Aceptación: criterios 4 y 5; letras limpias; varias páginas.
  - Verificar: `npm test` y mirar el PDF como imagen.
- [x] **Tarea 5: descargar y compartir**
  - Aceptación: criterios 6 y 8; botones en la pantalla y en Ajustes del Plan.
  - Verificar: `npx playwright test insights`.
- [x] **Tarea 6: cierre**
  - Aceptación: guía de pruebas, README, SPEC y CONSTRAINTS al día; Worker medido.

### Checkpoint final
- [x] Se cumplen los criterios 1 a 8 de SPEC-insights §8.
- [ ] El autor sigue la guía de pruebas y lo aprueba (pendiente para su regreso).

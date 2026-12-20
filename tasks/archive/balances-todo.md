# Tareas: módulo `balances`

> Plan: [plan.md](balances-plan.md) · Especificación: [SPEC-balances.md](../../SPEC-balances.md) · Módulo anterior: [archive/ledger-todo.md](ledger-todo.md)

- [x] **Tarea 1: tabla, saldos y funciones**
  - Aceptación: criterios 2, 3, 5 y 6, con pruebas de lo permitido y lo prohibido.
  - Verificar: `npx supabase test db`.
- [x] **Tarea 2: lógica en el navegador**
  - Aceptación: criterio 4; leer pagos, decidir quién confirma, proponer el monto y ponerlo en palabras, todo con pruebas.
  - Verificar: `npm test`.
- [x] **Tarea 3: pestaña "Saldos" y detalle por persona**
  - Aceptación: quién le paga a quién, cómo va cada quien y los pagos, con su detalle.
- [x] **Tarea 4: registrar, confirmar, rechazar y cancelar**
  - Aceptación: criterios 1 y 2 en la pantalla, con dos cuentas.
  - Verificar: `npx playwright test balances`.
- [x] **Tarea 5: celebración y archivar**
  - Aceptación: criterio 7.
- [x] **Tarea 6: cierre**
  - Aceptación: criterio 8, migración publicada, guía de pruebas, README y SPEC al día.

### Checkpoint final
- [x] Se cumplen los criterios 1 a 8 de SPEC-balances §7.
- [ ] Criterio 9: el autor sigue la guía de pruebas y lo aprueba (pendiente para su regreso).

# Tareas: módulo `launch`

> Plan: [plan.md](plan.md) · Especificación: [SPEC-launch.md](../SPEC-launch.md) · Módulo anterior: [archive/landing-todo.md](archive/landing-todo.md)

- [x] **Tarea 1: auditoría de seguridad y topes**
  - Aceptación: `docs/auditoria-de-seguridad.md` con lo revisado, lo encontrado y lo que se acepta; criterio 1.
  - Verificar: `npx supabase test db`.
- [x] **Tarea 2: scripts estrictos**
  - Aceptación: cada página lleva la lista de sus scripts y ninguna pantalla se rompe; criterio 2 y ADR-0004.
  - Verificar: `npm test` y `npx playwright test security`.
- [x] **Tarea 3: publicar en producción**
  - Aceptación: el flujo aplica las migraciones y se niega a publicar si falta algo; criterio 4.
  - Verificar: `npx wrangler deploy --dry-run` en los dos entornos y las comprobaciones con ajustes incompletos.
- [x] **Tarea 4: respaldo semanal cifrado**
  - Aceptación: el flujo, las instrucciones, una recuperación real y el aviso de privacidad; criterio 3.
  - Verificar: respaldar la base local, recuperarla en una vacía y comparar.
- [x] **Tarea 5: medir**
  - Aceptación: CPU del Worker, costo de los push y tamaño, anotados en ADR-0001, en SPEC §7 y §8 y en CONSTRAINTS; criterio 5. Con las llaves puestas se mide cuando el autor las tenga.
- [x] **Tarea 6: README, guía y cierre**
  - Aceptación: README en los dos idiomas, la sección 17 de la guía y las especificaciones al día; criterios 6, 7 y 8.

### Checkpoint final
- [x] Se cumplen los criterios 1 a 8 de SPEC-launch §6 (el 5, con la nota que ahí se explica).
- [ ] El autor sigue la guía de pruebas y lo aprueba (pendiente para su regreso).

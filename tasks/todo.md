# Tareas: módulo `receipts`

> Plan: [plan.md](plan.md) · Especificación: [SPEC-receipts.md](../SPEC-receipts.md) · Módulo anterior: [archive/balances-todo.md](archive/balances-todo.md)

- [ ] **Tarea 1: base de datos**
  - Aceptación: criterios 4 y 5; artículos, foto, límites y alertas con pruebas de lo permitido y lo prohibido.
  - Verificar: `npx supabase test db`.
- [ ] **Tarea 2: reparto y lectura en el navegador**
  - Aceptación: repartir por artículo igual que la base de datos, leer la respuesta de la IA y decir qué conviene revisar.
  - Verificar: `npm test`.
- [ ] **Tarea 3: ruta del Worker y adaptador de Gemini**
  - Aceptación: criterio 6 en la ruta; cada error de Gemini termina en uno de los casos conocidos.
  - Verificar: `npm test`.
- [ ] **Tarea 4: dividir por artículo en la pantalla**
  - Aceptación: criterio 4 en la pantalla, con artículos escritos a mano.
- [ ] **Tarea 5: foto del ticket en el gasto**
  - Aceptación: agregar, ver y quitar; el historial lo cuenta.
- [ ] **Tarea 6: escanear**
  - Aceptación: criterios 1, 2, 3 y 6.
  - Verificar: `npx playwright test receipts`.
- [ ] **Tarea 7: medición y cierre**
  - Aceptación: criterios 7 y 8, `npm run eval:receipts`, migración publicada, guía de pruebas, README y SPEC al día.

### Checkpoint final
- [ ] Se cumplen los criterios 1 a 8 de SPEC-receipts §8.
- [ ] Criterio 9: el autor pone las llaves, junta tickets reales y se mide (pendiente para su regreso).
- [ ] El autor sigue la guía de pruebas y lo aprueba (pendiente para su regreso).

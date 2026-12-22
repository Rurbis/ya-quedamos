# Plan de implementación: módulo `recurring`

> Especificación: [SPEC-recurring.md](../SPEC-recurring.md) · Lista de tareas: [todo.md](todo.md) · Módulo anterior: [archive/insights-plan.md](archive/insights-plan.md)

## Decisiones de arquitectura

- **La base de datos anota.** `run_daily_tasks()` hace todo en una transacción por gasto recurrente: anota, avanza la fecha y escribe el historial. Si corre dos veces, la segunda ya no encuentra nada que toque.
- **Las mismas reglas que un gasto.** Anotar uno usa `write_expense_parts`, igual que una persona. Al editar, se prueba contra esas reglas sin guardar nada.
- **El Worker solo despierta a la base de datos.** `scheduled()` llama a la función con la llave secreta y borra las fotos que le devuelve. Habla por HTTP, sin librerías, por los 10 ms de CPU.
- **Un archivo propio envuelve al Worker de OpenNext** (`worker.js`), como dice su guía. Es JavaScript porque `.open-next/worker.js` solo existe después de compilar; lo que hace la tarea vive en TypeScript, con pruebas.
- **Las fechas, en los dos lados.** La base de datos decide; el navegador muestra la siguiente antes de guardar. Los mismos casos de prueba en SQL y en TypeScript.

## Orden

```
1 base de datos ─► 2 fechas en TS ─► 3 crear desde el formulario ─► 4 Ajustes y editar ─► 5 tarea diaria ─► 6 cierre
```

## Riesgos

| Riesgo | Qué se hace |
|---|---|
| Que se anote dos veces | Bloqueo por gasto recurrente y fecha que avanza en la misma transacción; prueba que corre la tarea dos veces |
| Que alguien que ya no está pague | Se pausa solo con el motivo; prueba con un miembro que salió |
| La tarea no corre un día | Se pone al día con un tope de 12 por gasto en cada vuelta |
| La llave secreta todavía no está en Cloudflare | La tarea deja un error en los registros y no hace nada; queda en la guía de pruebas |
| `scheduled()` pasa de 10 ms de CPU | Solo dos llamadas HTTP y nada de Next.js; se mide en el Worker local |
| Cambiar `create_expense` otra vez | Las pruebas de `ledger` y `receipts` lo cubren; se corren todas |

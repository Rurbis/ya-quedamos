# Plan de implementación: módulo `balances`

> Especificación: [SPEC-balances.md](../../SPEC-balances.md) · Lista de tareas: [todo.md](balances-todo.md) · Módulo anterior: [archive/ledger-plan.md](ledger-plan.md)

## Decisiones de arquitectura

- **Los saldos se calculan, no se guardan.** `private.member_balances` ya suma los gastos; ahora también los pagos confirmados. No hay un número que se pueda desfasar.
- **Quién le paga a quién se calcula en el navegador.** `settleUp` ya existe, es puro y está probado con propiedades. La base de datos solo necesita los saldos.
- **El detalle de una persona sale de una función de lectura** que respeta los permisos por renglón de quien pregunta, en lugar de bajar todos los gastos del Plan.
- **Los pagos por confirmar viajan con el Plan.** Así la tarjeta, el aviso y la pestaña dicen lo mismo sin otra petición.

## Orden

```
1 base de datos ─► 2 lógica en el navegador ─► 3 pestaña "Saldos" ─► 4 registrar y responder ─► 5 celebración y archivar ─► 6 cierre
```

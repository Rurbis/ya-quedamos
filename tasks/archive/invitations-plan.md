# Plan de implementación: módulo `invitations`

> Especificación: [SPEC-invitations.md](../../SPEC-invitations.md) · Lista de tareas: [invitations-todo.md](invitations-todo.md) · Módulo anterior: [plans-plan.md](plans-plan.md)

## Decisiones de arquitectura

- **Tablas cerradas.** Ni siquiera los miembros leen `plan_invites` o `join_requests`: las funciones devuelven solo lo que cada quien debe ver.
- **Un link equivocado no da error, da cero filas.** Un error desharía la transacción y con ella la cuenta de intentos.
- **Las solicitudes viajan con `my_plans`.** Así el aviso para los admins sale en la lista y en el Plan sin otra petición.
- **Una página para todos los links**, igual que con los Planes: `/unirse/<clave>` se reescribe a una página estática.

## Orden

```
1 base de datos ─► 2 datos en el navegador ─► 3 invitar ─► 4 unirse ─► 5 aceptar ─► 6 cierre
```

# Plan de implementación: módulo `plans`

> Especificación: [SPEC-plans.md](../../SPEC-plans.md) · Lista de tareas: [todo.md](plans-todo.md) · Módulo anterior: [archive/identity-plan.md](identity-plan.md)

## Decisiones de arquitectura

- **Escribir solo con funciones.** `plans`, `plan_members` y `activity_log` no dan permiso de escritura a nadie. Una función privada (`private.enter_plan`) revisa quién llama y bloquea el Plan; las demás empiezan por ella.
- **Nombre y foto copiados** a `plan_members` con un disparador en `profiles`. El perfil sigue siendo solo de su dueño.
- **Saldos detrás de una función** (`private.member_balances`). Aquí devuelve cero; `ledger` y `balances` la reemplazan sin tocar lo demás.
- **Una página para todos los Planes.** `next.config.ts` reescribe `/planes/<uuid>/…` a la página estática `/planes/plan/…`, y la pantalla lee el identificador de la dirección. Así la entrega la caché de archivos y no gasta CPU del Worker.
- **Caché en memoria** (`src/lib/data/`): al volver a una pantalla se ve lo último que se cargó mientras se actualiza. Se vacía al cerrar sesión.

## Orden

```
1 base de datos ─► 2 datos en el navegador ─► 3 lista y crear ─► 4 el Plan ─► 5 ajustes ─► 6 cierre
```

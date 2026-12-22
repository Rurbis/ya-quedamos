# SPEC-recurring: gastos recurrentes

> **Estado:** escrita el 21 de diciembre de 2026. Las decisiones marcadas con ◆ las tomó Claude y se pueden cambiar · **Plan:** [tasks/plan.md](tasks/plan.md) · **Módulo:** 10 de 14 (`recurring`) · **Depende de:** `ledger`
> Especificación general: [SPEC.md](SPEC.md) §4.8 · Decisiones que aplica: [ADR-0001](docs/adr/0001-hosting-cloudflare-supabase.md), [ADR-0002](docs/adr/0002-money-in-integer-centavos.md) y [ADR-0003](docs/adr/0003-rls-as-security-boundary.md) · Estilo: [DESIGN.md](DESIGN.md)

## 1. Objetivo

Que la renta, el internet o la cuota del gimnasio se anoten solos cada vez que toca, divididos como siempre, sin que nadie se tenga que acordar. Y que la misma tarea diaria mantenga la base de datos despierta y limpia.

## 2. Alcance

**Incluye:**
- Hacer que un gasto se repita cada semana, cada quincena o cada mes, al agregarlo.
- Que se anote solo a las 06:00 del día que toca, con una tarea diaria del Worker (Cron Trigger de Cloudflare).
- Ver, editar, pausar, reanudar y eliminar los gastos recurrentes de un Plan.
- Pausarlos solos cuando ya no se pueden anotar, y decir por qué.
- En la misma tarea: borrar las fotos de tickets que ya no son de ningún gasto, y mantener activo Supabase.

**No incluye:**
- Avisos con campanita, push o correo: llegan con `notifications`. Mientras, cada gasto anotado solo queda en el historial del Plan.
- Repeticiones a la medida ("cada 3 días", "el primer lunes del mes").
- Una fecha en que deje de repetirse: se pausa o se elimina.
- Gastos recurrentes con foto de ticket.

## 3. Decisiones del módulo

| Tema | Decisión |
|---|---|
| Qué se repite | Todo lo del gasto: monto, concepto, categoría, quién pagó, cómo se divide (también por artículo) y la nota. La foto y la fecha no |
| Cómo se crea | Al agregar un gasto, en la fila "No se repite". El gasto que se guarda es el primero ◆. Un gasto que ya existe no se vuelve recurrente |
| Cada semana | El mismo día de la semana que la fecha del gasto |
| Cada quincena | Los días 15 y último de cada mes ◆, como se paga en México |
| Cada mes | El mismo día del mes. Si un mes no lo tiene (29, 30 o 31), el último día de ese mes |
| A qué hora | A las 06:00, hora del centro de México (12:00 UTC: México no cambia de horario desde 2022). El gasto lleva la fecha que le tocaba |
| La siguiente | La primera fecha que toca después de hoy. Al crearlo o reanudarlo no se anotan solas las de antes ◆ |
| Si la tarea no corrió | Al día siguiente anota las que faltaron, cada una con su fecha, hasta 12 por gasto en cada vuelta |
| Quién crea | Cualquier miembro de un Plan activo, igual que un gasto |
| Quién cambia | Quien lo creó o un admin: editar, pausar, reanudar y eliminar. Todos los miembros los ven |
| Editar | Cambia los que siguen, nunca los que ya se anotaron. Lo ya anotado se edita como cualquier gasto. Se puede cambiar la fecha de la siguiente vez, que pasa a marcar el día |
| Pausar | No se anota mientras esté en pausa. Al reanudar, la siguiente es la primera fecha después de hoy |
| Eliminar | Deja de repetirse. Los gastos que ya se anotaron se quedan |
| Se pausa solo | Si alguien que paga o participa ya no está en el Plan, o si el Plan se archivó. Queda el motivo a la vista y en el historial; nada se le cobra a quien ya no está |
| Quién lo agregó | Quien creó el gasto recurrente. El historial dice que se anotó solo |
| Cuántos | Hasta 20 por Plan ◆ |
| Fotos sueltas | Las que no son de ningún gasto (tampoco de uno en la papelera) y tienen más de un día se borran ◆: son fotos que se subieron y no se guardaron, o de un Plan eliminado |

## 4. Pantallas

| Dónde | Qué tiene |
|---|---|
| Nuevo gasto | La fila "No se repite", que abre "¿Se repite?": No se repite, Cada semana, Cada quincena o Cada mes, y cuándo se anota la siguiente |
| Detalle de un gasto recurrente | "Se repite cada mes", que lleva a sus ajustes |
| `/planes/<id>/ajustes` | La sección "Gastos recurrentes" (`#recurrentes`): cada uno con su monto, cada cuándo y la siguiente fecha, o el motivo de la pausa. Al tocarlo se abre con Editar, Pausar o Reanudar y Eliminar |
| Editar un gasto recurrente | El mismo formulario del gasto, con "Siguiente vez" en lugar de "Fecha", sin foto |
| Actividad | Creó, cambió, pausó, reanudó o eliminó un gasto recurrente; "se anotó solo" y "se pausó solo, porque…" |

Sin gastos recurrentes, la sección explica cómo hacer uno. Quien no puede cambiarlo ve todo, sin los botones, y por qué.

## 5. Datos

`recurring_expenses` lleva lo mismo que un gasto, con las mismas reglas, en columnas en lugar del `template` jsonb del borrador de SPEC §9, para que la base de datos revise el concepto y el monto:

| Campo | Qué es |
|---|---|
| `id`, `plan_id`, `created_by_member_id`, `version`, `created_at`, `updated_at` | Como en `expenses` |
| `description`, `amount_minor`, `category`, `notes`, `split_method` | Como en `expenses` |
| `payers`, `split`, `items` | Lo mismo que recibe `create_expense` (jsonb) |
| `frequency` | `weekly`, `fortnightly` o `monthly` |
| `anchor_on` | La fecha que marca el día: el de la semana o el del mes |
| `next_on` | La siguiente fecha que toca |
| `paused_at`, `pause_reason` | `paused` (alguien la pausó), `member_gone`, `plan_archived` o `failed` (otro error, que queda en los registros) |

`expenses` gana `recurring_id`: de qué gasto recurrente salió. Si este se elimina, queda vacío.

**Funciones (RPC):**
- `create_expense(..., repeats)`: con `repeats`, guarda también el gasto recurrente, copiado del gasto que acaba de guardar.
- `update_recurring_expense`, `pause_recurring_expense`, `resume_recurring_expense` y `delete_recurring_expense`: quien lo creó o un admin. Al editar se prueba el gasto contra las mismas reglas que uno normal, sin guardarlo.
- `run_daily_tasks()`: solo con la llave secreta. Anota lo que toca, pausa lo que ya no se puede anotar y devuelve las fotos sueltas.

Las fechas que tocan se calculan igual en la base de datos y en el navegador, con los mismos casos de prueba en los dos lados.

## 6. La tarea diaria

```
Cron Trigger (12:00 UTC) ─► Worker scheduled() ─► run_daily_tasks() con la llave secreta
                                                └─► Storage: borra las fotos sueltas
```

- El Worker de OpenNext gana un `scheduled()` en un archivo propio que envuelve al de OpenNext; las pantallas no cambian.
- Habla con Supabase por HTTP, sin su librería, como la lectura de tickets: el plan gratis da 10 ms de CPU.
- Necesita `SUPABASE_SECRET_KEY`, la misma llave de la lectura de tickets (guía de pruebas 11.3 y 11.4), y `SUPABASE_URL`, que el despliegue pone. Sin la llave, la tarea solo deja un error en los registros y no hace nada.
- Cada llamada a Supabase cuenta como actividad, así que el proyecto no se pausa por 7 días sin uso.
- Los registros solo llevan cuántos gastos se anotaron, cuántos se pausaron y cuántas fotos se borraron.

## 7. Seguridad

- Solo los miembros del Plan ven sus gastos recurrentes; solo quien lo creó o un admin lo cambia (ADR-0003). Lo revisa la base de datos.
- `run_daily_tasks()` no la puede llamar nadie con sesión: solo el rol de servicio, que solo tiene el Worker.
- Una foto que es de un gasto, aunque esté en la papelera, nunca se borra.
- Al anotarse, el gasto pasa por las mismas reglas que uno que escribe una persona: nadie de fuera del Plan, todo suma el total.

## 8. Cómo se prueba

| Qué | Cómo |
|---|---|
| Reglas, permisos y la tarea diaria | pgTAP (`supabase/tests/recurring.test.sql`): anotar una sola vez aunque corra dos veces, ponerse al día, pausarse solo, fotos sueltas, quién puede qué |
| Fechas que tocan | Vitest y pgTAP con los mismos casos: fin de mes, años bisiestos, quincenas |
| Lo que hace el Worker | Vitest con un Supabase de mentira; a mano, `scheduled()` en el Worker local con `--test-scheduled` |
| De punta a punta | Playwright: crearlo desde el formulario, verlo en Ajustes, correr la tarea diaria contra el Supabase local y ver el gasto anotado; editar, pausar, reanudar y eliminar |
| Accesibilidad | axe en claro y oscuro, texto al 200 % y 360 px |
| En el celular | [Guía de pruebas](docs/guia-de-pruebas.md), sección 13 |

## 9. Criterios de aceptación

1. Cada gasto recurrente se anota una sola vez por fecha que toca, con esa fecha, aunque la tarea corra dos veces.
2. Cada mes del 29 al 31 cae en el último día de los meses cortos; cada quincena, el 15 y el último día.
3. Editar cambia los que siguen y nunca los que ya se anotaron.
4. Solo quien lo creó o un admin lo cambia; nadie de otro Plan lo ve; solo el Worker corre la tarea diaria.
5. Si alguien ya no está o el Plan se archivó, se pausa solo, dice por qué y no se anota nada.
6. Se borran las fotos sueltas de más de un día, y nunca la de un gasto.
7. 0 violaciones de axe en claro y oscuro, y todo se lee con texto al 200 % en 360 px.
8. CI en verde, el Worker sigue debajo del 80 % de su límite y la tarea queda programada a las 06:00 del centro de México.

## 10. Fuentes

Consultadas el 21 de diciembre de 2026.

- Cron Triggers: https://developers.cloudflare.com/workers/configuration/cron-triggers/
- Worker propio con OpenNext: https://opennext.js.org/cloudflare/howtos/custom-worker
- Storage de Supabase, borrar archivos: https://supabase.com/docs/reference/javascript/storage-from-remove
- Horario de México sin cambio desde 2022: Ley de los Husos Horarios en los Estados Unidos Mexicanos (DOF, 28 de octubre de 2022)

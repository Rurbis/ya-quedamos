# SPEC-ledger: gastos e historial

> **Estado:** escrita el 19 de diciembre de 2026. Las decisiones marcadas con ◆ las tomó Claude y se pueden cambiar · **Plan:** [tasks/plan.md](tasks/plan.md) · **Módulo:** 6 de 14 (`ledger`) · **Depende de:** `plans`, `invitations`
> Especificación general: [SPEC.md](SPEC.md) §4.4 y §5 · Decisiones que aplica: [ADR-0001](docs/adr/0001-hosting-cloudflare-supabase.md), [ADR-0002](docs/adr/0002-money-in-integer-centavos.md) y [ADR-0003](docs/adr/0003-rls-as-security-boundary.md) · Estilo: [DESIGN.md](DESIGN.md)

## 1. Objetivo

Anotar un gasto en la mesa, con una mano, en menos de 15 segundos: monto, en qué se fue y guardar. Y que nadie dude de las cuentas: siempre suman, y todo cambio queda a la vista de todos.

## 2. Alcance

**Incluye:**
- Agregar, ver, editar y eliminar gastos, con uno o varios pagadores y cuatro formas de dividir.
- El saldo real de cada quien en "Tus Planes" y en el Plan, calculado con los gastos.
- El historial de actividad del Plan y la papelera, de donde un admin restaura.
- Agregar un gasto desde "Tus Planes" con el botón "+".

**No incluye:**
- Registrar y confirmar pagos, y quién le paga a quién: `balances`.
- La foto del ticket ◆: llega con `receipts`, que ya necesita el lugar privado para guardarla y la cámara. Así se hace una sola vez.
- Dividir por artículo: `receipts`.
- Avisar a los demás de un gasto nuevo: `notifications`.

## 3. Decisiones del módulo

| Tema | Decisión |
|---|---|
| Lo mínimo | Solo el monto es obligatorio. Sin descripción, el gasto se llama como su categoría ◆ |
| Al abrir | Pagaste tú, entre todos los del Plan, en partes iguales y hoy. Cambiar cualquiera de esas cosas es un toque. Quien entra al Plan mientras la hoja está a medias también participa, salvo que ya hayas elegido entre quiénes ◆. Si la app se quedó abierta desde ayer y no habías escrito nada, la fecha es la de hoy ◆ |
| Categoría | Se sugiere al escribir ("uber" → Transporte), con una lista de palabras en la propia app ◆. En cuanto eliges una a mano, ya no cambia sola |
| Quién calcula las partes | La base de datos, con el mismo método del residuo mayor que el navegador usa para mostrarlas. Nadie puede guardar una división que no sume |
| Centavos que sobran | Uno por uno a quien tenga el residuo más grande; si empatan, a quien llegó primero al Plan |
| Porcentajes | Con hasta dos decimales, y deben sumar exactamente 100 % |
| Porciones | Números enteros de 1 a 99 ◆ |
| Monto máximo | 1,000 millones en la moneda del Plan ◆. Deja sitio de sobra sin perder exactitud |
| Fecha | Cualquiera desde el año 2000 hasta hoy ◆ |
| Nota | Hasta 500 caracteres ◆ |
| Quién participa | Los miembros actuales. Al editar, también quienes ya estaban en ese gasto aunque hayan salido del Plan |
| Editar y eliminar | Quien lo registró o un admin, con el Plan abierto |
| Dos personas editan a la vez | La segunda recibe un aviso y ve la versión nueva, en lugar de borrar el cambio de la primera ◆. Lo que se compara es el gasto como estaba al tocar "Editar", aunque la pantalla de atrás ya se haya actualizado sola |
| Internet lento | Guardar dos veces el mismo gasto lo crea una sola vez ◆ |
| Papelera | No se vacía. Todos la ven y solo un admin restaura |
| Plan con gastos | Solo se archiva. Si todos sus gastos están en la papelera, sí se puede eliminar ◆. La moneda ya no cambia desde el primer gasto, aunque esté en la papelera |
| Límite | 200 gastos nuevos al día por persona en cada Plan ◆ |

## 4. Pantallas

| Dónde | Qué tiene |
|---|---|
| `/planes/<id>` | El saldo, los accesos Invitar y Actividad, los gastos por día y "Agregar gasto" siempre al alcance del pulgar. Los miembros quedan en los ajustes del Plan |
| Hoja "Nuevo gasto" | Monto, en qué se fue, categoría, quién pagó, cómo se divide, fecha y nota |
| Hoja de un gasto | Quién pagó, cuánto le toca a cada quien, la nota y quién lo registró. Editar y eliminar, si puedes |
| `/planes/<id>/actividad` | Pestañas "Todo" y "Papelera" |
| `/planes`, botón "+" | "Agregar gasto". Si hay varios Planes abiertos, primero pregunta en cuál |

En la lista, cada gasto dice qué significa para ti: "prestaste", "debes" o "no participas", y cuando ya se pagó, "te pagaron" o "pagaste" ([SPEC-balances.md](SPEC-balances.md) §3).

## 5. Datos

| Tabla | Campos |
|---|---|
| `expenses` | `id` (lo elige el navegador), `plan_id`, `description`, `amount_minor`, `spent_on`, `category`, `notes`, `split_method` (`equal`, `exact`, `percent`, `shares`), `created_by_member_id`, `version`, `created_at`, `updated_at`, `deleted_at`, `deleted_by_member_id` |
| `expense_payers` | `plan_id`, `expense_id`, `member_id`, `amount_minor` |
| `expense_splits` | `plan_id`, `expense_id`, `member_id`, `amount_minor`, `weight` (nulo en montos exactos) |

**Permisos:** un miembro activo lee las tres tablas, solo de sus Planes. Nadie escribe en ellas directamente.

| Función | Quién |
|---|---|
| `create_expense` | Cualquier miembro |
| `update_expense`, `delete_expense` | Quien lo registró o un admin |
| `restore_expense` | Admin |

`private.member_balances` y `private.has_movements`, que `plans` dejó listas, ahora responden con los gastos reales.

## 6. Cómo se prueba

| Qué | Cómo |
|---|---|
| Reglas, permisos y que todo sume | pgTAP: cada función con quien puede y con quien no, y los mismos casos de reparto que en el navegador |
| Formularios, reparto, textos y fechas | Vitest, con propiedades (fast-check) para el dinero |
| De punta a punta | Playwright: agregar con las cuatro formas, varios pagadores, editar, eliminar y restaurar |
| Accesibilidad | axe en cada pantalla y cada hoja, en claro y oscuro |
| En el celular | [Guía de pruebas](docs/guia-de-pruebas.md), sección 9 |

## 7. Criterios de aceptación

1. Un gasto normal se anota con el monto y un botón; con descripción, en menos de 15 segundos.
2. Las cuatro formas de dividir y los varios pagadores dicen cuánto falta o sobra, y no dejan guardar si no suma.
3. Lo que la pantalla muestra antes de guardar es exactamente lo que se guarda.
4. La suma de los saldos de un Plan siempre es 0, pase lo que pase con sus gastos.
5. Una persona ajena no lee ni un gasto; un miembro que no es admin no cambia los gastos de otros, aunque llame a la base de datos por su cuenta.
6. Todo cambio queda en el historial con quién, qué y cuándo, y nadie lo puede editar ni borrar.
7. Un gasto eliminado deja de contar, se ve en la papelera y vuelve igual al restaurarlo.
8. Nadie con cuentas pendientes sale del Plan ni lo sacan.
9. Las pantallas nuevas pasan las pruebas de accesibilidad y salen de la caché estática.
10. El autor lo probó en su celular y lo aprobó.

## 8. Riesgos

| Riesgo | Qué hacemos |
|---|---|
| Que el navegador y la base de datos repartan distinto los centavos | Los mismos casos se prueban en los dos lados, y la pantalla siempre vuelve a leer lo guardado |
| Una hoja larga en un celular chico | Lo que casi nunca cambia va resumido en un renglón y se abre en su propio paso |
| Editar un gasto de alguien que ya salió | Su saldo deja de ser 0 y vuelve a aparecer en las cuentas con su nombre |

## 9. Cambios a SPEC.md

1. `expenses`: `spent_at` pasa a `spent_on` (es un día, no una hora), y gana `version` y `deleted_by_member_id`. `receipt_id` y `recurring_id` llegan con sus módulos.
2. `expense_payers` y `expense_splits` ganan `plan_id`, para que la base de datos impida mezclar Planes.
3. La foto opcional del ticket pasa de `ledger` a `receipts`.
4. Nueva pantalla `/planes/[id]/actividad`. Agregar y editar un gasto son hojas, sin dirección propia.

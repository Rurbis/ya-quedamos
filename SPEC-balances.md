# SPEC-balances: saldos y pagos

> **Estado:** escrita el 19 de diciembre de 2026. Las decisiones marcadas con ◆ las tomó Claude y se pueden cambiar · **Plan:** [tasks/plan.md](tasks/plan.md) · **Módulo:** 7 de 14 (`balances`) · **Depende de:** `ledger`
> Especificación general: [SPEC.md](SPEC.md) §4.5 y §5 · Decisiones que aplica: [ADR-0002](docs/adr/0002-money-in-integer-centavos.md) y [ADR-0003](docs/adr/0003-rls-as-security-boundary.md) · Estilo: [DESIGN.md](DESIGN.md)

## 1. Objetivo

Que el grupo quede a mano con el menor número de pagos, y que nadie pueda decir "ya te pagué" sin que la otra persona esté de acuerdo. Cualquiera puede preguntar "¿por qué debo esto?" y ver la respuesta gasto por gasto.

## 2. Alcance

**Incluye:**
- La pestaña "Saldos" del Plan: quién le paga a quién, cómo va cada quien y los pagos registrados.
- El detalle de las cuentas de una persona, gasto por gasto y pago por pago.
- Registrar un pago, confirmarlo, rechazarlo y cancelarlo.
- La celebración cuando el Plan queda saldado, y la sugerencia de archivarlo.

**No incluye:**
- Mover dinero: la app solo lo anota.
- Avisar fuera de la app de un pago por confirmar, y los recordatorios: `notifications`.
- Exportar los saldos: `insights`.

## 3. Decisiones del módulo

| Tema | Decisión |
|---|---|
| Saldo | Lo que pagó − lo que le toca + los pagos que hizo − los que recibió. Solo cuentan los pagos confirmados |
| Quién le paga a quién | El que más debe le paga al que más le deben, y así hasta terminar. Con n personas, n − 1 pagos como máximo |
| El detalle | Es por persona ◆: cada gasto y cada pago que la afecta, y al final su saldo. Si fuera por parejas, pagar por la ruta corta dejaría deudas en círculo que en realidad ya no existen |
| Quién confirma | Quien recibe. Si esa persona no tiene cuenta o ya no está en el Plan, un admin |
| Cuándo queda confirmado solo | Cuando lo registra la misma persona que tendría que confirmarlo |
| Quién registra un pago | Quien lo hizo, quien lo recibió o un admin ◆ |
| Monto | El que escribas. Se propone el que deja esa deuda en cero, y si pones más o menos, la pantalla dice cuánto faltaría o sobraría ◆ |
| Qué dice cada gasto en la lista | Lo que los pagos confirmados ya cubrieron dice "pagaste" o "te pagaron", en gris y con una palomita. Si cubren solo una parte: "debes $50, de $150". Como un pago es por lo que se deben en total, cubre primero los gastos más viejos; el que te deja a mano cubre todo lo anterior. Es solo el texto: los saldos no salen de aquí. Se calcula en el navegador (`covered-parts.ts`) ◆ |
| Rechazar | El pago no cuenta, y se queda en la lista como "No confirmado" para que quien pagó lo vea ◆ |
| Cancelar uno por confirmar | Quien lo registró o un admin ◆ |
| Cancelar uno confirmado | Quien lo recibió o un admin. Los saldos regresan a como estaban ◆ |
| Editar un pago | No se edita: se cancela y se registra otro ◆ |
| Internet lento | Guardar dos veces el mismo pago lo crea una sola vez |
| Celebración | Cuando el último pago deja a todos en cero, a quien tenga el Plan abierto |
| Archivar | Con todo saldado, la pestaña "Saldos" se lo sugiere a los admins. No insiste en ningún otro lado ◆ |
| Plan archivado | Los pagos se ven, pero no se registran ni se confirman |
| Límite | 100 pagos nuevos al día por persona en cada Plan ◆ |

## 4. Pantallas

| Dónde | Qué tiene |
|---|---|
| `/planes/<id>` | Pestañas **Gastos** y **Saldos**. Hasta arriba, antes del saldo y a la vista sin deslizar, los pagos que esperan tu respuesta (junto con las solicitudes para unirse). Abajo, "Agregar gasto" y "Registrar pago" |
| Pestaña "Saldos" | "Para quedar a mano" (quién le paga a quién), "Cómo va cada quien" y "Pagos" |
| Hoja "Registrar pago" | El monto, quién pagó, quién recibió y qué pasa al guardarlo |
| Hoja "Las cuentas de Ana" | Cada gasto y pago que la afecta, del más nuevo al más viejo, y su saldo |
| Hoja de un pago | Quién, a quién, cuánto, cuándo y en qué va. Confirmar, rechazar o cancelar, si puedes |
| `/planes` | La tarjeta del Plan dice si tienes pagos por confirmar y lleva un número con todo lo que espera tu respuesta |
| Celebración | Al saldarse el Plan dice dónde encontrarlo después: en **Ya quedaron**, por si falta agregar o cambiar algo |

Los textos dicen siempre quién y a quién: "Luis te paga", "Le pagas a Ana", "Luis le paga a Ana". A quien debe nunca se le regaña.

## 5. Datos

| Tabla | Campos |
|---|---|
| `settlements` | `id` (lo elige el navegador), `plan_id`, `from_member_id`, `to_member_id`, `amount_minor`, `status` (`pending`, `confirmed`, `rejected`, `cancelled`), `created_by_member_id`, `decided_by_member_id`, `created_at`, `decided_at` |

**Permisos:** un miembro activo lee los pagos de sus Planes. Nadie escribe en la tabla directamente.

| Función | Quién |
|---|---|
| `record_settlement` | Quien pagó, quien recibió o un admin |
| `answer_settlement` | Quien recibió; un admin si esa persona no tiene cuenta o ya no está |
| `cancel_settlement` | Por confirmar: quien lo registró o un admin. Confirmado: quien lo recibió o un admin |
| `member_account` | Cualquier miembro del Plan: lee lo mismo que ya puede ver en los gastos |

- `private.member_balances` suma los pagos confirmados, y `private.has_movements` cuenta los confirmados y los que esperan respuesta.
- `my_plans` gana `pending_settlements`: los pagos por confirmar de cada Plan.
- El historial gana `settlement.created`, `settlement.confirmed`, `settlement.rejected` y `settlement.cancelled`.

## 6. Cómo se prueba

| Qué | Cómo |
|---|---|
| Permisos, estados y que los saldos sumen 0 | pgTAP: cada función con quien puede y con quien no |
| Que el detalle de cada persona sume su saldo | pgTAP, con gastos, varios pagadores y pagos |
| Simplificación, textos y monto propuesto | Vitest, con propiedades (fast-check) |
| De punta a punta | Playwright: registrar, confirmar desde la otra cuenta, rechazar, cancelar y dejar el Plan en cero |
| Accesibilidad | axe en cada pantalla y cada hoja, en claro y oscuro |
| En el celular | [Guía de pruebas](docs/guia-de-pruebas.md), sección 10 |

## 7. Criterios de aceptación

1. Pagar la deuda sugerida toma tres toques: Registrar pago, revisar y guardar.
2. Un pago que registra quien debe no cambia ningún saldo hasta que quien recibe lo confirma.
3. Nadie confirma un pago que no recibió, aunque llame a la base de datos por su cuenta. La única excepción es un admin por alguien sin cuenta.
4. Los pagos sugeridos dejan a todos en cero, con n − 1 transferencias como máximo.
5. El detalle de cada persona suma exactamente su saldo, y la suma de los saldos de un Plan siempre es 0.
6. Rechazar o cancelar un pago deja los saldos como estaban, y todo queda en el historial.
7. El último pago confirmado lanza la celebración, y la pestaña "Saldos" sugiere archivar.
8. Las pantallas nuevas pasan las pruebas de accesibilidad.
9. Un gasto que ya se pagó no dice que alguien lo debe, ni de un lado ni del otro.
10. El autor lo probó en su celular y lo aprobó.

## 8. Riesgos

| Riesgo | Qué hacemos |
|---|---|
| Que alguien registre dos veces el mismo pago | La hoja avisa si ya hay uno por confirmar entre las mismas personas |
| Que quien recibe nunca conteste | El pago sigue a la vista de los dos. El recordatorio llega con `notifications` |
| Que un admin confirme por alguien sin cuenta algo que no pasó | Queda en el historial con su nombre, y se puede cancelar |

## 9. Cambios a SPEC.md

Hechos al cerrar el módulo:

1. `settlements.status` gana `cancelled`, y la tabla gana `decided_at`.
2. La vista detallada es por persona, en lugar de por parejas.
3. Un pago donde participa alguien sin cuenta lo confirma un admin solo si quien **recibe** es quien no tiene cuenta. Si quien recibe sí tiene, confirma esa persona, porque es la que arriesga.

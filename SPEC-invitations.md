# SPEC-invitations: invitar y unirse

> **Estado:** escrita el 19 de diciembre de 2026. Las decisiones marcadas con ◆ las tomó Claude y se pueden cambiar · **Plan:** [tasks/archive/invitations-plan.md](tasks/archive/invitations-plan.md) · **Módulo:** 5 de 14 (`invitations`) · **Depende de:** `plans`
> Especificación general: [SPEC.md](SPEC.md) §4.3 y §5 · Decisiones que aplica: [ADR-0001](docs/adr/0001-hosting-cloudflare-supabase.md) y [ADR-0003](docs/adr/0003-rls-as-security-boundary.md) · Estilo: [DESIGN.md](DESIGN.md)

## 1. Objetivo

Que invitar a alguien sea mandar un mensaje de WhatsApp, y que aun así nadie entre a un Plan sin que un admin lo acepte, ni sepa nada de él más que su nombre.

## 2. Alcance

**Incluye:**
- Crear un link de invitación, compartirlo, ver los que siguen activos y cancelarlos.
- La pantalla de quien recibe el link: ver a qué lo invitan, pedir unirse, esperar y cancelar.
- Aceptar o rechazar a cada persona y, al aceptarla, darle el lugar de un miembro sin cuenta.

**No incluye:**
- Avisar al admin o a quien pidió unirse con la campanita, push o correo: `notifications`. Desde ese módulo, a quien aceptan le llega un aviso y la pantalla de la invitación cambia sola.
- Invitar por correo desde la app: gastaría los 100 correos diarios gratis.
- Invitar sin mandar un link: [SPEC-friends.md](SPEC-friends.md). Ahí decide la persona invitada.

## 3. Decisiones del módulo

| Tema | Decisión |
|---|---|
| El link | `/unirse/<clave>`. La clave son 32 bytes al azar que crea la base de datos. Solo se guarda su SHA-256, así que el link se ve una sola vez: al crearlo |
| Cuánto dura | 1, 7 o 30 días; 7 si no eliges |
| Cuántos | Hasta 10 links activos por Plan ◆. Uno sirve para varias personas, porque a cada una la aprueba un admin |
| Cómo se distinguen | Por su nombre, opcional y solo para los admins (hasta 40 caracteres), y por cómo termina: se guardan los últimos 6 caracteres de la clave. Quedan 222 bits al azar, así que no ayudan a adivinarla. La lista dice además quién lo creó y cuándo, cuándo vence y cuántas personas entraron. Los de antes no tienen terminación: se distinguen por la fecha y la hora |
| Máximo de personas | Opcional, de 1 a 50. Cuenta a cada persona **aceptada** con ese link; una solicitud rechazada o cancelada no gasta lugar ◆ |
| Link lleno | Sale de los activos y a quien llega nuevo le dice lo mismo que uno vencido. A quien ya entró con él lo lleva al Plan, y a quien ya había pedido se le puede aceptar todavía: el admin ve que se pasa del máximo ◆ |
| Cuándo deja de servir | Al vencer, al llenarse, al cancelarlo, al archivar el Plan o si quien lo creó ya no está en el Plan ◆ |
| Link que no sirve | Siempre el mismo mensaje, exista o no el Plan |
| Intentos | 20 links equivocados por hora y por persona ◆. Adivinar 32 bytes ya es imposible; esto evita además que alguien cargue la base de datos |
| Qué ve quien abre el link | El nombre y el emoji del Plan y quién lo invita. Nunca montos ni miembros |
| Qué ve el admin | El nombre y la foto de quien pide entrar, con qué link pidió y si ya había estado en el Plan |
| Pedir unirse | Una solicitud a la vez por Plan. La persona la puede cancelar. Hasta 50 en espera por Plan ◆ |
| Rechazar | La persona no puede volver a pedir con el mismo link; con uno nuevo, sí ◆. Se le dice con amabilidad |
| "Es Tío Juan" | Al aceptar, el admin puede darle el lugar de un miembro sin cuenta. Se queda con su color, sus gastos y su saldo, y el nombre pasa a ser el de su perfil |
| Quien ya estuvo en el Plan | Recupera su propio lugar, así que no toma el de otra persona ◆ |
| Actividad | Se anota quién creó o canceló un link y quién aceptó a quién. Los rechazos no se anotan, para no exhibir a nadie ◆ |
| Eliminar la cuenta | Borra también sus solicitudes y sus intentos |

## 4. Pantallas

| Dónde | Qué tiene |
|---|---|
| `/planes/<id>`, "Invitar" | Tres caminos: "Invitar a tus amigos" ([SPEC-friends.md](SPEC-friends.md)), "Crear un link" y "Agregar a alguien sin cuenta". Desde cada uno se regresa con "Otras formas de invitar" |
| "Crear un link" | Cuánto dura, nombre y máximo de personas (los dos opcionales), "Crear link" y luego WhatsApp, copiar o compartir. Abajo, los links activos |
| `/planes/<id>`, solicitudes | Solo para admins y solo si hay. Hasta arriba, a la vista sin deslizar: "Luis quiere unirse" y **Contestar**, que abre quién es, Aceptar o Rechazar. En los ajustes del Plan está la lista completa, "Quieren unirse" |
| `/unirse/<clave>` | La invitación. Si no has entrado, primero te pide crear tu cuenta o entrar y te regresa aquí. Mientras esperas, cambia sola cuando te aceptan |
| `/planes`, "En espera" | Los Planes donde pediste unirte, con la opción de cancelar |
| `/planes`, aviso arriba | Para admins: "Luis quiere unirse a Depa" |
| `/planes`, tarjeta del Plan | Para admins: "1 quiere unirse" y un número con todo lo que espera tu respuesta |

## 5. Datos

| Tabla | Campos |
|---|---|
| `plan_invites` | `id`, `plan_id`, `token_hash`, `created_by_member_id`, `created_at`, `expires_at`, `revoked_at`, `name`, `ending`, `max_people` |
| `join_requests` | `id`, `plan_id`, `user_id`, `invite_id`, `status` (`pending`, `approved`, `rejected`, `cancelled`), `member_id` (el lugar que recibió), `decided_by_member_id`, `created_at`, `decided_at` |
| `private.invite_misses` | `user_id`, `missed_at`: los links equivocados de la última hora |

**Permisos:** nadie lee ni escribe estas tablas directamente, ni los miembros. Todo pasa por funciones:

| Función | Quién | Qué hace |
|---|---|---|
| `create_invite`, `list_invites`, `revoke_invite` | Admin | Los links del Plan. La clave solo sale al crearlo |
| `open_invite` | Quien tenga el link y haya entrado | Nombre del Plan, quién invita y en qué va su solicitud |
| `request_to_join`, `cancel_join_request`, `my_join_requests` | Cada quien, de sí mismo | Pedir, cancelar y ver sus solicitudes |
| `approve_join_request`, `reject_join_request` | Admin | Decidir |
| `my_plans` | Cada quien | Ahora trae también las solicitudes en espera, solo para admins |

## 6. Cómo se prueba

| Qué | Cómo |
|---|---|
| Reglas de acceso | pgTAP: cada función con quien puede y con quien no |
| Mensajes, direcciones y textos | Vitest |
| De punta a punta | Playwright con dos personas a la vez: una invita, la otra pide, la primera acepta |
| Accesibilidad | axe en cada pantalla y cada hoja, en claro y oscuro |
| En el celular | [Guía de pruebas](docs/guia-de-pruebas.md), sección 8 |

## 7. Criterios de aceptación

1. Un admin crea un link y lo manda por WhatsApp en menos de 15 segundos.
2. Quien abre el link sin cuenta puede crearla y vuelve a la invitación sin buscarla otra vez.
3. Pedir unirse no da acceso a nada: hasta que un admin acepta, no se lee ni el Plan ni sus miembros.
4. Un link vencido, lleno, cancelado, mal escrito o inventado muestra exactamente lo mismo.
5. Solo un admin crea, ve y cancela links, y solo un admin decide, aunque alguien llame a la base de datos por su cuenta.
6. La clave no se puede recuperar de la base de datos.
7. Al aceptar a alguien como "Tío Juan", hay un solo miembro, en el mismo lugar y con el mismo saldo.
8. Dos admins que deciden a la vez no duplican a nadie, y no entra la persona 51.
9. Las pantallas nuevas pasan las pruebas de accesibilidad y salen de la caché estática.
10. Dos links que vencen el mismo día se distinguen en la lista.
11. El autor lo probó con otra persona y lo aprobó.

## 8. Riesgos

| Riesgo | Qué hacemos |
|---|---|
| Que el link llegue a un grupo equivocado | No da acceso: un admin acepta a cada persona, y se puede cancelar |
| Que alguien se haga pasar por otro | El admin ve nombre y foto antes de aceptar, y la app le recuerda preguntar si duda |
| Que la clave quede en registros del servidor | Vence sola, se puede cancelar y por sí sola no abre nada |

## 9. Cambios a SPEC.md

1. `plan_invites` guarda al **miembro** que creó el link (`created_by_member_id`).
2. `join_requests` gana el estado `cancelled` y cambia `claimed_member_id` por `member_id` y `decided_by` por `decided_by_member_id`.

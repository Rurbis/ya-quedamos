# SPEC-plans: Planes y miembros

> **Estado:** escrita el 19 de diciembre de 2026. El autor pidió avanzar sin esperar su aprobación; las decisiones marcadas con ◆ las tomó Claude y se pueden cambiar · **Plan:** [tasks/archive/plans-plan.md](tasks/archive/plans-plan.md) · **Módulo:** 4 de 14 (`plans`) · **Depende de:** `identity`
> Especificación general: [SPEC.md](SPEC.md) §4.2 y §5 · Decisiones que aplica: [ADR-0001](docs/adr/0001-hosting-cloudflare-supabase.md) y [ADR-0003](docs/adr/0003-rls-as-security-boundary.md) · Estilo: [DESIGN.md](DESIGN.md)

## 1. Objetivo

Que una persona cree un Plan en menos de 20 segundos, vea en un vistazo cómo va en cada uno, y que el Plan quede protegido: quien no es miembro no ve nada, y quien no es admin no cambia nada que no le toca.

## 2. Alcance

**Incluye:**
- Crear un Plan con nombre, emoji y moneda.
- "Tus Planes": las tarjetas con el saldo de cada uno, el orden que elija la persona y el resumen de arriba. Ya quedaron, Archivados y Papelera, cada uno en su sección.
- La pantalla de un Plan, con su saldo y sus miembros.
- Los ajustes del Plan: editarlo, agregar miembros pendientes, nombrar admins, sacar a alguien, salirse, archivar, reabrir, eliminar y recuperar.
- Lo que pasa en tus Planes cuando eliminas tu cuenta.
- El registro de actividad, que empieza a guardarse desde aquí para no perder nada. Su pantalla llega en `ledger`.

**No incluye:**
- Invitar con un link y reclamar un lugar pendiente: `invitations`.
- Gastos y saldos reales: `ledger` y `balances`. Mientras tanto, todos los saldos son $0.
- Planes de más de 50 miembros: función premium, a futuro.

## 3. Decisiones del módulo

| Tema | Decisión |
|---|---|
| Nombre del Plan | De 1 a 50 caracteres ◆, con las mismas reglas de limpieza que el nombre de una persona |
| Emoji | Se elige de una cuadrícula de 24 ◆. Así el "Plan" siempre se ve bien en todos los celulares |
| Monedas | MXN por defecto, y las de Latinoamérica, más USD, EUR, CAD, GBP y JPY ◆. Se puede cambiar mientras no haya gastos |
| Nombre y foto de los miembros | Se copian del perfil a la lista de miembros y se actualizan solos. Así el perfil de cada quien sigue cerrado para todos los demás ◆ |
| Quien creó el Plan | Ningún otro admin puede quitarle el rol ni sacarlo ◆. Evita que alguien recién nombrado se quede con el Plan |
| Admins | Siempre hay al menos uno. Solo puede ser admin alguien con cuenta |
| Salirse o sacar a alguien | Solo con saldo en $0. Su nombre sigue en lo que ya se registró |
| Única persona con cuenta | No puede salirse, porque nadie podría volver a abrir el Plan: lo archiva o lo elimina ◆ |
| Eliminar un Plan | Solo si no tiene gastos ni pagos ◆. Con gastos se archiva, para no borrar las cuentas de los demás. Eliminar lo manda a la papelera |
| Papelera | Guarda el Plan 30 días ◆ y después se borra solo, en la tarea diaria. La ven todos sus miembros, para que a nadie se le pierda un Plan sin saber por qué ◆. Solo un admin lo recupera o lo borra para siempre. Mientras está ahí no se puede cambiar y sus links no sirven. Recuperado, vuelve abierto a "Tus Planes" ◆ |
| Tarjetas | Una por renglón, todas del mismo tamaño y parecidas a la del resumen, pero más bajas. El nombre va arriba a la izquierda. El color dice tu saldo en ese Plan: verde si te deben, naranja si debes y azul noche si están a mano o no hay gastos. También se dice con palabras |
| Tarjetero | Cuando no caben todas en la pantalla, se apilan como en una billetera: la elegida queda en medio de la pantalla y completa; las cercanas enseñan su nombre y las lejanas casi nada. Se desliza libre y se acomoda solo al soltar. Tocar una de la que se alcanza a ver el nombre la abre; tocar una más escondida la trae al centro ◆ |
| Ya quedaron | Un Plan donde nadie debe nada ni falta confirmar un pago sale de "Tus Planes" y pasa solo a su propia sección. Sigue abierto: con otro gasto regresa. Uno sin gastos, o donde solo está una persona, se queda en "Tus Planes" ◆. La flecha de regreso lleva a la sección donde está el Plan ◆ |
| Orden | Último actualizado (de inicio), más recientes, más antiguos o por nombre ◆. Se recuerda en ese dispositivo |
| Fecha de creación | Cada tarjeta dice cuándo se creó el Plan, en letra chica: "Creado hoy", "Creado ayer", "Creado el 23 dic", con el año si no es el actual ◆ |
| Plan que empieza | Una pista señala el siguiente paso: **Invitar** si estás a solas y puedes invitar, y **Agregar gasto** si ya hay alguien pero ningún gasto. Sale una a la vez. No vuelve si la cierras, si la sigues o si ya no hace falta; lo recuerda cada dispositivo ◆. Si alguien pide unirse, primero va eso |
| Nombres largos | En las tarjetas, en Ajustes y en el menú de la foto van en un renglón y se difuminan en la orilla. En los ajustes del Plan se lee completo |
| Archivado | Solo lectura. Cualquier admin lo reabre |
| Eliminar la cuenta | En cada Plan apareces como "Usuario eliminado" y tus cuentas se quedan. Si eras el único admin, el rol pasa al miembro con cuenta más antiguo. Si nadie más tenía cuenta, el Plan se borra ◆ |
| Resumen de "Tus Planes" | Suma por moneda, sin convertir. La tarjeta muestra la moneda que más usas y las demás van en notas ◆ |
| Límites | 50 miembros por Plan, contando a los pendientes, y 20 Planes nuevos al día por persona ◆ |
| Pantallas | Una sola página estática sirve a todos los Planes: la dirección `/planes/<id>` se conserva y el navegador pide los datos (ADR-0001) |

## 4. Pantallas

| Ruta | Qué tiene |
|---|---|
| `/planes` | Arriba, las secciones "Tus Planes", "Ya quedaron", "Archivados" y "Papelera", en una barra que se desliza de lado si no caben. También se pasa de una a otra deslizando el dedo de lado en cualquier parte de la pantalla. En la primera: el resumen, "Nuevo Plan", el orden y las tarjetas. Vacía, invita a crear el primero |
| `/planes?ver=ya-quedaron` | Los que ya quedaron, con las mismas tarjetas y el mismo orden |
| `/planes?ver=archivados` | Los archivados, que solo se pueden ver |
| `/planes?ver=papelera` | Los eliminados, con los días que les quedan, "Recuperar" y "Borrar para siempre" |
| `/planes/nuevo` | Nombre, emoji y moneda |
| `/planes/<id>` | El ticket, el saldo, los miembros y, cuando lleguen, los gastos |
| `/planes/<id>/ajustes` | El Plan, sus miembros y las acciones de admin |

Un Plan que no existe y uno que no es tuyo muestran lo mismo: "Este Plan no existe o ya no eres parte de él".

## 5. Datos

| Tabla | Campos |
|---|---|
| `plans` | `id`, `name`, `emoji`, `currency`, `status` (`active`, `archived`, `trashed`), `created_by`, `created_at`, `updated_at`, `last_activity_at`, `trashed_at` |
| `plan_members` | `id`, `plan_id`, `user_id` (nulo = sin cuenta), `display_name`, `avatar_path`, `role` (`admin`, `member`), `status` (`active`, `left`, `removed`, `deleted`), `position` (orden de llegada, da el color), `created_at` |
| `activity_log` | `id`, `plan_id`, `actor_member_id`, `action`, `entity_type`, `entity_id`, `changes`, `created_at` |

**Permisos:** un miembro activo lee esas tres tablas, solo de sus Planes. Nadie escribe en ellas directamente: todo pasa por funciones de la base de datos, que revisan quién llama, bloquean el Plan mientras cambian algo y anotan la actividad.

| Función | Quién |
|---|---|
| `create_plan` | Cualquier persona con cuenta y nombre |
| `my_plans` | Cada quien, solo los suyos |
| `update_plan`, `archive_plan`, `reopen_plan` | Admin |
| `delete_plan` (a la papelera), `restore_plan`, `delete_plan_forever` (solo desde la papelera) | Admin |
| `add_pending_member`, `rename_pending_member`, `set_member_role`, `remove_member` | Admin |
| `leave_plan` | Cada quien, de sí mismo |

## 6. Cómo se prueba

| Qué | Cómo |
|---|---|
| Permisos y reglas | pgTAP con admin, miembro, persona ajena y sin sesión (`supabase/tests/plans.test.sql`) |
| Resumen por moneda, textos de error, lista de emojis y monedas | Vitest (`src/lib/plans/`) |
| Los recorridos | Playwright (`e2e/plans.spec.ts`) |
| Accesibilidad, letra grande y áreas táctiles | Las pruebas de siempre, también en las cuatro pantallas |

## 7. Criterios de aceptación

1. Crear un Plan lleva a su pantalla, con quien lo creó como admin, y aparece en "Tus Planes".
2. Quien no es miembro no lee nada del Plan, ni con la dirección exacta. Quien salió tampoco.
3. Un miembro que no es admin no puede editar, agregar, nombrar, sacar ni archivar, aunque llame a la base de datos por su cuenta.
4. El Plan nunca se queda sin admin, ni cuando dos personas actúan a la vez o alguien elimina su cuenta.
5. No entra el miembro 51.
6. Un Plan archivado no admite cambios hasta que se reabre.
7. Al cambiar tu nombre o tu foto, cambian en todos tus Planes.
8. Al eliminar tu cuenta quedas como "Usuario eliminado", sin foto ni correo.
9. Cada error se explica en español y dice qué hacer.
10. Las pantallas nuevas pasan las pruebas de accesibilidad y se sirven desde la caché estática.
11. Un Plan eliminado se puede recuperar durante 30 días, igual que estaba. Después, o si un admin lo decide, se borra para siempre.
12. Con 3 o con 300 Planes, las tarjetas se recorren con el dedo, el teclado o un lector de pantalla. Con menos movimiento o con letra muy grande son una lista normal.
13. Al saldarse, un Plan pasa solo de "Tus Planes" a "Ya quedaron", y con otro gasto regresa.
14. El autor lo probó en su celular y lo aprobó.

## 8. Riesgos

| Riesgo | Qué hacemos |
|---|---|
| Que la copia del nombre y la foto se quede vieja | La actualiza la base de datos, no la app, y tiene su prueba |
| Que alguien adivine la dirección de un Plan | El identificador es aleatorio, y aun con él no se lee nada sin ser miembro |
| Que dos admins se quiten el rol al mismo tiempo | Cada función bloquea el Plan antes de revisar |

## 9. Cambios a SPEC.md (hechos)

1. `activity_log` guarda al **miembro** que actuó (`actor_member_id`) y no a su cuenta, para que el historial siga completo cuando alguien la elimina.
2. `plan_members` gana `avatar_path`, `position` y el estado `deleted`.
3. `plans` pierde `deleted_at`: un Plan sin gastos se borra de verdad y uno con gastos se archiva.
4. El 23 de diciembre de 2026, a petición del autor después de probar la app: papelera de Planes (`trashed_at`), secciones arriba de la lista, tarjetas en tarjetero y orden a elegir.
5. El mismo día, después de su segunda prueba: todas las tarjetas del mismo tamaño, con el nombre a la izquierda y de color según el saldo (el diseño que eligió entre seis), y el tarjetero se desliza libre con la tarjeta elegida en medio de la pantalla. El degradado gana un cuarto lugar: las tarjetas de Plan.
6. El mismo día, al aprobar esta parte: la sección "Ya quedaron".
7. El mismo día, después de su siguiente prueba: la fecha de creación en las tarjetas, las pistas de un Plan que empieza, y lo que espera respuesta hasta arriba del Plan y con un número en su tarjeta.

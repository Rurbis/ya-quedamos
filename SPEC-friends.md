# SPEC-friends: amigos

> **Estado:** escrita el 27 de diciembre de 2026, con las cuatro decisiones del autor de ese día. Las marcadas con ◆ las tomó Claude y se pueden cambiar · **Módulo:** 15 (`friends`), pedido durante las pruebas · **Depende de:** `identity`, `invitations`, `notifications`
> Especificación general: [SPEC.md](SPEC.md) · Decisiones que aplica: [ADR-0001](docs/adr/0001-hosting-cloudflare-supabase.md) y [ADR-0003](docs/adr/0003-rls-as-security-boundary.md) · Estilo: [DESIGN.md](DESIGN.md)

## 1. Objetivo

Que armar un Plan con la gente de siempre sean dos toques: eliges a tus amigos, ellos dicen que sí, y nadie tuvo que mandar ni pedir un link.

## 2. Alcance

**Incluye:**
- Agregarse como amigos: desde un Plan en común, o con el link o el código QR de cada quien.
- La pantalla **Amigos**: solicitudes, amigos y tu link.
- El perfil de una persona: quién es, desde cuándo son amigos y los Planes que tienen en común.
- Invitar a un Plan sin mandar link. La persona invitada decide.
- Quitar a un amigo, bloquear a alguien y dejar de recibir solicitudes.

**No incluye:**
- Buscar gente por nombre o por correo: diría quién tiene cuenta y abriría la puerta a extraños.
- Leer los contactos del celular.
- Ver los gastos, los saldos o los demás Planes de un amigo.
- Mensajes entre amigos.
- Leer códigos QR dentro de la app: los lee la cámara del celular, que abre el link.

## 3. Decisiones del módulo

**Ser amigos**

| Tema | Decisión |
|---|---|
| Cómo se agregan | Tocando su círculo en un Plan, desde las sugerencias, o abriendo su link o su código QR. Siempre se manda una solicitud y la otra persona la acepta |
| A quién se sugiere | Al agregar amigos salen las personas de tus Planes que todavía no son tus amigas, primero con quienes compartes más Planes. También quien ya salió de un Plan que tú sigues viendo ◆, y de uno archivado; no de uno en la papelera |
| A quién no | Amigos, quien ya te mandó una solicitud (está arriba, en Solicitudes), a quien bloqueaste y quien no recibe solicitudes. Quien te bloqueó sí sale: decirlo sería avisarte ◆ |
| Si los dos se la mandan | Quedan como amigos en ese momento ◆ |
| Ignorar | A quien la mandó no se le avisa, y sigue viendo "Solicitud enviada" ◆. Puede volver a mandarla después de 30 días |
| El link propio | `/amigo/<clave>`, el mismo hasta que se cambia ◆. La clave son 16 bytes al azar. A diferencia de los links de un Plan se guarda completa, porque el QR se tiene que poder enseñar siempre, y porque no da acceso a nada: solo deja mandar una solicitud. Solo la lee su dueño |
| Cambiar el link | El anterior deja de servir en ese momento |
| Qué ve quien abre el link | El nombre. La foto, solo si ya comparten un Plan o son amigos ◆ |
| Link que no sirve | El mismo mensaje si está mal escrito, si se cambió, si la persona no recibe solicitudes o si bloqueó a quien lo abre |
| Dejar de recibir solicitudes | Un interruptor en Amigos ◆. Viene encendido. Apagado, nadie puede mandar solicitudes: el link deja de servir y en los Planes en común dice que por ahora no recibe |
| Quitar | Deja de ser amistad para los dos, sin avisar. Los Planes en común siguen igual |
| Bloquear | Quita la amistad y las solicitudes entre los dos. Lo que la persona bloqueada mande después (solicitudes o invitaciones) no llega, y no se le dice ◆. En los Planes en común todo sigue igual: son las cuentas de todos |
| Límites | 500 amigos, 20 solicitudes al día (3 a la misma persona) y 100 en espera por persona ◆ |

**El perfil**

| Tema | Decisión |
|---|---|
| Qué dice | Nombre, foto, desde cuándo son amigos y los Planes que tienen en común, con un toque a cada uno |
| Qué no dice | El correo, sus otros Planes ni cuánto debe |
| Quién lo ve | Sus amigos, quien la ve en uno de sus Planes (también si ya salió de él ◆) y a quien le mandó una solicitud. Quien sale de un Plan deja de ver a los demás. Para nadie más existe |

**Invitar a un Plan**

| Tema | Decisión |
|---|---|
| Quién invita | Solo los admins |
| A quién | A sus amigos y, después de ellos, a la gente con quien ya comparte un Plan |
| Quién decide | La persona invitada. Como el admin ya la eligió, al aceptar entra directo |
| Cómo se entera | Arriba en Planes, en Avisos y con una notificación, si las tiene encendidas: "Luis te invitó a 🏖️ Viaje a la playa" |
| Alguien que ya estaba sin cuenta | Al invitar, el admin puede decir "es Mariel". Al aceptar, toma su lugar con sus gastos y su saldo, y antes de aceptar se le dice ◆ |
| Cuánto dura | 30 días. Un admin la puede cancelar antes, y el aviso se va con ella ◆ |
| Decir que no | No se le avisa al admin; lo ve en Invitar. Se le puede volver a invitar a los 7 días ◆ |
| Quien ya estuvo en el Plan | Recupera su lugar |
| Quien ya había pedido entrar con un link | Se le acepta su solicitud; no hace falta invitarle |
| Límites | 50 personas invitadas a la vez por Plan, y 3 invitaciones al día a la misma persona ◆ |
| Actividad | Se anota quién invitó a quién y quién canceló. Que alguien dijo que no, no se anota |

**Avisos nuevos** (en el grupo **Solicitudes e invitaciones** ◆, que antes era "Solicitudes para unirse"):

| Aviso | A quién | A dónde lleva |
|---|---|---|
| Te mandaron una solicitud de amistad | A quien la recibe | Amigos |
| Aceptaron tu solicitud | A quien la mandó | Amigos |
| Te invitaron a un Plan | A quien invitan | Planes |
| Alguien aceptó tu invitación | A quien invitó | El Plan |

## 4. Pantallas

| Dónde | Qué tiene |
|---|---|
| `/amigos` | Solicitudes por contestar, amigos, solicitudes que mandaste y, abajo, recibir solicitudes y a quién bloqueaste. Es una de las tres secciones de la barra de abajo, que dice cuántas solicitudes esperan ◆ |
| **Agregar** (hoja) ◆ | Arriba, **Personas de tus Planes**: cuatro y "Ver a las N personas" (hasta 50), que las enseña en una lista que se desliza por dentro, sin empujar el código QR ni el link. Cada una con de qué Plan la conoces y **Agregar**, que luego dice "Solicitud enviada" con **Cancelar**. Abajo, tu código QR y tu link, para mandarlo por WhatsApp, copiarlo o compartirlo, y **Cambiar mi link**. Va en una hoja para que la lista de amigos quede arriba |
| `/amigo/<clave>` | De quién es el link y **Agregar a mis amigos**. Si no has entrado, primero pide crear tu cuenta o entrar, y te regresa aquí |
| Una persona (hoja) | Su perfil y lo que se puede hacer: agregar, aceptar, quitar o bloquear. Se abre desde Amigos, desde los círculos de un Plan y desde sus miembros. Alguien sin cuenta no tiene perfil: dice cómo puede entrar |
| Plan → **Invitar** | Tres caminos: **Invitar a tus amigos**, **Crear un link** y **Agregar a alguien sin cuenta**. En el primero, cada persona tiene su botón **Invitar**, y luego dice "Invitación enviada" con **Cancelar** |
| `/planes`, arriba | "Luis te invitó a Viaje a la playa", con **Ver invitación**, que abre quién invita, a qué Plan, **Unirme** y **No, gracias** |

## 5. Datos

| Tabla | Campos |
|---|---|
| `friendships` | `person_a`, `person_b` (siempre en el mismo orden, así cada par tiene un solo renglón), `created_at` |
| `friend_requests` | `id`, `from_id`, `to_id`, `status` (`pending`, `accepted`, `ignored`, `cancelled`), `created_at`, `decided_at` |
| `friend_settings` | `person_id`, `code`, `takes_requests` |
| `user_blocks` | `blocker_id`, `blocked_id`, `created_at` |
| `plan_member_invites` | `id`, `plan_id`, `person_id`, `created_by_member_id`, `claimed_member_id`, `status` (`pending`, `accepted`, `declined`, `cancelled`), `created_at`, `expires_at`, `decided_at` |

**Permisos:** nadie lee ni escribe estas tablas directamente. Todo pasa por funciones:

| Función | Quién | Qué hace |
|---|---|---|
| `my_friends`, `my_friend_requests`, `my_blocks` | Cada quien, lo suyo | Sus amigos, las solicitudes que recibió y mandó, y a quién bloqueó |
| `friend_suggestions` | Cada quien, lo suyo | Personas de sus Planes que puede agregar, con cuántos comparten y la solicitud que espera |
| `person_profile` | Amigos, quien la ve en un Plan y quien recibió su solicitud | El perfil |
| `my_friend_settings`, `renew_friend_code`, `set_takes_requests` | Cada quien, lo suyo | Su link y si recibe solicitudes |
| `open_friend_code` | Quien tenga el link y haya entrado | El nombre y en qué van |
| `ask_to_be_friends`, `ask_by_friend_code` | Quien la ve en un Plan; quien tenga el link | Mandar la solicitud |
| `answer_friend_request`, `cancel_friend_request` | Quien la recibió; quien la mandó | Aceptar, ignorar o cancelar |
| `remove_friend`, `block_person`, `unblock_person` | Cada quien, lo suyo | Quitar y bloquear |
| `people_to_invite`, `invite_person`, `cancel_person_invite` | Admin del Plan | A quién puede invitar, invitar y cancelar |
| `my_plan_invites`, `answer_plan_invite` | La persona invitada | Ver y contestar |

**Las fotos:** cada quien ve también las de sus amigos, las de quien le mandó una solicitud y las de quien le invitó a un Plan.

**La app se actualiza sola** con cada cambio, como lo demás ([SPEC-notifications.md](SPEC-notifications.md) §5). A quien le ignoran una solicitud o le bloquean no le llega ninguna señal.

**Eliminar la cuenta** borra sus amistades, solicitudes, bloqueos, link e invitaciones.

## 6. Cómo se prueba

| Qué | Cómo |
|---|---|
| Quién puede qué, límites, bloqueos y dos cosas a la vez | pgTAP: `supabase/tests/friends.test.sql`, `friend_suggestions.test.sql` y `person_invites.test.sql` |
| Textos, orden y direcciones | Vitest |
| De punta a punta | Playwright: dos personas se hacen amigas con el link, desde un círculo del Plan y desde las sugerencias; una invita a la otra y acepta sin link; bloquear |
| Accesibilidad | axe en cada pantalla y cada hoja, en claro y oscuro, y con la letra al 200 % |
| En el celular | [Guía de pruebas](docs/guia-de-pruebas.md), sección 18 |

## 7. Criterios de aceptación

1. Un admin invita a un amigo a un Plan en tres toques desde el Plan, sin salir de la app.
2. La persona invitada lo ve sin recargar, y al aceptar entra directo.
3. Quien no es admin no puede invitar, y nadie puede invitar a alguien que no es su amigo ni comparte un Plan, aunque llame a la base de datos por su cuenta.
4. Sin un Plan en común ni el link, no hay forma de saber si alguien tiene cuenta.
5. A quien bloquean o ignoran, la app no le dice nada distinto.
6. El perfil nunca trae el correo, los otros Planes ni un saldo.
7. Al aceptar como "Mariel" hay un solo miembro, en el mismo lugar y con el mismo saldo.
8. Quitar a un amigo no cambia ningún Plan.
9. Las pantallas nuevas pasan las pruebas de accesibilidad.
10. Desde un Plan, agregar a alguien toma dos toques: su círculo y **Agregar a mis amigos**.
11. El autor lo probó con otra persona y lo aprobó.

## 8. Riesgos

| Riesgo | Qué hacemos |
|---|---|
| Que alguien moleste con solicitudes o invitaciones | Límites, bloquear sin que se note y dejar de recibir solicitudes |
| Que un link propio llegue a extraños | Solo deja mandar una solicitud, y se puede cambiar |
| Que alguien se haga pasar por otra persona | Se ve el nombre y la foto antes de aceptar, y los Planes en común |
| Que un admin meta a alguien a un Plan sin su permiso | Nadie entra hasta que la persona invitada acepta |

## 9. Cambios a otras especificaciones

1. SPEC.md: el módulo `friends`, sus rutas y sus tablas.
2. SPEC-notifications: cuatro avisos nuevos, un grupo con otro nombre y avisos que no son de ningún Plan.
3. SPEC-invitations: la hoja **Invitar** empieza por los tres caminos.
4. Aviso de privacidad: qué se guarda de los amigos y quién ve qué.

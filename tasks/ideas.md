# Ideas por desarrollar

Pedidas por el autor durante las pruebas. Ninguna está empezada: antes de programarlas se escribe su spec. El orden recomendado es el de este documento.

## 0. Que un gasto ya pagado no diga "debes"

**Pedido el 27 de diciembre de 2026.** Después de pagarle a alguien y que lo confirme, los saldos quedan bien, pero en la lista de gastos el renglón sigue diciendo que se debe esa cantidad. Es solo el texto, y confunde.

**Lo que hay que saber.** Un pago se hace entre dos personas por lo que se deben en total, no por un gasto en particular: puede cubrir varios o solo una parte.

**Propuesta**

| Tema | Regla |
|---|---|
| Qué gastos ya están pagados | Los pagos confirmados cubren primero los gastos más viejos. Es solo para el texto: los saldos se siguen calculando igual |
| Si ya está cubierto | "Pagaste $150" en gris, con una palomita, en vez de "Debes $150" |
| Si está cubierto en parte | "Debes $50 de $150" |
| Del otro lado | Quien prestó ve "Te pagaron $150" en vez de "Prestaste $150" |
| Pago sin confirmar | Sigue diciendo "Debes": hasta que la otra persona lo confirma, no cuenta |

Se calcula en el navegador con lo que ya se carga; no cambia la base de datos.

## 0.1. Encender las notificaciones del celular

**Pedido el 27 de diciembre de 2026.** Que llegue una notificación con la app cerrada o el teléfono bloqueado, por cualquier aviso.

**Ya está programado** (módulo `notifications`, [SPEC-notifications.md](../SPEC-notifications.md)): gastos nuevos, pagos, recordatorios y solicitudes para unirse, cada uno con su interruptor en Ajustes. Solo faltan sus llaves, que pone el autor: pasos 14.17 a 14.20 de la [guía de pruebas](../docs/guia-de-pruebas.md).

**Lo que conviene hacer antes:** que esos cuatro pasos sean un solo comando que genere el par, guarde cada llave en su lugar sin enseñarla y vuelva a publicar. En iPhone solo llegan si la app se agregó a la pantalla de inicio (iOS 16.4 o más nuevo).

Las invitaciones de amigos (idea 2) usarían el mismo camino.

## 1. Reconocer los links de invitación y limitar sus usos

**Pedido el 27 de diciembre de 2026.** Con dos links que vencen el mismo día, la lista de "Links activos" dice lo mismo en los dos y no se sabe cuál cancelar. También quiere poder decir cuántas personas pueden usar un link, de forma opcional.

**Lo que hay que saber.** De cada link solo se guarda el SHA-256 de su clave (SPEC-invitations §3): la app no puede volver a mostrarlo. Además, todos empiezan igual (`…/unirse/`), así que enseñar el principio no los distingue.

**Propuesta**

| Tema | Regla |
|---|---|
| Cómo se reconoce | La lista enseña cómo termina: "…/unirse/…x7Kq2f". Se guardan los últimos 6 caracteres de la clave: quedan más de 200 bits al azar, así que no ayudan a adivinarla |
| Nombre | Opcional al crearlo: "Grupo de la playa". Hasta 40 caracteres, en un renglón que se difumina si no cabe |
| Qué más dice | Cuándo se creó, con la hora si fue hoy; quién lo creó; cuándo vence, y cuántas personas entraron con él |
| Límite de personas | Opcional: Sin límite (como hoy), 5, 10, 20 u otro número. Se elige junto a la duración |
| Qué cuenta como uso | Cada persona **aceptada**. Las solicitudes rechazadas o canceladas no gastan lugar |
| Al llegar al límite | Nadie más puede pedir unirse con ese link y sale de los activos. Quien ya había pedido se puede aceptar todavía, y el admin ve que se pasaría del límite |
| Qué ve quien llega tarde | El mismo mensaje que con un link vencido: no revela nada del Plan |
| Links de antes | Sin terminación ni nombre: se distinguen por la fecha y la hora |

**Por decidir:** si se quiere copiar otra vez un link ya creado. Guardarlo en el dispositivo que lo creó es seguro y basta para ese caso; guardarlo en la base de datos quitaría la protección que hoy da la huella.

## 2. Amigos

**Pedido el 27 de diciembre de 2026.** Agregarse entre usuarios, ver el perfil del otro e invitar a un Plan sin mandar link. La persona invitada ve el aviso en sus Planes y es quien acepta; ya no espera a que un admin la apruebe.

**Propuesta: un módulo nuevo, `friends`,** que depende de `identity`, `invitations` y `notifications`.

| Tema | Regla |
|---|---|
| Cómo se agregan | Desde un Plan en común (tocar a la persona), o con un link o código QR propio. **Sin buscador** por correo ni por nombre: revelaría quién tiene cuenta y abriría la puerta a extraños |
| Solicitud | La otra persona la acepta o la ignora. Si la ignora, no se le avisa a quien la mandó |
| Perfil | Nombre, foto, desde cuándo son amigos y los Planes en común. Nunca el correo, los otros Planes ni cuánto debe |
| Invitar a un Plan | En "Invitar": "Elegir amigos" o "Crear link". Solo un admin, como hoy, y a varios a la vez |
| Quién acepta | La persona invitada, en su pantalla de Planes, la campanita y el push: "Luis te invitó a Viaje a la playa. ¿Quieres unirte?". Aceptar la mete directo: el admin ya la eligió |
| Alguien sin cuenta que ya está en el Plan | Al invitar, el admin puede decir "es Mariel", para que tome su lugar con sus gastos, igual que hoy al aprobar |
| Quitar y bloquear | Quitar a un amigo no toca los Planes en común. Bloquear impide solicitudes e invitaciones |
| Límites | Amigos, solicitudes e invitaciones por día, para que nadie moleste ni llene la base de datos |
| Invitaciones | Vencen a los 30 días, y el admin las puede cancelar |

**Datos nuevos:** `friendships` (un renglón por par de personas), `friend_requests`, `friend_links` (solo la huella, como los de un Plan), `user_blocks` y `plan_member_invites`. Con RLS, y todo cambio por funciones. Hay que sumarlos al aviso de privacidad, a la descarga de datos y al borrado de la cuenta.

**En qué partes conviene hacerlo**

1. Invitar a un Plan a alguien con quien ya se comparte otro, y que lo acepte. Es lo que más tiempo ahorra y todavía no necesita amigos.
2. Agregar amigos, solicitudes y perfil.
3. Link y QR propios, bloquear y límites.

**Por decidir:** si cualquier miembro puede invitar a sus amigos o solo los admins; si el perfil dice los Planes en común o solo cuántos son; y si se pueden apagar las solicitudes de amistad.

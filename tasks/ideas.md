# Ideas por desarrollar

Pedidas por el autor durante las pruebas.

## Ya hechas

| Idea | Pedida | Dónde quedó |
|---|---|---|
| Que un gasto ya pagado no diga "debes" | 27 de diciembre de 2026 | [SPEC-balances.md](../SPEC-balances.md) §3 |
| Encender las notificaciones del celular con un solo comando | 27 de diciembre de 2026 | [SPEC-notifications.md](../SPEC-notifications.md) §6: `npm run vapid:dev`, que corre el autor |
| Distinguir los links de invitación y limitar cuántas personas entran | 27 de diciembre de 2026 | [SPEC-invitations.md](../SPEC-invitations.md) §3 |

## Amigos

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

**Decidido por el autor el 27 de diciembre de 2026**

| Pregunta | Respuesta |
|---|---|
| Cómo se agregan | Desde un Plan en común, o con el link o el código QR de cada quien. La otra persona acepta |
| A quién se puede invitar sin link | Primero a los amigos y luego a la gente con quien ya se comparte un Plan |
| Quién puede invitar | Solo los admins. Como el admin ya eligió a la persona, entra directo al aceptar |
| Qué dice el perfil | Nombre, foto, desde cuándo son amigos y la lista de los Planes en común |

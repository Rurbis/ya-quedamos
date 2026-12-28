# SPEC-notifications: avisos

> **Estado:** escrita el 22 de diciembre de 2026. Las decisiones marcadas con ◆ las tomó Claude y se pueden cambiar · **Plan:** [tasks/plan.md](tasks/plan.md) · **Módulo:** 11 de 14 (`notifications`) · **Depende de:** `balances`, `invitations`
> Especificación general: [SPEC.md](SPEC.md) §4.9 · Decisiones que aplica: [ADR-0001](docs/adr/0001-hosting-cloudflare-supabase.md), [ADR-0002](docs/adr/0002-money-in-integer-centavos.md) y [ADR-0003](docs/adr/0003-rls-as-security-boundary.md) · Estilo: [DESIGN.md](DESIGN.md)

## 1. Objetivo

Que nadie tenga que abrir cada Plan para enterarse de lo que pasó: un gasto nuevo, un pago que hay que confirmar, alguien que quiere entrar. Y que cobrar sea menos incómodo: un botón para recordarle a quien debe, por la app o por WhatsApp.

## 2. Alcance

**Incluye:**
- La campanita, arriba en todas las pantallas, con cuántos hay sin leer, y la pantalla `/notificaciones`.
- Que toda la app se actualice sola mientras está abierta: lo que alguien cambia en un Plan se ve en los demás dispositivos sin recargar (Supabase Realtime).
- Avisos push en el celular o la computadora, si la persona los activa y da permiso.
- Qué avisos recibe cada quien, por cada canal, en Ajustes.
- "Recordar" y "Recordar por WhatsApp" en Saldos.

**No incluye:**
- Avisos por correo y el resumen diario: para mandar correos a otras personas hace falta el dominio propio (SPEC §16), que se compra en `launch` ◆. Los códigos para entrar siguen llegando como hoy.
- El manifest, el ícono y el botón "Instalar app": llegan con `landing`. Por eso en iPhone el push funciona hasta entonces: Apple solo lo permite en la app instalada en la pantalla de inicio.
- Avisos de cambios (editar o eliminar un gasto, cambios de miembros o del Plan): eso queda en Actividad.
- Juntar varios avisos en uno ("3 gastos nuevos").

## 3. Decisiones del módulo

| Tema | Decisión |
|---|---|
| Qué avisa | Gasto nuevo, gasto recurrente que se anotó solo, alguien pide unirse, te aceptaron en un Plan ◆, un pago que te toca confirmar, tu pago se confirmó o se rechazó, y un recordatorio de que debes. Desde [SPEC-friends.md](SPEC-friends.md), también una solicitud de amistad, que la aceptaron, una invitación a un Plan y que la aceptaron |
| A quién | Solo a personas con cuenta y activas en el Plan, nunca a quien lo hizo. Gasto nuevo: a todos los demás ◆. Pide unirse: a los admins. Te aceptaron: a quien pidió unirse; si lo rechazan no hay aviso, lo ve al abrir el link ◆. Pago por confirmar: a quien lo recibe. Pago confirmado o rechazado: a quien pagó y a quien lo registró, si no fue quien respondió. Recordatorio: a quien debe |
| Qué dice | Quién, qué, cuánto y en qué Plan: "Ana agregó «Tacos» · $480.00 en Viaje a Oaxaca". Se guarda como era en ese momento ◆, aunque después cambien los nombres |
| Grupos para elegir | Cuatro ◆: **Gastos nuevos** (también los recurrentes), **Pagos**, **Recordatorios de pago** y **Solicitudes e invitaciones** (unirse a un Plan, que te acepten, amigos e invitaciones). Cada uno con dos canales: campanita y push. Todo viene encendido |
| Lo que se actualiza solo | Todo lo que queda en Actividad (gastos, pagos, miembros, el Plan), las solicitudes para unirse y los recordatorios ◆. Se entera cada persona activa del Plan, también quien hizo el cambio, por si lo tiene abierto en otro dispositivo. No depende de los avisos que cada quien eligió |
| Volver a la app | Un celular corta la conexión de lo que nadie está viendo. Al regresar después de 5 segundos, o al recuperar internet, la app se conecta de nuevo y vuelve a pedir los datos ◆. Mientras no logra conectarse, los pide cada 20 segundos ◆ |
| Leídos | Se marcan todos como leídos al abrir Avisos ◆. Los nuevos se distinguen de los ya vistos |
| Cuánto duran | 60 días ◆. La tarea diaria borra los más viejos. La pantalla muestra los 50 más recientes |
| Tocar un aviso | Lleva a donde se atiende: el gasto en su Plan, Saldos para un pago o un recordatorio, y el Plan para una solicitud, que ahí se acepta o rechaza, o si te aceptaron. Los de amigos llevan a Amigos, y una invitación, a Planes |
| Push | Web Push estándar (RFC 8030, 8291 y 8292) con WebCrypto en el Worker, sin librerías ◆. El texto va cifrado de punta a punta: el servicio de push del navegador no lo puede leer |
| Activar push | En Ajustes, "Avisos en este dispositivo". Se pide permiso solo al tocarlo, nunca al abrir la app. Cada dispositivo se activa por separado, hasta 10 por persona ◆. Si no se puede, dice por qué: faltan las llaves, un iPhone donde la app no se abrió desde su ícono, un iOS anterior al 16.4, un navegador sin push o notificaciones bloqueadas ◆ |
| Cerrar sesión | Apaga el push de ese dispositivo; "En todos mis dispositivos" lo apaga en todos ◆, así un celular perdido deja de mostrar avisos |
| Cuándo sale el push | Al terminar lo que lo causó, la app le pide al Worker que mande los pendientes; la tarea diaria manda lo que haya quedado. Cada vuelta del Worker manda hasta 10 ◆, para no pasar de los 10 ms de procesador ni de las 50 llamadas por vuelta del plan gratis; la tarea diaria da hasta 3 vueltas ◆. Un push que esperó un día ya no sale. Solo queda pendiente si quien lo recibe tiene un dispositivo activado |
| Siempre visible | Cada push muestra un aviso: Safari y Chrome quitan el permiso a quien manda push silenciosos |
| A dónde | Solo a los servicios de push de los navegadores ◆: `fcm.googleapis.com` (Chrome, Edge en Android, Samsung), `updates.push.services.mozilla.com` (Firefox), `*.push.apple.com` (Safari y iPhone) y `*.notify.windows.com` (Edge). Un dispositivo que ya no existe se olvida solo |
| Recordar | Quien está a favor le recuerda a quien debe en el mismo Plan, una vez cada 24 horas por persona. Le llega a quien debe por campanita y push, con lo que debe en total. Solo si esa persona tiene cuenta |
| Recordar por WhatsApp | Abre WhatsApp con un mensaje ya escrito: cuánto, en qué Plan y el link. Sirve también con quien no tiene cuenta. No pasa por la app ni cuenta para el límite |

## 4. Pantallas

| Dónde | Qué tiene |
|---|---|
| Arriba, en todas las pantallas | La campanita, junto a tu foto, con cuántos hay sin leer (9+ si son más). Se queda fija al bajar |
| `/notificaciones` | Regresa a la pantalla desde donde se abrió ◆. Los avisos, del más nuevo al más viejo: ícono, quién y qué, el Plan y hace cuánto. Los nuevos resaltan. Sin avisos, explica qué llegará ahí |
| `/ajustes` | La sección "Avisos": "Avisos en este dispositivo" (activar, desactivar o por qué no se puede) y los cuatro grupos con campanita y push |
| Saldos | En cada deuda a tu favor, "Recordar" y "Por WhatsApp". Si ya recordaste hoy, dice cuándo se puede de nuevo |
| El celular | El aviso push con el título, el texto y el ícono de la app. Al tocarlo abre la pantalla del aviso |

## 5. Datos

| Tabla | Qué guarda |
|---|---|
| `notifications` | `id`, `user_id`, `plan_id` (nulo en los avisos de amigos), `kind`, `entity_id`, `facts` (jsonb: nombres, concepto, monto y moneda), `in_bell`, `push_state` (`none`, `pending`, `sending`, `sent`, `failed`), `created_at`, `read_at` |
| `notification_settings` | Por persona, los cuatro grupos por canal. Sin fila, todo encendido |
| `push_subscriptions` | `id`, `user_id`, `endpoint`, `p256dh`, `auth`, `created_at`, `last_sent_at` |
| `debt_reminders` | `plan_id`, quién recordó, a quién, cuándo: para el límite de 24 horas |

Los avisos los escribe la base de datos al mismo tiempo que la acción: un trigger sobre `activity_log` (gastos y pagos) y otro sobre `join_requests`. Así ninguna pantalla se puede saltar un aviso.

Con otros triggers sobre las mismas tablas, la base de datos avisa a la app que algo cambió: manda un mensaje vacío por el canal privado `person:<id>` de cada persona (Realtime Broadcast), y la app vuelve a pedir lo que tiene a la vista. El mensaje no dice qué cambió: los datos siempre salen de una consulta que pasa por RLS.

**Funciones (RPC):**
- `mark_notifications_read()`, `save_notification_settings(...)`, `save_push_subscription(...)` y `forget_push_subscription(endpoint)`: de cada quien. Sin `endpoint`, olvida todos los dispositivos de esa persona (cerrar sesión en todos).
- `remind_debt(plan_id, member_id)`: revisa que quien llama esté a favor, que la otra persona deba y el límite.
- `claim_pushes(max)` y `finish_pushes(...)`: solo con la llave secreta. Apartan los push pendientes con su destino y anotan cómo terminó cada uno.

## 6. Push

```
acción ─► trigger escribe el aviso (push_state = pending)
         └► la app llama POST /api/push con su sesión ─► claim_pushes(10) con la llave secreta
                                                        ├─► cifra y firma cada uno (WebCrypto)
                                                        └─► servicio de push ─► service worker ─► aviso
Cron diario ─► también manda lo que quedó pendiente
```

- `public/sw.js` es un service worker mínimo: solo muestra el aviso y abre la app al tocarlo. No guarda nada sin conexión.
- Llaves VAPID: la pública es una variable de compilación (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`) y la privada un secreto del Worker (`VAPID_PRIVATE_KEY`). `npm run vapid:dev` hace el par, guarda cada una en su lugar sin enseñarla y vuelve a publicar la versión de desarrollo; `npm run vapid` solo las genera, para producción. Sin ellas, Ajustes dice que los avisos en el dispositivo todavía no están listos y todo lo demás funciona.
- `/api/push` pide sesión y solo manda lo que ya está pendiente: no recibe textos ni destinos de nadie. La atiende el Worker sin despertar a Next.js ([ADR-0001](docs/adr/0001-hosting-cloudflare-supabase.md)).
- Cada push lleva `TTL` de un día y la firma VAPID dice quién lo manda: la página pública del proyecto (`sub`), sin correos ◆. Con llaves que no sirven no se aparta ningún push.
- Lo que responde el servicio de push: 201 entregado; 404 y 410 el dispositivo ya no existe y se olvida; 408, 429 y 5xx se reintenta en la siguiente vuelta; lo demás falla. Un aviso cuenta como enviado si llegó a alguno de los dispositivos.
- La tarea diaria del Worker lee la llave pública de la variable `VAPID_PUBLIC_KEY` (el despliegue la toma de `NEXT_PUBLIC_VAPID_PUBLIC_KEY`) y la privada del mismo secreto.

## 7. Seguridad

- Cada quien ve solo sus avisos y sus dispositivos (RLS). Nadie puede escribir un aviso directamente.
- Un aviso solo nace de algo que la base de datos ya permitió: nadie avisa a otro Plan.
- Cada quien solo puede escuchar su propio canal (política de `realtime.messages`), y nadie puede mandar mensajes por él desde la app.
- Las llaves de push de los dispositivos solo las lee el Worker con la llave secreta.
- Los registros del Worker llevan cuántos push salieron y fallaron, nunca a quién ni qué decían.

## 8. Cómo se prueba

| Qué | Cómo |
|---|---|
| Quién recibe qué, preferencias, límite de recordatorios y permisos | pgTAP (`supabase/tests/notifications.test.sql`) |
| Quién se entera de cada cambio y quién puede escuchar | pgTAP (`supabase/tests/live_changes.test.sql`) |
| Conectarse, reconectarse y qué hacer sin conexión | Vitest (`src/lib/live`). Con Playwright (`e2e/live.spec.ts`): todo cambia solo con los avisos apagados, y también después de que el celular congeló la app |
| Cifrado y firma del push | Vitest con los vectores de prueba de RFC 8291 y una firma VAPID que se verifica |
| Lo que hace el Worker | Vitest con un Supabase y un servicio de push de mentira; el service worker (`public/sw.js`) con un `self` de mentira |
| De punta a punta | Playwright: dos personas en un Plan, la campanita que se enciende sola, leer, preferencias, recordar, y un push que llega cifrado a un servicio de push de mentira (`e2e/fake-push.ts`, que revisa la firma VAPID) y se descifra con las llaves del dispositivo. El service worker recibe un push real por el protocolo de DevTools de Chrome. Las llaves VAPID de las pruebas se hacen en cada corrida |
| Accesibilidad | axe en claro y oscuro, texto al 200 % y 360 px |
| En el celular | [Guía de pruebas](docs/guia-de-pruebas.md), sección 14 |

## 9. Criterios de aceptación

1. Cada acción de §3 avisa a quien debe, una sola vez, nunca a quien la hizo ni a nadie fuera del Plan.
2. La campanita cambia sin recargar cuando llega un aviso, y se apaga al abrir Avisos. Lo que otra persona cambia en un Plan se ve sin recargar, con los avisos encendidos o apagados.
3. Apagar un grupo en un canal hace que ese canal deje de avisarlo.
4. El push llega cifrado, se puede descifrar con las llaves del dispositivo y abre la pantalla correcta.
5. "Recordar" sale una vez cada 24 horas por persona y solo de quien está a favor a quien debe.
6. Sin llaves VAPID todo funciona menos el push, y la app lo dice.
7. 0 violaciones de axe en claro y oscuro, y todo se lee con texto al 200 % en 360 px.
8. CI en verde y el Worker debajo del 80 % de su límite.

## 10. Fuentes

Consultadas el 22 de diciembre de 2026.

- Supabase Realtime, mensajes desde la base de datos: https://supabase.com/docs/guides/realtime/broadcast
- Supabase Realtime, canales privados: https://supabase.com/docs/guides/realtime/authorization
- Límites de Realtime: https://supabase.com/docs/guides/realtime/limits
- Push API: https://developer.mozilla.org/en-US/docs/Web/API/Push_API
- Web Push en iPhone (app en la pantalla de inicio, iOS 16.4+): https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/
- Web Push en Safari (aviso siempre visible, permiso tras un toque, `*.push.apple.com`): https://webkit.org/blog/12945/meet-web-push/
- RFC 8030 (Web Push): https://www.rfc-editor.org/rfc/rfc8030
- RFC 8291 (cifrado): https://www.rfc-editor.org/rfc/rfc8291
- RFC 8292 (VAPID): https://www.rfc-editor.org/rfc/rfc8292
- Límites de los Workers (10 ms de CPU y 50 llamadas por vuelta en el plan gratis): https://developers.cloudflare.com/workers/platform/limits/

## 11. Cambios a esta especificación

1. El 23 de diciembre de 2026, después de que el autor probó la app en un Samsung: las pantallas solo se actualizaban cuando llegaba un aviso a la campanita. Con un grupo apagado, al editar o al eliminar no cambiaba nada, y al regresar a la app la conexión seguía cortada. Ahora cada cambio avisa por un canal propio (§3 y §5).

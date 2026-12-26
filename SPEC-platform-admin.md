# SPEC-platform-admin: panel de la plataforma

> **Estado:** escrita el 22 de diciembre de 2026. Las decisiones marcadas con ◆ las tomó Claude y se pueden cambiar · **Plan:** [tasks/plan.md](tasks/plan.md) · **Módulo:** 12 de 14 (`platform-admin`) · **Depende de:** `receipts`, `notifications`
> Especificación general: [SPEC.md](SPEC.md) §4.10 y §6 · Decisiones que aplica: [ADR-0001](docs/adr/0001-hosting-cloudflare-supabase.md) y [ADR-0003](docs/adr/0003-rls-as-security-boundary.md) · Estilo: [DESIGN.md](DESIGN.md)

## 1. Objetivo

Que el autor sepa cómo va Ya Quedamos sin abrir Supabase ni Cloudflare: cuántos tickets lee la IA y cuánto gasta, qué está fallando y cuánta gente la usa. Que pueda apagar la lectura de tickets o cambiar sus límites desde el celular. Y que, si se acaba el cupo de la IA, se entere por correo y no por las quejas.

## 2. Alcance

**Incluye:**
- La pantalla `/admin`, que solo ve el autor, con números de toda la plataforma.
- El interruptor de la lectura de tickets, sus dos límites y "Reanudar ahora" cuando se pausó por falta de cupo.
- Las alertas abiertas, y cerrarlas a mano.
- Un correo al autor cuando se abre una alerta.
- Un registro de cada corrida de la tarea diaria, para saber si dejó de correr.
- Cuánto espacio queda en Supabase, con alerta al 80 % (se agregó en `launch`, por SPEC §20.9).

**No incluye:**
- Ver a las personas: nombres, correos, Planes o gastos. El panel solo tiene números ◆.
- Bloquear o borrar cuentas, o abrir el registro a más personas: SPEC-identity §11 pide preguntar antes.
- El uso del Worker (procesador, peticiones): eso se ve en el panel de Cloudflare.
- Cobros y cuentas premium.

## 3. Decisiones del módulo

| Tema | Decisión |
|---|---|
| Quién es el autor | Una fila en `private.platform_admins` ◆, en vez de la columna `profiles.is_platform_admin` del borrador de SPEC §9. Así nadie la puede leer ni escribir desde la app, ni siquiera el autor, y nadie más sabe quién es. Se agrega con una línea de SQL en Supabase ([guía de pruebas](docs/guia-de-pruebas.md), 15.1) |
| Qué permite | Ver el panel y cambiar el escaneo. No da acceso a ningún Plan ni a datos de nadie |
| Qué se ve | Solo cuentas totales ◆: ningún número del panel dice quién hizo qué ni en qué Plan |
| Dónde se entra | Ajustes muestra "Panel de la plataforma" solo al autor. A cualquier otra persona, `/admin` le responde igual que una página que no existe ◆ |
| Interruptor | Apagar la lectura de tickets la apaga para todos al momento. Quien quiera escanear ve el mensaje que ya existe ("La lectura de tickets está en pausa") y anota el gasto a mano |
| Límites | Tickets por persona al mes, de 0 a 100 ◆, y lecturas de todos al día, de 0 a 500 ◆. Con 500 al día, el peor mes cuesta unos 37.50 USD. Para más, se cambia la migración |
| Pausa por cupo | El panel dice hasta qué hora está en pausa; "Reanudar ahora" la quita y el siguiente ticket vuelve a probar |
| Alertas | Una por tipo mientras siga abierta, con cuántas veces pasó y cuándo fue la última. Se cierran solas cuando un ticket se lee bien, o a mano con "Ya lo resolví". Cada una dice qué revisar |
| La tarea diaria | Cada corrida completa deja una fila con lo que hizo y qué pasos fallaron ◆. Se guardan las de 60 días. Si la última tiene más de 26 horas, el panel lo muestra como alerta ◆ |
| Espacio | La tarea diaria mide la base de datos (de 500 MB) y las fotos (de 1 GB), que son los topes del plan gratis de Supabase. Al llegar al 80 % abre una alerta para cada una ◆. Se cierra sola cuando vuelve a haber lugar; si se cierra a mano y sigue igual, regresa al día siguiente |
| Correo al autor | Uno cuando se abre una alerta, con todas las que estén nuevas, como mucho uno cada 24 horas ◆: el plan gratis de Resend da 100 correos al día y los códigos para entrar usan el mismo cupo. No se repite cada día mientras siga abierta ◆ |
| De quién sale | De `onboarding@resend.dev` ◆: sin dominio propio, Resend solo le escribe al correo dueño de la cuenta, que es el del autor. Con el dominio (`launch`) cambia la variable `ALERT_EMAIL_FROM` |
| A quién | Al correo de la cuenta de cada autor. Lo lee el Worker con la llave secreta en el momento de mandarlo, y no se guarda en ningún otro lado |
| Quién lo manda | La ruta de escaneo, en cuanto se abre la alerta; si no pudo, la tarea diaria. Si Resend falla, la alerta queda pendiente de correo y se vuelve a intentar. Sin `RESEND_API_KEY` no sale, y el panel muestra la alerta igual |
| Gasto de la IA | En neuronas, la medida de Cloudflare: 9,091 por millón de tokens de entrada y 27,273 por millón de salida, contra las 10,000 gratis de cada día ◆ (SPEC §6). No hay costo en dinero. La cuenta exacta está en Cloudflare, en Workers AI |
| Personas activas | Quien hizo algo que quedó en Actividad en los últimos 30 días ◆. Entrar a la app no cuenta |
| Días y meses | En la hora del centro de México, como los límites de escaneo |
| Actualizar | Al abrir la pantalla y con "Actualizar"; no en tiempo real ◆ |

## 4. Pantallas

| Dónde | Qué tiene |
|---|---|
| `/ajustes` | Solo para el autor, una fila "Panel de la plataforma" que lleva a `/admin` |
| `/admin`, Alertas | Las abiertas: qué pasó, qué revisar, cuántas veces y desde cuándo, y "Ya lo resolví". La tarea diaria atrasada también sale aquí. Sin alertas, "Todo en orden" |
| `/admin`, Lectura de tickets | Si está encendida, apagada o en pausa (y hasta cuándo), el interruptor, "Reanudar ahora" y los dos límites, que se cambian en una hoja |
| `/admin`, Uso de la IA | Hoy y este mes, contra sus límites; una gráfica de tickets por día de los últimos 30 días, también como tabla; los errores del mes por tipo; tokens y neuronas gastadas |
| `/admin`, Personas y Planes | Cuentas (y nuevas en 30 días), personas activas en 30 días, Planes abiertos y con movimiento en 30 días, y archivados |
| `/admin`, Avisos push | Dispositivos con push encendido, y push enviados y fallidos en 30 días |
| `/admin`, Espacio | Cuánto ocupan la base de datos y las fotos, con su porcentaje del plan gratis |
| `/admin`, Tarea diaria | La última corrida: cuándo, qué hizo y si algo falló |

## 5. Datos

| Tabla | Qué guarda |
|---|---|
| `private.platform_admins` | `user_id` (se borra con la cuenta) y `created_at` |
| `private.platform_alerts` | Lo que ya tenía, y `emailed_at`: cuándo salió su correo |
| `private.scan_settings` | Lo que ya tenía, y `updated_at` |
| `private.daily_runs` | `ran_at`, `created`, `paused`, `photos`, `forgotten`, `pushed` y `failed` (los pasos que fallaron) |

**Funciones (RPC):**
- `am_i_platform_admin()`: de cualquier persona con sesión; solo dice sí o no de sí misma.
- `platform_overview()`, `update_scan_settings(is_on, monthly_per_person, daily_total)`, `resume_scans()` y `resolve_platform_alert(alert_id)`: solo el autor. A cualquier otra persona le responden `not_allowed`.
- `run_daily_tasks()`, que ya existía, empieza por medir el espacio (`private.watch_free_space()`).
- `claim_alert_email()`, `release_alert_email(alert_ids)` y `record_daily_run(report)`: solo con la llave secreta.

`platform_overview()` devuelve un solo JSON con todos los números de §4: una vuelta a la base de datos por pantalla.

## 6. Correo al autor

```
finish_receipt_scan abre una alerta ─► la ruta de escaneo llama claim_alert_email() con la llave secreta
                                         ├─ nada: no hay alerta nueva, ya salió uno en 24 h o no hay autor
                                         └─ alertas + correos ─► POST https://api.resend.com/emails
                                                                  └─ si falla ─► release_alert_email()
tarea diaria ─► mide el espacio y abre o cierra sus alertas
             ─► claim_alert_email() otra vez, por si quedó una pendiente
```

- `claim_alert_email()` aparta en una sola operación las alertas abiertas que no han tenido correo, si en las últimas 24 horas no salió ninguno. Dos escaneos al mismo tiempo no mandan dos correos.
- El correo es texto: qué pasó, qué revisar y el link a `/admin`. Si es de la lectura de tickets, también qué hizo la app (la pausó una hora y vuelve a probar sola).
- Lleva `Idempotency-Key` con las alertas y la hora en que se apartaron: si la petición se repite, Resend no lo manda dos veces.
- Variables del Worker: `RESEND_API_KEY` (secreto), `ALERT_EMAIL_FROM` (opcional) y `SITE_URL` (la dirección de la app, para el link; el despliegue la pone).
- Los registros del Worker dicen si el correo salió y con qué código respondió Resend; nunca a quién.

## 7. Seguridad

- La base de datos decide todo (ADR-0003): cada función del panel revisa que quien llama esté en `private.platform_admins`. La pantalla no decide nada.
- Nadie se vuelve autor desde la app: solo con SQL, como dueño de la base de datos.
- El panel nunca recibe nombres, correos ni nada de un Plan: `platform_overview()` solo devuelve números.
- El correo del autor solo lo lee el Worker con la llave secreta, para mandar la alerta.
- La llave de Resend solo vive en el Worker.

## 8. Cómo se prueba

| Qué | Cómo |
|---|---|
| Quién puede qué, límites, alertas, correo una vez cada 24 horas y los números del panel | pgTAP (`supabase/tests/platform_admin.test.sql` y, para el espacio, `free_plan_space.test.sql`) |
| El correo y el registro de la tarea diaria | Vitest con un Resend y un Supabase de mentira |
| La gráfica | La misma pieza que las gráficas de un Plan, con sus pruebas |
| De punta a punta | Playwright: el autor ve el panel, apaga la lectura y otra persona lo ve al escanear, cambia los límites, reanuda la pausa y cierra una alerta; cualquier otra persona ve "no existe" en `/admin` y no tiene la fila en Ajustes. Como el interruptor es de todos, estas pruebas corren al final, cuando las demás ya terminaron |
| Accesibilidad | axe en claro y oscuro, texto al 200 % y 360 px |
| En el celular | [Guía de pruebas](docs/guia-de-pruebas.md), sección 15 |

## 9. Criterios de aceptación

1. Solo el autor ve `/admin` y sus números; cualquier otra persona ve lo mismo que en una página que no existe, y la base de datos le niega cada función.
2. Ningún dato del panel dice quién es una persona ni de qué Plan se trata.
3. Apagar la lectura la apaga para todos al momento y encenderla la regresa; los límites cambian lo que le queda a cada quien.
4. Una alerta nueva le manda un correo al autor, como mucho uno cada 24 horas, y si Resend falla se vuelve a intentar.
5. Cada corrida de la tarea diaria queda registrada, y el panel avisa si dejó de correr.
6. 0 violaciones de axe en claro y oscuro, y todo se lee con texto al 200 % en 360 px.
7. CI en verde y el Worker debajo del 80 % de su límite.
8. Al llegar al 80 % de la base de datos o de las fotos se abre una alerta y sale el correo, antes de que alguien se quede sin poder guardar.

## 10. Fuentes

Consultadas el 22 de diciembre de 2026.

- Resend, mandar un correo (`POST /emails`, `Idempotency-Key`): https://resend.com/docs/api-reference/emails/send-email
- Resend, `resend.dev` solo le escribe al correo de la cuenta: https://resend.com/docs/knowledge-base/403-error-resend-dev-domain
- Resend, errores: https://resend.com/docs/api-reference/errors
- Resend, límites (10 por segundo; 100 al día y 3,000 al mes en el plan gratis): https://resend.com/docs/knowledge-base/account-quotas-and-limits

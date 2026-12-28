# Especificación: Ya Quedamos

> **Estado:** aprobada, v1.0 · **Fecha:** 17 de diciembre de 2026
> Es un documento vivo: si una decisión cambia, se actualiza aquí primero. Cada módulo tiene además su propia especificación (`SPEC-<id>.md`), que se escribe antes de programarlo.

## 0. Resumen

**Ya Quedamos** es una web app gratuita (PWA, pensada primero para celular) para dividir gastos entre personas. Un usuario crea un **Plan** (un viaje, la casa de roomies, una fiesta) e invita a sus amigos con un link que el admin debe aprobar. Ahí se registran gastos, a mano o escaneando el ticket con IA, y la app calcula quién le debe a quién con el menor número de transferencias. Además es un proyecto de portafolio: el repositorio es público en GitHub desde el primer commit.

## 1. Objetivo

- **Problema:** dividir gastos en grupo genera cuentas confusas, olvidos y desconfianza ("¿ya te pagué?").
- **Para quién:** grupos de amigos (viajes, salidas), roomies (gastos recurrentes), parejas y cualquier grupo en México y Latinoamérica.
- **Qué lo distingue:** es gratis y está en español. Escanea tickets con IA y permite dividir por artículo. Las invitaciones son seguras y cada pago lo confirma quien lo recibe.
- **Para el autor:** un proyecto de portafolio con historial de commits real y código profesional y documentado.
- **Éxito:** ver la sección 20.

## 2. Decisiones tomadas

| Tema | Decisión |
|---|---|
| Uso | Por igual para eventos que terminan y para gastos continuos |
| Plataforma | PWA mobile-first: se puede instalar y usa la cámara |
| Idioma y moneda | Interfaz en español neutro latinoamericano. Cada Plan elige su moneda al crearse (MXN por defecto), sin conversión entre monedas |
| Nombre de la "cuenta compartida" | **Plan** |
| Formas de dividir | Partes iguales, montos exactos, porcentajes, porciones y por artículo del ticket |
| Pagadores | Un gasto puede tener uno o varios pagadores |
| Límites del plan gratis | 30 escaneos con IA por usuario al mes y 50 miembros por Plan. Más miembros (eventos grandes) será función premium |
| Pagos entre miembros | Se registran a mano y los confirma quien recibe. La app nunca mueve dinero |
| Deudas | Simplificadas por defecto, con vista de detalle |
| Extras | Historial de actividad, categorías y gráficas, gastos recurrentes, exportar a Excel/PDF |
| Login | Google, código por correo, y correo + contraseña. **No hay login por WhatsApp** |
| Participantes sin usuario | Sí, como "miembros pendientes" que la persona puede reclamar después |
| Invitaciones | Link con expiración y aprobación del admin. Se puede compartir por WhatsApp |
| Permisos | Cada quien edita o borra lo que registró; el admin puede todo |
| IA de tickets | Un modelo de Cloudflare (Workers AI), dentro de su cupo gratis de cada día ([ADR-0005](docs/adr/0005-read-tickets-in-cloudflare.md)). El código queda listo para cambiar de proveedor |
| Datos que extrae la IA | Total, tienda, fecha y hora, artículos (cantidad y precio), impuestos, propina y descuentos, y una categoría sugerida |
| Foto del ticket | Se guarda comprimida como comprobante |
| Límite de IA | 30 escaneos gratis por usuario al mes; más en premium (a futuro) |
| Alerta de cuota | Si se acaba el cupo gratis de la IA, llega un correo al autor y aparece un aviso en su panel de administrador |
| Hosting | Cloudflare para la app y Supabase para base de datos, login y archivos |
| Framework | Next.js + TypeScript |
| Alcance | Todo sale junto en el lanzamiento. Se construye módulo por módulo, en orden y sin fechas límite |
| Cobro futuro | Freemium: lo esencial gratis para siempre y un premium barato |
| Dominio | Dirección gratuita mientras se desarrolla y dominio propio antes de abrir a otras personas |
| Diseño | "Premium accesible": tema claro y oscuro (automático), entre elegante y juvenil colorido, sin irse a lo muy tech ni a lo muy corporativo |
| Imágenes de la landing | Capturas y videos reales de la app con Planes de prueba (datos ficticios), grabados cuando el panel esté terminado. Sin más ilustración que el ticket |
| Tono | Neutro latinoamericano |
| Notificaciones | Campanita en la app, correo, push (PWA) y recordatorios de deuda |
| Repositorio | `Rurbis/ya-quedamos`, público desde el inicio, con licencia "todos los derechos reservados". Código y commits en inglés, README bilingüe |
| Pruebas locales | Docker Desktop (ya instalado) para correr Supabase en la computadora y las pruebas de RLS |
| Desarrollo | Claude escribe todo el código; el autor prueba, revisa y decide |

## 3. Glosario y roles

- **Usuario:** persona que inició sesión en Ya Quedamos.
- **Plan:** un grupo de gastos compartidos (lo que al principio llamamos "cuenta"). Tiene nombre, emoji, moneda y miembros.
- **Miembro:** participante de un Plan. Hay dos tipos:
  - **Con usuario:** una persona registrada.
  - **Pendiente:** solo un nombre ("Tío Juan") que agregó un admin para repartir gastos. Si después se registra, reclama ese lugar y se queda con sus gastos.
- **Admin del Plan:** quien lo creó y a quien este promueva. Siempre hay al menos uno.
- **Gasto:** algo que pagó un miembro y que se reparte entre varios.
- **Pago (liquidación):** el registro de que un miembro le pagó a otro para saldar una deuda.
- **Saldo:** lo que un miembro pagó menos lo que le toca pagar. Si es positivo, le deben; si es negativo, debe.
- **Admin de la plataforma:** el autor. Ve el uso de la IA y las alertas.

## 4. Funcionalidades

Antes de programar cada módulo se escribe su propia especificación (`SPEC-<módulo>.md`). Esta sección dice lo que cada uno debe cumplir.

### 4.1 Login y perfil (`identity`)
- Se entra con Google, con un código por correo, o con correo y contraseña (con opción de "olvidé mi contraseña"). Crear una cuenta tiene su propio botón y su propia pantalla.
- Cloudflare Turnstile, un anti-bots gratuito, protege el registro y el inicio de sesión.
- El perfil tiene nombre visible, foto opcional y tema (automático, claro u oscuro). Las preferencias de notificaciones llegan en `notifications`.
- **Eliminar cuenta** borra los datos personales. En los Planes la persona aparece como "Usuario eliminado" para no romper las cuentas de los demás.

### 4.2 Planes y miembros (`plans`)
- Al crear un Plan se elige nombre, emoji y moneda. La moneda ya no se puede cambiar después del primer gasto.
- "Mis Planes" muestra cada Plan con el saldo del usuario en él.
- En el plan gratis un Plan tiene como máximo **50 miembros**, contando a los pendientes. Los Planes más grandes, para eventos, serán una función premium.
- El admin puede editar el Plan, agregar miembros pendientes, promover a otro admin, sacar a miembros con saldo en $0, y archivar o reabrir el Plan.
- Un Plan sin gastos se puede eliminar. Se queda **30 días en la papelera**, de donde un admin lo recupera o lo borra para siempre. Uno con gastos se archiva, para no borrar las cuentas de los demás.
- Un **Plan archivado** queda en solo lectura. La app sugiere archivar cuando todos los saldos están en $0 ("¡Ya quedaron!").
- Un Plan donde todos quedaron en $0 sale de "Tus Planes" y pasa solo a la sección "Ya quedaron". Sigue abierto, y con otro gasto regresa.
- Un miembro solo puede salirse si su saldo está en $0. El último admin tiene que ceder el rol antes de salir.

### 4.3 Invitaciones (`invitations`)
- El admin crea un link que expira en 1, 7 o 30 días (7 por defecto) y lo puede revocar.
- El link se puede copiar, **compartir por WhatsApp** con un mensaje ya escrito o compartir con el menú nativo del celular.
- Quien abre el link inicia sesión y solo ve el nombre del Plan y quién lo invita, nunca montos. Toca "Solicitar unirme" y queda en espera.
- El admin aprueba o rechaza. Al aprobar puede vincular a la persona con un miembro pendiente ("es Tío Juan"), y esa persona se queda con sus gastos.
- Si el link es inválido, ya venció o fue revocado, se muestra siempre el mismo mensaje genérico, sin revelar si el Plan existe.
- **Sin link:** un admin también puede invitar a sus amigos y a la gente de sus otros Planes. Ahí decide la persona invitada, y al aceptar entra directo (módulo `friends`).

### 4.4 Gastos (`ledger`)
- Cada gasto tiene descripción, monto, fecha, quién pagó, entre quiénes se divide, categoría y nota. Puede llevar la foto del ticket.
- **Varios pagadores:** un gasto lo puede pagar una persona o varias (Ana puso $500 y Luis $300 de la misma cuenta de $800). Lo que puso cada pagador debe sumar exactamente el total; la app muestra cuánto falta.
- Formas de dividir:
  - **Iguales.**
  - **Montos exactos:** la app muestra cuánto falta por asignar.
  - **Porcentajes:** deben sumar 100 %.
  - **Porciones:** por ejemplo, Luis cuenta 2 y los demás 1.
  - **Por artículo:** cada quien paga lo que pidió. Los artículos vienen del ticket o se escriben a mano (sección 6).
- **Redondeo:** las partes siempre suman exactamente el total. Los centavos que sobran se reparten con el método del residuo mayor, siempre en el mismo orden.
- **Permisos:** edita o borra quien registró el gasto o un admin. Lo que se borra va a una papelera dentro del historial y un admin lo puede restaurar.
- **Historial de actividad:** todos los miembros lo ven. Registra quién creó, editó (con el cambio, por ejemplo "$300 → $350"), borró o restauró cada gasto, además de los pagos y los cambios de miembros. Nadie lo puede editar ni borrar.
- **Categorías fijas:** Comida y restaurantes, Súper, Transporte, Gasolina, Hospedaje, Entretenimiento, Servicios (luz, internet…), Renta, Compras, Salud y Otros.

### 4.5 Saldos y pagos (`balances`)
- **Saldo de cada miembro** = lo que pagó − lo que le toca + los pagos que hizo − los pagos que recibió. Solo cuentan los pagos confirmados.
- **Regla que siempre se cumple:** la suma de todos los saldos de un Plan es 0.
- **Vista simplificada (la que sale por defecto):** muestra pocas transferencias. El algoritmo hace que el que más debe le pague al que más le deben, y así sucesivamente; con n personas salen como máximo n−1 transferencias.
- **Vista detallada:** muestra de dónde sale el saldo de cada persona, gasto por gasto y pago por pago.
- **Pagos:**
  - Si quien paga registra "Le pagué $X a Ana", el pago queda *por confirmar* hasta que Ana lo confirma o lo rechaza.
  - Si quien recibe registra "Ana me pagó $X", queda confirmado de inmediato, porque quien recibe es el que arriesga.
  - Si quien recibe no tiene cuenta o ya no está en el Plan, lo confirma un admin.
  - Solo los pagos confirmados cambian los saldos.

### 4.6 Tickets con IA (`receipts`)
Se describe en la sección 6.

### 4.7 Estadísticas y exportar (`insights`)
- Gráficas del Plan: cuánto se gastó por categoría, por persona y a lo largo del tiempo.
- Exportar el Plan a Excel (.xlsx) y a PDF, con gastos, división, saldos y pagos. El archivo se genera en el navegador para no gastar CPU del servidor.
- El detalle está en [SPEC-insights](SPEC-insights.md).

### 4.8 Gastos recurrentes (`recurring`)
- Son plantillas de gasto que se repiten cada semana, cada quincena o cada mes en un día fijo.
- Se crean solas a las 06:00 (hora del centro de México) con una tarea programada (Cron Trigger de Cloudflare), y se avisa a los miembros.
- Quien la creó o un admin la puede pausar, editar o eliminar.
- Esa misma tarea diaria evita que Supabase pause el proyecto por inactividad y borra las fotos de tickets que ya no son de ningún gasto.
- El detalle está en [SPEC-recurring](SPEC-recurring.md). El aviso a los miembros llega con `notifications`.

### 4.9 Notificaciones (`notifications`)
- **Todo se actualiza solo:** lo que alguien cambia en un Plan se ve en los demás dispositivos sin recargar (Supabase Realtime), sin importar qué avisos eligió cada quien.
- **Campanita en la app.** Avisa de:
  - un nuevo gasto;
  - una solicitud para unirse (solo a los admins);
  - un pago por confirmar;
  - un pago confirmado o rechazado;
  - un gasto recurrente creado;
  - una solicitud de amistad o una invitación a un Plan, y cuando las aceptan.
- **Push (PWA):** las mismas notificaciones llegan al celular si el usuario da permiso. En iPhone hay que instalar la PWA en la pantalla de inicio. Van cifradas para cada dispositivo (Web Push con WebCrypto en el Worker) y solo a los servicios de push de los navegadores.
- **Correo (Resend):** el plan gratis da **100 correos al día** y 3,000 al mes, y ese cupo también lo usan los códigos de login. Por eso el correo se usa para el login y los avisos importantes. El resumen diario es opcional y viene desactivado. Los avisos por correo esperan al dominio propio, que se compra en `launch` ◆: sin él solo se le puede escribir al dueño de la cuenta de Resend.
- **Recordatorio de deuda:**
  - Botón "Recordar": manda campanita y push al deudor, máximo una vez cada 24 h por persona.
  - Botón "Recordar por WhatsApp": abre WhatsApp con un mensaje ya escrito y el link al Plan.
- Cada usuario elige qué avisos recibe por cada canal.
- El detalle está en [SPEC-notifications](SPEC-notifications.md).

### 4.10 Panel de la plataforma (`platform-admin`)
- Solo lo ve el autor; para cualquier otra persona `/admin` es una página que no existe ◆. Muestra los escaneos de IA por día y por mes, los errores, los tokens y las neuronas gastadas, las personas y Planes activos, los push, la tarea diaria y las alertas abiertas. Todo son conteos: nada dice quién es una persona ni de qué Plan se trata ◆.
- Desde ahí el autor apaga o enciende la lectura de tickets para todos y cambia sus límites (de 0 a 100 tickets por persona al mes y de 0 a 500 lecturas al día ◆).
- **Alerta de cuota de IA:** si Cloudflare responde que se acabó el cupo del día, o que el modelo no sirve:
  - le llega un correo al autor (máximo uno cada 24 h), con Resend desde su dirección de prueba hasta que haya dominio ◆;
  - aparece un aviso en este panel, que el autor cierra con "Ya lo resolví";
  - la lectura se pausa una hora con un mensaje amable para los usuarios, y registrar gastos a mano sigue funcionando. El autor la puede reanudar antes.
- El detalle está en [SPEC-platform-admin](SPEC-platform-admin.md).

### 4.11 Página principal y legales (`landing`)
- **Secciones:**
  - una portada con la app dentro de un celular y el botón "Crear mi primer Plan";
  - cómo funciona, en 3 pasos;
  - las funciones (tickets con IA, cinco formas de dividir, saldos simplificados, pagos confirmados, historial);
  - para quién es (viajes, roomies, parejas, fiestas);
  - seguridad y privacidad;
  - preguntas frecuentes;
  - un último llamado a la acción;
  - un pie de página con el aviso de privacidad, los términos y el link al repo de GitHub.
- Aviso de privacidad conforme a la ley mexicana de datos personales (LFPDPPP) y Términos de uso. Conviene que alguien con conocimiento legal los revise antes del lanzamiento.
- SEO: metadatos, imagen para compartir en redes (Open Graph) y sitemap. La landing se genera como página estática.
- PWA: manifest, íconos y un botón "Instalar la app". En iPhone, el botón enseña los pasos del menú Compartir.
- El detalle y las decisiones están en [SPEC-landing.md](SPEC-landing.md).

### 4.12 Pantallas (las URLs en español, el código en inglés)

| Ruta | Pantalla |
|---|---|
| `/` | Página principal |
| `/privacidad`, `/terminos` | Legales |
| `/entrar` | Entrar a tu cuenta (Google regresa a `/entrar/listo`) |
| `/crear-cuenta` | Crear una cuenta: la misma pantalla con la otra opción elegida |
| `/contrasena` | Recuperar, crear o cambiar la contraseña |
| `/bienvenida` | Nombre y foto, la primera vez |
| `/planes` | Tus Planes, Ya quedaron, Archivados y Papelera, cada uno en su sección |
| `/planes/nuevo` | Crear un Plan |
| `/planes/[id]` | El Plan, con pestañas Gastos · Saldos y accesos a Escanear, Invitar, Gráficas y Actividad. Escanear un ticket y agregar, ver y editar un gasto son hojas sobre esta pantalla |
| `/planes/[id]/actividad` | Historial del Plan y papelera de gastos |
| `/planes/[id]/ajustes` | Miembros, invitaciones, solicitudes, recurrentes, archivar |
| `/unirse/[token]` | Aceptar una invitación |
| `/amigos` | Amigos, solicitudes, sugerencias de tus Planes, tu link y tu código QR |
| `/amigo/[clave]` | Agregar a la persona de ese link |
| `/notificaciones` | Centro de notificaciones |
| `/ajustes` | Perfil, tema, notificaciones, eliminar cuenta |
| `/admin` | Panel de la plataforma (solo el autor) |

### 4.13 Amigos (`friends`)
- Dos personas se agregan desde un Plan que comparten, o con el link o el código QR de cada quien. Siempre hay una solicitud, y la otra persona la acepta. No hay buscador: revelaría quién tiene cuenta.
- El perfil de una persona dice su nombre, su foto, desde cuándo son amigos y los Planes que tienen en común. Nunca su correo, sus otros Planes ni cuánto debe.
- Quitar a un amigo o bloquear a alguien no cambia ningún Plan, y no se le avisa.
- El detalle está en [SPEC-friends](SPEC-friends.md).

## 5. Seguridad y privacidad

**La regla base:** los permisos los impone la base de datos, no solo la interfaz. Aunque alguien manipule la página, no puede ver ni tocar un Plan que no es suyo.

- **Row Level Security (RLS) en todas las tablas.** Por ejemplo:
  - solo los miembros activos de un Plan leen sus datos;
  - solo quien creó el gasto o un admin lo pueden editar;
  - solo quien recibe un pago lo puede confirmar;
  - el historial no se puede editar ni borrar;
  - nadie puede cambiar su propio rol (`role`), ni darse de alta como autor de la plataforma.
- **Las operaciones de varios pasos van en una sola transacción** (funciones de Postgres): crear un gasto con su división, aprobar una solicitud o reclamar un lugar. La base de datos verifica que la división sume el total.
- **Tokens de invitación:** 32 bytes aleatorios, y en la base de datos solo se guarda su hash SHA-256. Vencen, se pueden revocar y cada usuario tiene un límite de intentos por hora.
- **Fotos de tickets:**
  - Se guardan en un bucket privado, en `{planId}/{id}.jpg`.
  - Solo los miembros las ven, y siempre con URLs firmadas de corta duración.
  - Antes de subirlas se borran los metadatos EXIF, que pueden traer la ubicación GPS.
  - El servidor valida el tipo real del archivo y su tamaño.
- **Secretos:**
  - Viven en las variables de entorno de Cloudflare y Supabase, nunca en el repo.
  - En el repo va `.env.example`, nunca `.env`.
  - Se activan el escaneo de secretos de GitHub y la protección al hacer push.
  - La llave secreta de Supabase (`service_role`, o la nueva `sb_secret_…`) solo se usa en el servidor y para lo indispensable (cron y alertas).
- **Sesiones:** Supabase Auth con PKCE y cookies seguras (`@supabase/ssr`).
- **Encabezados HTTP:** CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy` y `Permissions-Policy` (la cámara solo se permite dentro de la app).
- **Límites contra abusos:** en escaneos (por usuario y un tope global diario), recordatorios, intentos de invitación y creación de Planes.
- **Dinero:** siempre se guarda como entero en la unidad mínima (centavos), nunca como decimal de punto flotante.
- **Privacidad:**
  - El aviso de privacidad lista a los servicios que procesan datos: Supabase, Cloudflare, Google (para entrar), Resend, GitHub (solo el respaldo semanal, que guarda cifrado) y los servicios de push de los navegadores (Google, Mozilla, Apple y Microsoft), que reciben los avisos push cifrados y no los pueden leer.
  - A la IA solo se le manda la foto sin metadatos, la moneda del Plan y la fecha de hoy. Nunca nombres ni correos.
  - Al eliminar la cuenta se borran los datos personales.
- **Respaldos:** el plan gratis de Supabase no hace respaldos automáticos. Cada domingo se hace uno cifrado, en un repositorio privado y **nunca** en el público, y se recupera en una base vacía para comprobar que sirve ([ops/backup](ops/backup/README.md)).

## 6. Escaneo de tickets con IA

**Cómo funciona:**

1. **Capturar:** el botón "Escanear ticket" abre la cámara trasera en el celular; en computadora se sube un archivo. Acepta JPG, PNG, WebP y HEIC (los HEIC se convierten en el navegador).
2. **Preparar, en el navegador:** se reduce la imagen a unos 2.4 millones de puntos (así un ticket largo se sigue leyendo), se comprime a menos de 400 KB y se le quitan los metadatos EXIF.
3. **Analizar, en el servidor:** una ruta del servidor le pasa la imagen a la IA de Cloudflare y le pide la respuesta en un formato JSON estricto.
4. **Validar:** la respuesta se revisa contra el esquema (con Zod) y se comprueba que cuadre:
   - artículos + impuestos + propina − descuentos ≈ total (menos de un peso de diferencia no importa);
   - la fecha no está en el futuro;
   - la moneda coincide con la del Plan.

   Lo dudoso o que no cuadra se dice con palabras, junto al campo donde se corrige.
5. **Revisar:** aparece un formulario ya lleno que se puede editar, con este aviso: *"Esta información fue leída por inteligencia artificial y puede contener errores, sobre todo en precios y cantidades. Revísala antes de guardar."* **Nada se guarda sin que el usuario confirme**; la foto se sube al bucket privado hasta ese momento.
6. **Dividir:** se puede usar cualquiera de las formas (iguales, montos, porcentajes, porciones) o **por artículo**:
   - cada miembro marca lo que consumió;
   - un artículo compartido se divide entre quienes lo marcaron;
   - descuento, propina, impuestos y otros cargos se pueden escribir y cambiar, y se reparten según el subtotal de cada quien;
   - no se puede guardar con artículos sin asignar; se asignan a alguien o a "todos".

**Para no gastar lecturas de más** ([SPEC-receipts](SPEC-receipts.md) §3):
- Un ticket que se escanea y no se guarda queda como borrador en el teléfono. Al volver a Escanear se puede continuar o descartar, con un aviso de que esa lectura ya se usó.
- Antes de leer, la app revisa si esa misma foto ya está en el Plan y enseña el gasto que la tiene. Quien esté seguro de que es otro ticket lo escanea igual.
- Otra foto del mismo ticket no se puede reconocer: por eso la hoja muestra los tickets recientes del Plan y, después de leer, avisa si ya hay un gasto por el mismo monto y de esos días.

**Datos que se extraen:** tienda, fecha, moneda, artículos (nombre, cantidad e importe), impuestos que se suman, propina, descuentos, total, categoría sugerida y qué no se leía bien.

**Proveedor y costos:**
- Los lee un modelo abierto en Workers AI, de Cloudflare, que no guarda las fotos ni las usa para entrenar. Es gratis hasta 10,000 neuronas al día; al acabarse deja de responder hasta las 00:00 UTC y no cobra ([ADR-0005](docs/adr/0005-read-tickets-in-cloudflare.md)).
- El modelo es `@cf/google/gemma-4-26b-a4b-it`: gasta de 20 a 50 neuronas por ticket. Se cambia con una variable de entorno, después de medir con `npm run eval:receipts`.
- **Protecciones para que el cupo alcance:**
  1. un límite de 30 escaneos por usuario al mes;
  2. un tope diario global de 100 lecturas dentro de la app;
  3. el plan gratis de Cloudflare, sin tarjeta: no puede cobrar;
  4. un interruptor en `/admin` para apagar el escaneo.
- **Cambiar de proveedor:** el código usa una interfaz `ReceiptParser` con un adaptador por proveedor (Cloudflare ahora; el de Gemini está listo), y cuál se usa lo decide una variable de entorno. Cambiar de modelo no obliga a tocar el resto de la app.
- **Seguridad:** el texto del ticket se trata como dato, nunca como instrucción. La IA no tiene herramientas ni acceso a nada más, y su respuesta siempre se valida contra el esquema.
- **Medir la precisión:** el autor juntará 20–30 fotos de tickets reales con sus valores correctos. Con ellas se comparan modelos y prompts antes del lanzamiento.

## 7. Arquitectura y stack

```
Navegador / PWA ─┬─► Cloudflare Workers (Next.js con OpenNext)
                 │     ├─ pantallas prerenderizadas, servidas desde la caché de assets estáticos
                 │     ├─ rutas de servidor solo para lo que usa llaves secretas: escaneo IA, push, alertas
                 │     ├─ Cron Trigger diario (recurrentes + mantener Supabase activo)
                 │     ├──► Supabase con la llave secreta (solo cron y alertas)
                 │     ├──► Workers AI, de Cloudflare (dentro del cupo gratis)
                 │     └──► Resend (correos de login y avisos)
                 │
                 └─► Supabase con la sesión del usuario: Postgres + RLS, Auth, Storage, Realtime
                       (lecturas directas y funciones de Postgres por RPC)
```

**Cómo se arman las pantallas** ([ADR-0001](docs/adr/0001-hosting-cloudflare-supabase.md)). En el plan gratis de Workers cada petición tiene 10 ms de CPU, y renderizar el panel en el servidor con Supabase pasa de ese límite. Por eso:

1. **Pantallas.** Toda pantalla se prerenderiza (`force-static`) y el Worker la entrega desde la caché de assets estáticos sin arrancar Next.js. Los datos se leen en el navegador directamente de Supabase, y RLS es la frontera de seguridad.
2. **Escrituras con reglas.** Las acciones de varios pasos o con reglas (crear un gasto con su división, aceptar una invitación, confirmar un pago) son funciones de Postgres que el navegador llama por RPC, no rutas del Worker.
3. **Rutas del Worker.** Solo para lo que usa llaves secretas: escaneo con IA, push, cron y alertas. Las dos que llama el navegador (`/api/push` y `/api/receipts/scan`) las atiende el Worker sin despertar a Next.js, y es Supabase quien valida la sesión en cada una.
4. **Sin `proxy.ts` global.** El cliente de Supabase del navegador renueva la sesión.
5. **Volver a medir.** Hecho en `launch` con las pantallas reales: medianas de 1 a 5 ms y ningún error 1102 en 1,120 visitas. La primera visita a un Worker recién despertado puede llegar a 20 ms, y Cloudflare la dejó pasar siempre (ADR-0001). Se mide otra vez con `npm run cpu`; si aparecen errores 1102, se propone Workers Paid.

| Capa | Elección | Nota |
|---|---|---|
| Framework | Next.js (App Router) + TypeScript estricto | La versión estable vigente al empezar |
| Despliegue | Cloudflare Workers con `@opennextjs/cloudflare` | Ver la sección 8 y ADR-0001 |
| Interfaz | Tailwind CSS + componentes accesibles propios, sobre `<dialog>` y los controles del navegador | Sin librería de componentes, para que no parezca plantilla |
| Formularios y validación | Formularios de React y Zod para lo que llega de fuera (la IA, las rutas del Worker, los links) | Lo que llega a la base de datos lo validan además las restricciones y funciones de Postgres |
| Base de datos y login | Supabase (Postgres, Auth, Storage, Realtime) | Migraciones SQL versionadas con la CLI de Supabase |
| IA | Workers AI con la conexión propia del Worker, detrás de la interfaz `ReceiptParser` | Sin llave ni librería: es una sola petición y así el Worker no crece |
| Correo | Resend, como SMTP de Supabase Auth y para las alertas del autor | Plantillas en HTML (`supabase/templates/`), sin librería |
| Push | Web Push (VAPID) + service worker | Cifrado y firma propios con WebCrypto: funciona en Workers y no agrega librerías ([SPEC-notifications](SPEC-notifications.md)) |
| Gráficas | HTML y CSS con los colores del sistema, sin librería | Son barras: así pesan casi nada ([SPEC-insights](SPEC-insights.md)) |
| Avisos en pantalla | Sonner | |
| Código QR | `uqr` | Sin dependencias; solo se descarga al abrir tu link ([SPEC-friends](SPEC-friends.md)) |
| Animación | CSS (resortes con `linear()`) y `<ViewTransition>` de React, sin librería | Respetando `prefers-reduced-motion` |
| Excel/PDF | Se generan en el navegador: jsPDF + jsPDF-AutoTable y un escritor propio de .xlsx sobre fflate | Se descargan solo al pedir un archivo |
| Pruebas | Vitest, Playwright, pgTAP | |
| CI | GitHub Actions | |

**Entornos:**
- **Local:** Supabase corriendo en Docker y Next.js en la computadora.
- **Desarrollo:** un proyecto gratuito de Supabase y un Worker de Cloudflare en la dirección gratuita `workers.dev`.
- **Producción:** un segundo proyecto de Supabase y el Worker final con el dominio propio. Se crean en el módulo `launch`, cuando ya existe el cron diario que evita que el proyecto se pause.

## 8. Hosting gratuito: límites y riesgos

| Servicio | Límite gratuito que importa | Riesgo | Plan |
|---|---|---|---|
| Cloudflare Workers | 100,000 peticiones al día y **10 ms de CPU por petición** (el tiempo esperando a la base de datos o a la IA no cuenta). Tamaño: 64 MiB sin comprimir; desde el 4 de septiembre de 2026 ya no hay límite comprimido | Que el render de Next.js pase de 10 ms. **Medido:** renderizar el panel en el servidor usa 13–22 ms de mediana; las pantallas prerenderizadas, de 1 a 5 ms. El Worker pesa el 9.9 % del límite | Pantallas armadas en el navegador y rutas del Worker solo para secretos (sección 7 y [ADR-0001](docs/adr/0001-hosting-cloudflare-supabase.md)). Medido otra vez en `launch`, sin errores 1102; si aparecen, Workers Paid ($5 USD al mes, requiere aprobación) |
| Supabase | 500 MB de base de datos por proyecto, 1 GB de archivos, 50,000 usuarios activos al mes y 2 proyectos activos. **Se pausa tras 7 días sin actividad** y **no hace respaldos automáticos** | Que se pause, que se llene el espacio de fotos o perder datos | El cron diario lo mantiene activo y mide el espacio: al 80 % de la base o de las fotos (~4,000–6,000 tickets) le avisa al autor en `/admin` y por correo. Entonces las fotos se mueven a Cloudflare R2 o se borran las más viejas. Hay un respaldo semanal propio ([ops/backup](ops/backup/README.md)) |
| Resend | 100 correos al día y 3,000 al mes | Que un día con muchos logins acabe el cupo | Google como forma principal de entrar y los avisos sobre todo por campanita y push. Si la app crece, un plan de pago de correo. **Para mandar correos a otras personas hace falta un dominio propio verificado**, así que el dominio se compra antes de abrir a otros usuarios, no al lanzar |
| Workers AI | 10,000 neuronas al día para toda la cuenta de Cloudflare: de 200 a 400 tickets | Que se acabe el cupo del día | Los topes y alertas de la sección 6 |
| Dominio | — | — | Comprarlo antes de la beta con otras personas (por los correos) |

Las cifras vienen de la documentación pública a diciembre de 2026 y se vuelven a revisar al configurar cada servicio.

## 9. Modelo de datos (borrador)

Las tablas van en inglés, igual que el código. Los montos se guardan como `bigint` en centavos.

| Tabla | Campos principales |
|---|---|
| `profiles` | `id` (= `auth.users.id`), `display_name`, `avatar_path`, `theme` |
| `plans` | `id`, `name`, `emoji`, `currency` (ISO 4217), `status` (active/archived/trashed), `created_by`, `last_activity_at`, `trashed_at`; sin gastos va a la papelera y se borra a los 30 días, con gastos se archiva |
| `plan_members` | `id`, `plan_id`, `user_id` (nulo = miembro pendiente), `display_name`, `avatar_path`, `role` (admin/member), `status` (active/left/removed/deleted), `position` (orden de llegada, da el color) |
| `plan_invites` | `id`, `plan_id`, `token_hash`, `created_by_member_id`, `created_at`, `expires_at`, `revoked_at`, `name`, `ending`, `max_people` |
| `join_requests` | `id`, `plan_id`, `user_id`, `invite_id`, `status` (pending/approved/rejected/cancelled), `member_id` (el lugar que recibió), `decided_by_member_id`, `created_at`, `decided_at` |
| `plan_member_invites` | `id`, `plan_id`, `person_id`, `created_by_member_id`, `claimed_member_id`, `status` (pending/accepted/declined/cancelled), `created_at`, `expires_at`, `decided_at`: las invitaciones sin link ([SPEC-friends](SPEC-friends.md)) |
| `friendships`, `friend_requests`, `friend_settings`, `user_blocks` | Quién es amigo de quién, las solicitudes, el link de cada quien y a quién bloqueó ([SPEC-friends](SPEC-friends.md)) |
| `expenses` | `id`, `plan_id`, `description`, `amount_minor`, `spent_on`, `category`, `split_method`, `notes`, `version`, `created_by_member_id`, `deleted_at`, `deleted_by_member_id`, `receipt_path` (la foto del ticket), `recurring_id` (el gasto recurrente que lo anotó, si fue así) |
| `expense_payers` | `plan_id`, `expense_id`, `member_id`, `amount_minor`; lo de todos los pagadores suma el total del gasto |
| `expense_splits` | `plan_id`, `expense_id`, `member_id`, `amount_minor`, `weight` (el porcentaje o la porción original) |
| `expense_items` | `plan_id`, `expense_id`, `position`, `kind`, `name`, `amount_minor`: los artículos de un gasto que se divide así, y su descuento, propina, impuestos y otros cargos |
| `expense_item_members` | `plan_id`, `expense_id`, `position`, `member_id`: quién tomó cada artículo |
| `settlements` | `id`, `plan_id`, `from_member_id`, `to_member_id`, `amount_minor`, `status` (pending/confirmed/rejected/cancelled), `created_by_member_id`, `decided_by_member_id`, `created_at`, `decided_at` |
| `recurring_expenses` | `id`, `plan_id`, lo mismo que un gasto (`description`, `amount_minor`, `category`, `notes`, `split_method`, `payers`, `split`, `items`), `frequency` (weekly/fortnightly/monthly), `anchor_on`, `next_on`, `paused_at`, `pause_reason`, `created_by_member_id`, `version` ([SPEC-recurring](SPEC-recurring.md)) |
| `activity_log` | `id`, `plan_id`, `actor_member_id`, `action`, `entity_type`, `entity_id`, `changes` (jsonb), `created_at`; solo admite inserciones |
| `notifications` | `id`, `user_id`, `plan_id` (nulo en los avisos de amigos), `kind`, `entity_id`, `facts` (jsonb: lo que dice el aviso, como era en ese momento), `in_bell`, `push_state`, `created_at`, `read_at`; duran 60 días ([SPEC-notifications](SPEC-notifications.md)) |
| `notification_settings` | `user_id` y los cuatro grupos por canal (campanita y push); sin fila, todo encendido |
| `push_subscriptions` | `id`, `user_id`, `endpoint`, `p256dh`, `auth`, `created_at`, `last_sent_at`; hasta 10 por persona |
| `debt_reminders` | `plan_id`, `from_member_id`, `to_member_id`, `created_at`: para recordar una vez cada 24 horas |
| `private.receipt_scans` | `user_id`, `outcome`, `model`, tokens y fechas de cada lectura con IA; nunca la foto ni lo que decía |
| `private.scan_settings` | Si el escaneo está encendido, sus límites, la pausa cuando se acaba el crédito y cuándo cambió |
| `entitlements` | `user_id`, `tier` (free/premium), `valid_until`; queda listo para el cobro futuro |
| `private.platform_alerts` | `id`, `kind`, `times`, `created_at`, `last_seen_at`, `resolved_at`, `emailed_at` |
| `private.platform_admins` | `user_id`: quién ve el panel de la plataforma. En una tabla privada y no en `profiles` ◆, para que nadie pueda darse de alta desde la app ([SPEC-platform-admin](SPEC-platform-admin.md)) |
| `private.daily_runs` | `ran_at` y lo que hizo cada vuelta de la tarea diaria, con los pasos que fallaron; duran 60 días |

Los saldos no se guardan: se calculan con los gastos, las divisiones y los pagos confirmados.

## 10. Dirección de diseño

**Concepto: "premium accesible".** Se siente elegante y confiable como una app de finanzas, y cálido y con color como una app social. Sin irse a lo muy tech, a lo muy corporativo ni a lo muy juvenil.

- **Claro y oscuro con el mismo cuidado.** Se ajusta solo al tema del celular y también hay selector manual.
  - Claro: fondo lila, tarjetas crema y texto color tinta.
  - Oscuro: violeta muy profundo (no negro puro) con superficies suaves.
- **Color con orden:**
  - un color de marca protagonista, el violeta;
  - una paleta secundaria viva de 5 o 6 colores para los avatares de los miembros, las categorías y las gráficas. Ahí está lo "juvenil colorido", pero controlado.
- **Tipografía:**
  - títulos con personalidad en la landing;
  - texto muy fácil de leer en la app;
  - **números tabulares** en los montos, para que las cifras queden alineadas.
- **Formas:** esquinas muy redondas (18 a 32 px) y botones en forma de pastilla. Solo lo que flota lleva sombra, y solo en el tema claro. Nada de vidrio esmerilado. El degradado violeta a magenta se usa en tres lugares: la tarjeta principal, la entrada y la celebración. Las tarjetas de los Planes llevan otros tres, según tu saldo: verde, naranja y azul noche.
- **Un personaje propio:** un ticket con cara que cambia de ánimo según lo que falta por pagar. El nombre se escribe siempre "Ya Quedamos", con mayúsculas, también en el logo.
- **Movimiento con propósito:** rebotes cortos, cifras que ruedan cuando cambia un saldo, una entrada breve al abrir la app y una celebración a pantalla completa cuando se salda un Plan ("¡Ya quedaron!"). Si el celular pide menos movimiento, solo hay desvanecidos.
- **App pensada primero para celular:**
  - navegación en la parte de abajo;
  - un botón "+" con dos acciones: gasto manual o escanear ticket;
  - los formularios son hojas que suben desde abajo.
- **Accesibilidad WCAG 2.2 AA** en los dos temas: contraste, foco visible, lectores de pantalla y botones de al menos 44 px.
- **Imágenes de la landing:** capturas y videos cortos de la app real dentro de un marco de celular, usando Planes de prueba con datos ficticios. Se graban cuando el panel esté terminado; Playwright permite grabarlos siempre igual, en claro y en oscuro. La única ilustración es el ticket.

**Proceso:**
1. Explorar **3 direcciones visuales** sobre la pantalla principal de la app (paleta, tipografía, composición) y elegir una. La app es lo que más se usa; la landing toma el mismo estilo con más expresión. Elegida el 18 de diciembre de 2026: **violeta y crema**, inspirada en la app Buckme de GTA VI y en Nu, sin usar sus logos, personajes ni letras. Reemplaza al estándar en índigo.
2. Formalizar el sistema de diseño en `DESIGN.md` con sus tokens (colores, tipografía, espaciado, radios, sombras) para claro y oscuro.
3. Aplicarlo al panel, pantalla por pantalla.
4. Al final, construir la landing con capturas reales de la app.

## 11. Monetización (diseñada, sin implementar)

- **Gratis para siempre:** Planes de hasta 50 miembros, gastos, todas las formas de dividir, saldos, pagos, historial, notificaciones y 30 escaneos de IA al mes.
- **Premium** (precio de ejemplo por validar: $29–49 MXN al mes, o anual con descuento):
  - más escaneos de IA;
  - Planes de más de 50 miembros, para eventos grandes;
  - exportar a Excel/PDF;
  - estadísticas avanzadas;
  - temas o personalización.
- En el lanzamiento todo es gratis, salvo los límites de 30 escaneos al mes y 50 miembros por Plan. La tabla `entitlements` y una función `hasFeature(user, feature)` permiten pasar funciones a premium sin reescribir nada.
- El proveedor de pagos (Stripe, Mercado Pago u otro) se decide cuando llegue el momento.

## 12. Repositorio y portafolio

- **GitHub público desde el primer commit:** `Rurbis/ya-quedamos`.
- **Licencia "All rights reserved"** (archivo `LICENSE` propietario): el código se puede ver, pero no reutilizar. Por ser público, GitHub permite verlo y hacer fork dentro de su plataforma; la licencia prohíbe usarlo fuera de eso.
- **Commits:**
  - en inglés y con [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `test:`, `docs:`…);
  - pequeños y atómicos;
  - salen con tu nombre como autor y la línea `Co-Authored-By: Claude`, que indica que se escribieron con IA;
  - usan tu correo privado de GitHub (`…@users.noreply.github.com`), que sigue contando en tu gráfica de contribuciones sin publicar tu correo personal en el historial.
- **Flujo:** una rama por módulo o funcionalidad, luego un Pull Request con descripción, luego el CI en verde, y entonces el merge. Así el historial muestra un proceso profesional.
- **README bilingüe** (primero inglés, luego español): captura o GIF, demo en vivo, funciones, stack, diagrama de arquitectura, cómo correrlo, decisiones y roadmap.
- **Decisiones documentadas** en `docs/adr/` (ADR):
  - el hosting;
  - el proveedor de IA y la interfaz intercambiable;
  - el dinero en centavos;
  - las invitaciones con aprobación;
  - RLS como frontera de seguridad.
- GitHub Actions con badges, Dependabot y escaneo de secretos.

## 13. Mapa de módulos y orden de construcción

| # | Módulo (`id`) | Qué incluye | Depende de |
|---|---|---|---|
| 1 | `foundation` | Repo público, Next.js + TS, lint y formato, CI, Supabase dev/prod, **prueba de despliegue en Cloudflare**, manejo de secretos | — |
| 2 | `design-system` | 3 direcciones visuales y la elegida, `DESIGN.md`, tokens claro/oscuro, componentes base, layout mobile-first | foundation |
| 3 | `identity` | Login (Google, código por correo, contraseña), Turnstile, SMTP con Resend, perfil, eliminar cuenta | foundation, design-system |
| 4 | `plans` | Planes, miembros, roles, miembros pendientes, archivar | identity |
| 5 | `invitations` | Links, solicitudes, aprobación, reclamar lugar, compartir por WhatsApp | plans |
| 6 | `ledger` | Gastos, 4 formas de dividir, categorías, papelera, historial de actividad | plans |
| 7 | `balances` | Saldos, simplificación, detalle, pagos con confirmación | ledger |
| 8 | `receipts` | Cámara y subida, foto del ticket en el gasto, compresión, almacenamiento, Gemini, revisión, división por artículo, cuota, alertas | ledger |
| 9 | `insights` | Gráficas, exportar Excel/PDF | ledger, balances |
| 10 | `recurring` | Gastos recurrentes, Cron Trigger | ledger |
| 11 | `notifications` | Campanita, push, recordatorios (el correo espera al dominio) | balances, invitations |
| 12 | `platform-admin` | Panel del autor, interruptor y límites de la IA, alertas por correo, registro de la tarea diaria | receipts, notifications |
| 13 | `landing` | Página principal, legales, SEO, instalar la PWA | design-system y capturas reales |
| 14 | `launch` | Dominio, auditoría de seguridad, rendimiento, README final, publicación | todos |
| 15 | `friends` | Amigos, perfil, link y código QR, invitar a un Plan sin link. Lo pidió el autor durante las pruebas | invitations, notifications |

**Orden:** se construye en el orden de la tabla y todo se publica junto al terminar `launch`. `friends` se agregó después, antes de publicar.

**Antes de cada módulo:**
1. Se escribe su `SPEC-<id>.md`.
2. Se divide en tareas (`tasks/plan.md`, `tasks/todo.md`).

Desde el 19 de diciembre de 2026 el autor pidió avanzar módulo por módulo sin esperar su aprobación. Cada especificación marca las decisiones que tomó Claude, y lo que el autor debe probar se acumula en la [guía de pruebas](docs/guia-de-pruebas.md).

## 14. Skills por etapa

| Etapa | Skills | Para qué |
|---|---|---|
| Definición (ahora) | `spec-driven-development` | Este documento y la especificación de cada módulo |
| | `interview-me`, `idea-refine` | Si surge una duda de fondo sobre el producto |
| | `documentation-and-adrs` | Registrar las decisiones de arquitectura (ADRs) |
| Plan y tareas | `planning-and-task-breakdown` | Dividir cada módulo en tareas que se puedan verificar |
| Reglas de calidad | `constraint-driven-development` | `CONSTRAINTS.md` con cobertura, accesibilidad y rendimiento, para que nadie baje la barra |
| Git y portafolio | `git-workflow-and-versioning` | Commits atómicos, ramas, PRs, versiones y changelog |
| CI/CD | `ci-cd-and-automation` | GitHub Actions y despliegue a Cloudflare |
| Documentación oficial | `source-driven-development` | Revisar Next.js, OpenNext, Supabase y Cloudflare contra su documentación vigente, porque cambian rápido |
| Base de datos y seguridad | `security-and-hardening` | RLS, tokens de invitación, OWASP, privacidad |
| | `api-and-interface-design` | Funciones de Postgres, rutas del servidor, interfaz `ReceiptParser` |
| Lógica de dinero | `test-driven-development` | División, redondeo, saldos y simplificación: primero la prueba, luego el código |
| | `doubt-driven-development` | Revisión crítica del algoritmo de saldos y del modelo de permisos |
| Implementación | `incremental-implementation`, `context-engineering` | Avanzar en pasos pequeños y verificables |
| | `frontend-ui-engineering` | Componentes accesibles y responsivos |
| Diseño de la landing | `taste-skill` | Direcciones de arte para páginas públicas (no sirve para el panel) |
| | `frontend-design`, `ui-ux-pro-max` | Paletas, tipografías y composición |
| | Playwright | Grabar capturas y videos de la app con Planes de prueba |
| Diseño del panel | `impeccable` | Sistema de diseño (`DESIGN.md`, tokens, claro/oscuro) y la interfaz del producto |
| | `emil-design-eng`, `apple-design` | Pulido, hojas que suben desde abajo, gestos en celular |
| | `ask-sonner` | Avisos en pantalla (toasts) |
| | `dataviz` | Gráficas por categoría y por persona |
| Animación | `animate`, `animation-performance`, `find-animation-opportunities` | Micro-animaciones fluidas y ligeras |
| Revisión | `code-review-and-quality` | Revisar cada PR |
| | `break-ui` | Probar con datos extremos: nombres larguísimos, montos enormes, 50 miembros |
| | `web-design-guidelines` | Accesibilidad y buenas prácticas de interfaz |
| | `browser-testing-with-devtools`, Playwright | Probar en un navegador real |
| Lanzamiento | `security-audit` | Auditoría completa antes de abrir al público |
| | `performance-optimization` | Core Web Vitals y los límites de CPU del Worker |
| | `observability-and-instrumentation` | Errores y métricas en producción |
| | `shipping-and-launch` | Checklist de lanzamiento |

(`claude-api` solo se usaría si algún día el escaneo se cambia a un modelo de Claude.)

## 15. Comandos

```bash
npm ci                              # instalar dependencias
npx supabase start                  # Supabase local (requiere Docker)
npm run dev                         # servidor local de desarrollo
npm run build                       # build de producción, con la lista de scripts de cada página
npm run preview                     # build + correrlo local en el runtime de Cloudflare
npm run lint                        # ESLint
npm run format                      # Prettier
npm run typecheck                   # tsc --noEmit
npm test                            # pruebas unitarias (Vitest)
npm run test:coverage               # pruebas con cobertura
npm run test:e2e                    # pruebas de punta a punta (Playwright)
npm run test:worker                 # las rutas con llaves, en el runtime de Cloudflare
npm run lighthouse                  # Lighthouse en celular (después de build)
npm run eval:receipts               # precisión de la IA con tickets reales (gasta créditos)
npm run cpu                         # CPU del Worker publicado, durante un minuto
npm run captures                    # capturas y video de la página principal
npm run vapid                       # un par de llaves nuevas para los avisos push
npm run vapid:dev                   # lo mismo, y las pone en la versión de desarrollo
npx supabase migration new <nombre> # nueva migración SQL
npx supabase db push                # aplicar migraciones al proyecto enlazado
npx supabase test db                # pruebas de la base de datos (pgTAP, requiere Docker)
npm run db:types                    # tipos de TypeScript a partir de las migraciones
```

Se publica desde GitHub, no con un comando: [docs/produccion.md](docs/produccion.md).

## 16. Estructura del proyecto

```
ya-quedamos/
├─ src/
│  ├─ app/
│  │  ├─ (site)/                 # página principal, privacidad y términos
│  │  ├─ (auth)/                 # entrar, bienvenida, contraseña y unirse con un link
│  │  ├─ (app)/                  # planes, notificaciones, ajustes y admin
│  │  ├─ api/                    # push y lectura de tickets, para `next start` y las pruebas
│  │  └─ diseno/                 # catálogo de componentes y Planes de ejemplo
│  ├─ components/
│  │  ├─ ui/                     # botones, campos, hojas, diálogos, ticket, celebración
│  │  └─ <dominio>/              # plan/, expenses/, settlements/, receipts/, recurring/...
│  ├─ lib/                       # la lógica, en funciones puras con su prueba al lado (`*.test.ts`)
│  │  ├─ money/                  # división, redondeo, saldos y simplificación
│  │  ├─ ai/                     # ReceiptParser y sus adaptadores: Cloudflare y Gemini
│  │  ├─ worker/                 # las rutas con llaves secretas, que atiende el Worker
│  │  ├─ daily/                  # la tarea diaria
│  │  ├─ supabase/               # cliente del navegador y tipos de la base de datos
│  │  └─ <dominio>/              # plans/, invitations/, expenses/, push/, export/...
│  └─ styles/                    # tokens y estilos globales
├─ worker.js                     # lo que corre en Cloudflare: rutas con llaves, Next.js y tarea diaria
├─ supabase/
│  ├─ migrations/                # SQL: tablas, RLS, funciones
│  ├─ templates/                 # los correos de entrada
│  ├─ seed.sql                   # datos de prueba (nunca reales)
│  └─ tests/                     # pruebas pgTAP de RLS y de cada función
├─ e2e/                          # Playwright, con una IA y un servicio de push de mentira
├─ evals/receipts/               # precisión de la IA; las fotos reales viven fuera del repo
├─ captures/                     # las capturas y el video de la página principal
├─ scripts/                      # scripts estrictos, ajustes de publicación, íconos, llaves VAPID, CPU
├─ ops/backup/                   # respaldo semanal cifrado y cómo recuperarlo
├─ docs/                         # ADRs, auditoría, producción y guía de pruebas
├─ tasks/                        # plan y tareas de cada módulo
├─ public/                       # service worker, íconos, imágenes
├─ .github/workflows/            # CI y publicación
└─ SPEC.md · SPEC-<id>.md · PRODUCT.md · DESIGN.md · CONSTRAINTS.md · README.md · LICENSE
```

## 17. Estilo de código

- TypeScript estricto y sin `any`. ESLint + Prettier.
- Código, nombres, comentarios y commits en inglés; los textos de la interfaz en español.
- Archivos en `kebab-case`, componentes en `PascalCase`, funciones y variables en `camelCase`, tablas y columnas en `snake_case`.
- Los montos siempre son enteros en centavos con el sufijo `Minor` (`amountMinor`). Solo se les da formato al mostrarlos (`Intl.NumberFormat("es-MX", { style: "currency", currency })`).
- La lógica de negocio vive en funciones puras dentro de `src/lib/`; los componentes solo muestran datos y llaman a esas funciones.

Así se ve el estilo esperado, con la función central de reparto:

```ts
// src/lib/money/allocate.ts

/**
 * Splits `totalMinor` (an amount in centavos) in proportion to `weights`
 * using the largest-remainder method, so the parts always add up to the total.
 * Ties go to the lower index, so the same input always gives the same result.
 *
 * allocate(10_000, [1, 1, 1]) → [3334, 3333, 3333]
 */
export function allocate(totalMinor: number, weights: readonly number[]): number[] {
  if (!Number.isSafeInteger(totalMinor) || totalMinor < 0) {
    throw new RangeError("totalMinor must be a non-negative safe integer");
  }
  if (weights.length === 0 || weights.some((w) => !Number.isSafeInteger(w) || w < 0)) {
    throw new RangeError("weights must be a non-empty list of non-negative integers");
  }
  const weightSum = weights.reduce((sum, w) => sum + w, 0);
  if (weightSum === 0) {
    throw new RangeError("at least one weight must be positive");
  }

  // Integer math only: money never goes through floating point.
  const shares = weights.map((weight, index) => {
    const product = totalMinor * weight;
    if (!Number.isSafeInteger(product)) {
      throw new RangeError("amount too large to split safely");
    }
    const rest = product % weightSum;
    return { index, part: (product - rest) / weightSum, rest };
  });

  const parts = shares.map((share) => share.part);
  let leftover = totalMinor - parts.reduce((sum, part) => sum + part, 0);

  const byLargestRest = [...shares].sort((a, b) => b.rest - a.rest || a.index - b.index);
  for (const { index } of byLargestRest) {
    if (leftover === 0) break;
    parts[index] += 1;
    leftover -= 1;
  }
  return parts;
}
```

## 18. Estrategia de pruebas

| Nivel | Herramienta | Qué cubre | Meta |
|---|---|---|---|
| Unitarias | Vitest | `lib/money` (división, redondeo, saldos, simplificación), validaciones y el parser de IA con respuestas simuladas | Cobertura ≥ 95 % en `lib/money` y ≥ 80 % en `lib/` |
| Propiedades | Vitest + fast-check | Reglas que siempre deben cumplirse: las partes suman el total, los saldos de un Plan suman 0 y la simplificación no cambia lo que debe cada quien | Siempre en CI |
| Seguridad de datos | pgTAP (`supabase test db`) | Cada política RLS: un no-miembro no lee nada, un miembro no edita gastos ajenos y solo quien recibe confirma un pago | Todas las tablas |
| Punta a punta | Playwright | Registro → crear Plan → invitar → aprobar → gasto → escanear (con IA simulada) → pagar → confirmar → saldos en 0 | Los flujos críticos, en celular y en escritorio |
| Precisión de la IA | Script manual con 20–30 tickets reales | Precisión por campo y comparación entre modelos | Se corre a mano porque consume créditos |
| Accesibilidad y rendimiento | Lighthouse CI + axe | La landing y las pantallas principales | Ver la sección 20 |

En cada PR y al integrar a `main` el CI corre lint, typecheck, pruebas unitarias, build, pgTAP, las pruebas de punta a punta y Lighthouse.

## 19. Límites para Claude

- **Siempre:**
  - escribir las pruebas antes de la lógica de dinero;
  - activar RLS en cada tabla nueva;
  - validar con Zod todo lo que llega a las rutas del Worker, y con restricciones y funciones de Postgres todo lo que llega a la base de datos;
  - manejar los montos en centavos;
  - hacer commits pequeños con Conventional Commits;
  - actualizar esta especificación cuando cambie una decisión;
  - revisar la documentación oficial antes de usar una API.
- **Preguntar primero antes de:**
  - agregar dependencias importantes;
  - cambiar el hosting, el proveedor de IA o el modelo de datos ya aprobado;
  - hacer cualquier cosa que cueste dinero (activar facturación, comprar el dominio, contratar un plan de pago);
  - borrar datos en producción;
  - reescribir el historial de Git;
  - cambiar la licencia o la visibilidad del repo.
- **Nunca:**
  - subir secretos o el archivo `.env` al repo;
  - usar la llave secreta de Supabase en el navegador;
  - desactivar RLS;
  - guardar dinero como decimales de punto flotante;
  - mover dinero real;
  - guardar un gasto leído por la IA sin que el usuario lo confirme;
  - mandar datos de usuarios a servicios que no estén en el aviso de privacidad;
  - borrar o saltarse pruebas que fallan para que pase el CI;
  - subir respaldos de la base de datos al repo.

## 20. Criterios de éxito (para lanzar)

1. Un usuario nuevo puede registrarse, crear un Plan, invitar por WhatsApp, aprobar a un amigo y registrar un gasto en menos de 2 minutos.
2. Registrar un gasto a mano toma menos de 30 segundos en el celular.
3. Con el set de tickets de prueba, la IA acierta total, tienda y fecha en al menos el 90 % de los tickets legibles, y los artículos en al menos el 80 %.
4. Las pruebas de RLS demuestran que un no-miembro no puede leer ni modificar nada de un Plan, y que un miembro no puede editar gastos ajenos ni confirmar pagos que no recibió.
5. Pasan las pruebas de propiedades: las divisiones suman el total y los saldos de cada Plan suman 0.
6. La landing en celular saca en Lighthouse al menos 90 en Rendimiento, 95 en Accesibilidad, 95 en Buenas prácticas y 95 en SEO, con LCP menor a 2.5 s y CLS menor a 0.1.
7. La PWA se puede instalar en Android y en iPhone, y la cámara funciona en los dos.
8. Los dos temas (claro y oscuro) cumplen WCAG 2.2 AA.
9. El costo mensual es de $0 (sin contar el dominio) con hasta ~1,000 usuarios activos al mes, y el sistema avisa antes de llegar a cualquier límite.
10. El repo es público y tiene README bilingüe, capturas, demo en vivo, ADRs, CI en verde y licencia.

## 21. Preguntas resueltas (17 de diciembre de 2026)

1. **Varios pagadores:** sí. Un gasto puede tener uno o varios pagadores.
2. **Escaneos gratis:** 30 por usuario al mes.
3. **Miembros por Plan:** 50 en el plan gratis. Más miembros, para eventos grandes, será función premium.
4. **Quién agrega miembros pendientes:** solo los admins.
5. **Imágenes de la landing:** no habrá ilustraciones. Se usarán capturas y videos de la app con Planes de prueba cuando el panel esté terminado.
6. **Docker Desktop:** ya está instalado. Se usará para Supabase local y las pruebas de RLS.
7. **GitHub:** usuario `Rurbis`, repositorio `ya-quedamos`.
8. **Autoría de los commits:** tu nombre como autor, tu correo privado de GitHub y la línea `Co-Authored-By: Claude`.
9. **Metas de precisión de la IA:** 90 % en total, tienda y fecha, y 80 % en artículos.

## 22. Fuentes consultadas (diciembre de 2026)

- Gemini y Google AI Pro: [Google AI plans y la API](https://ai.google.dev/gemini-api/docs/google-ai-plans) · [Créditos de Google Cloud en AI Studio](https://blog.google/innovation-and-ai/technology/developers-tools/google-cloud-credits-gdp-ai-studio/) · [Términos adicionales de la API de Gemini](https://ai.google.dev/gemini/terms) · [Política de registro de datos](https://ai.google.dev/gemini-api/docs/logs-policy)
- Cloudflare: [Límites de Workers](https://developers.cloudflare.com/workers/platform/limits/) · [Precios de Workers](https://developers.cloudflare.com/workers/platform/pricing/) · [Precios de Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) · [Uso de los datos en Workers AI](https://developers.cloudflare.com/workers-ai/platform/data-usage/)
- Supabase: [Precios y límites](https://supabase.com/pricing) · [Facturación](https://supabase.com/docs/guides/platform/billing-on-supabase)
- Resend: [Límites de cuenta](https://resend.com/docs/knowledge-base/account-quotas-and-limits) · [Precios](https://resend.com/pricing)

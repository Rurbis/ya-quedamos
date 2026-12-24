# SPEC-identity: Registro, inicio de sesión y perfil

> **Estado:** aprobada el 18 de diciembre de 2026 y construida el 19 de diciembre de 2026; falta la prueba del autor (criterio 16) · **Plan:** [tasks/archive/identity-plan.md](tasks/archive/identity-plan.md) · **Módulo:** 3 de 14 (`identity`) · **Depende de:** `foundation`, `design-system`
> Especificación general: [SPEC.md](SPEC.md) §4.1 y §5 · Decisiones que aplica: [ADR-0001](docs/adr/0001-hosting-cloudflare-supabase.md) y [ADR-0003](docs/adr/0003-rls-as-security-boundary.md) · Estilo: [DESIGN.md](DESIGN.md)

## 1. Objetivo

Que una persona entre a Ya Quedamos en menos de un minuto desde su celular, que nadie más pueda entrar a su cuenta ni ver sus datos, y que pueda borrar su cuenta cuando quiera sin pedírselo a nadie.

Es el primer módulo que guarda datos de personas. Por eso aquí nace también la forma de probar la seguridad: cada tabla con sus reglas y cada regla con su prueba.

## 2. Alcance

**Incluye:**
- Entrar y registrarse con Google, con un código por correo o con correo y contraseña, y recuperar la contraseña.
- Protección contra bots con Cloudflare Turnstile.
- La pantalla de bienvenida: nombre y foto opcional.
- El perfil en Ajustes: nombre, foto, tema, contraseña, cerrar sesión y eliminar cuenta.
- Que las pantallas de la app pidan iniciar sesión y te regresen a donde ibas.
- Los correos en español con nuestro estilo.
- La primera tabla (`profiles`), el espacio para las fotos de perfil, sus reglas de seguridad y sus pruebas en el CI.

**No incluye:**
- Las preferencias de notificaciones. SPEC.md las pone en el perfil, pero todavía no hay nada que notificar: llegan en `notifications`.
- Que tus amigos vean tu nombre y tu foto, y el "Usuario eliminado" dentro de un Plan: llegan en `plans`, cuando existan los Planes.
- El aviso de privacidad y los términos: llegan en `landing`. Mientras no existan, la dirección de la versión de desarrollo no se comparte (sección 4).
- Comprar el dominio, cambiar el correo de la cuenta, verificación en dos pasos y entrar con Apple o Facebook.

## 3. Lo que necesito de ti

Nada de esto cuesta dinero. Claude prepara cada panel en tu Chrome y tú pegas las llaves secretas: **ninguna pasa por el chat**.

| Cuándo | Qué | Para qué |
|---|---|---|
| Listo | Aprobar esta especificación, incluidos los cambios de la sección 10 (18 de diciembre de 2026) | No escribo código antes |
| A la mitad | En **Google Cloud**, crear el acceso "Entrar con Google" y pegar sus dos llaves en Supabase | Sin eso no existe el botón de Google. El mismo proyecto servirá después para Gemini |
| A la mitad | En **Cloudflare**, crear un widget de Turnstile. La llave secreta va a Supabase; la pública me la puedes pasar | Protección contra bots |
| A la mitad | Crear tu cuenta gratuita de **Resend** y pegar su llave en Supabase | Mandar los correos |
| Al final | Seguir la [guía de pruebas](docs/guia-de-pruebas.md) en tu celular | Google no se puede probar de forma automática |

## 4. Decisiones del módulo

| Tema | Decisión |
|---|---|
| Orden en la pantalla | Primero "Continuar con Google" (un toque y no gasta correos), luego el correo con código, y la contraseña detrás de "Usar contraseña" |
| Registrarse o entrar | Dos opciones a la vista en la misma pantalla, "Entrar" y "Crear cuenta", cada una con su dirección. Cambian las palabras y no lo que pasa: desde las dos se entra a la cuenta que ya existe o se crea la que falta. Así quien se equivoca de opción entra igual y nada delata quién tiene cuenta. Lo pidió el autor el 23 de diciembre de 2026: con una sola pantalla no encontró dónde registrarse |
| Cuál se abre | "Crear cuenta" si alguien viene de "Crear mi primer Plan" o de una invitación en un dispositivo donde nadie ha entrado ◆. En los demás casos, "Entrar" |
| Último usado | La forma con la que se entró la última vez lleva la etiqueta "Último usado". Se guarda solo en ese dispositivo: dice cómo se entró, nunca quién, y se borra al eliminar la cuenta ◆ |
| Código, no enlace | El correo trae un código de 6 dígitos. Un enlace se abriría en el navegador y no en la app instalada, y algunos correos abren los enlaces solos y los gastan. El mismo código sirve para confirmar la cuenta y para recuperar la contraseña. Dura 10 minutos y sirve una vez |
| Contraseña | Al menos 10 caracteres, sin exigir símbolos ni mayúsculas, y se rechazan las más comunes. Para cambiarla hace falta un código nuevo, y se cierran las demás sesiones |
| Mismo correo, misma cuenta | Si entras con Google y luego con un código al mismo correo, es la misma cuenta. Supabase solo las une si el correo está confirmado |
| Mensajes que no delatan | La app nunca dice si un correo está registrado: los mensajes son iguales en los dos casos |
| Bots | Turnstile protege registro, entrada, código y recuperación. Casi siempre es invisible. Lo revisa Supabase, no nuestra pantalla |
| Pantallas privadas | `/planes`, `/notificaciones` y `/ajustes` revisan la sesión en el navegador y, si no hay, mandan a `/entrar` y regresan después. Solo se aceptan rutas de la propia app, para que nadie use ese regreso para llevarte a otro sitio. La protección real es la base de datos: sin sesión no entrega nada |
| Bienvenida | Solo la primera vez: "¿Cómo te dicen tus amigos?", con el nombre de Google ya escrito si entraste por ahí. La foto es opcional |
| Nombre | De 1 a 40 caracteres, sin espacios de más. Lo revisa también la base de datos |
| Foto | Se recorta en cuadro y se reduce a 256 × 256 px en el celular antes de subirla, lo que además borra la ubicación y otros metadatos. Se guarda en un espacio privado, máximo 100 KB. La foto de Google no se copia |
| Tema | La elección Automático / Claro / Oscuro se guarda en el perfil y te sigue a otros dispositivos |
| Cerrar sesión | En este dispositivo o en todos. Está en Ajustes y en el menú que se abre al tocar tu foto, que también dice de quién es la cuenta y lleva a Ajustes |
| Eliminar cuenta | Desde Ajustes, en dos pasos: lee qué se borra y escribe ELIMINAR. Si entraste hace más de 15 minutos, primero pide entrar de nuevo, por si alguien tomó tu celular abierto. Borra la foto, el perfil y la cuenta de inmediato; no se puede deshacer |
| Cómo se borra | Con una función de Postgres que solo puede borrar a quien la llama. No hace falta llevar la llave secreta de Supabase al Worker |
| Versión de desarrollo | Es para el autor y quien reciba la dirección. **No está cerrada:** con Google entra cualquiera que la tenga, porque la lista de usuarios de prueba de Google no aplica cuando la app solo pide nombre, correo y foto (se comprobó el 23 de diciembre de 2026). Con correo solo entra el autor: Resend sin dominio no le escribe a nadie más |
| Correos | Resend conectado a Supabase. Supabase gratis no deja cambiar el diseño ni el texto de sus correos hasta conectar un servicio propio, y solo manda 2 por hora. Las plantillas viven en el repo |
| Encabezados de seguridad | Se activan aquí los que ya se pueden: nadie puede meter la app dentro de otra página, la conexión siempre es cifrada, y el navegador solo puede hablar con nuestro dominio, Supabase y Turnstile. La lista estricta de scripts queda para `launch` |
| Dependencias nuevas | Solo `zod`, ya elegida en SPEC.md §7, para validar lo que se escribe. React Hook Form espera al formulario de gastos, que sí lo necesita. Turnstile se carga con su script oficial, sin librería |

## 5. Pantallas

| Ruta | Qué tiene |
|---|---|
| `/entrar` | Google, correo con código y contraseña. Los pasos cambian en la misma pantalla: correo → código → listo |
| `/crear-cuenta` | Google y correo con código, o crear una contraseña en `/contrasena` |
| `/contrasena` | Recuperar, crear o cambiar la contraseña, siempre con un código al correo |
| `/entrar/listo` | A donde regresa Google. Muestra "Entrando…" y, si algo falla, qué hacer |
| `/bienvenida` | Nombre y foto, solo la primera vez |
| `/ajustes` | Perfil, apariencia, contraseña, cerrar sesión y eliminar cuenta |

Todas usan las piezas de `design-system` y cumplen sus mismas pruebas. Siguen siendo páginas estáticas, como pide ADR-0001.

**Errores que se explican en español, con qué hacer:** código incorrecto o vencido, demasiados intentos (con el tiempo de espera), correo mal escrito, contraseña corta o muy común, sin internet, la persona canceló en Google, Turnstile no cargó y foto demasiado grande o de un tipo que no sirve.

## 6. Datos y seguridad

**Tabla `profiles`:** `id` (el de la cuenta; se borra con ella), `display_name`, `avatar_path`, `theme` (`system`, `light`, `dark`), `created_at`, `updated_at`. Se crea sola al registrarse, sin nombre: así la app sabe que falta la bienvenida. El correo no se copia: se queda en el sistema de cuentas de Supabase.

| Quién | Qué puede |
|---|---|
| Sin sesión | Nada |
| Con sesión, su propio perfil | Leerlo y cambiar nombre, foto y tema. No puede cambiar su identificador ni las fechas de creación |
| Con sesión, perfiles ajenos | Nada. En `plans` se abre solo el nombre y la foto, y solo entre miembros del mismo Plan |
| Fotos | Cada quien sube, ve y borra solo dentro de su carpeta; solo JPEG de hasta 100 KB |

Quién es el autor de la plataforma se guarda en `platform-admin`, que es donde se usa, en una tabla privada (`private.platform_admins`) y no en `profiles`.

**Lo que una persona puede editar de su cuenta nunca decide permisos.** Supabase deja que cada quien cambie sus propios metadatos, así que ninguna regla se apoya en ellos.

**Tras eliminar la cuenta**, un acceso ya entregado puede seguir vigente hasta una hora, pero ya no encuentra nada: el perfil y la foto no existen.

## 7. Cómo se prueba

| Qué | Cómo | Dónde |
|---|---|---|
| Reglas de la base de datos | pgTAP: lo permitido y lo prohibido, con dos personas distintas y sin sesión, incluida la función que elimina la cuenta | `supabase/tests/`, con `npx supabase test db` |
| Validaciones, mensajes de error y rutas de regreso | Vitest, con las pruebas primero | `src/lib/auth/`, `src/lib/profile/` |
| Los flujos completos | Playwright contra el Supabase local, leyendo los códigos de su buzón de prueba | `e2e/identity.spec.ts` |
| Accesibilidad, letra grande y áreas táctiles | Las pruebas de `design-system`, también en las pantallas nuevas | `e2e/accessibility.spec.ts` |
| Google, Turnstile real y Resend | A mano, en la versión publicada | Contigo, al final |

El CI levanta Supabase completo para correr pgTAP y los flujos. Las pruebas que hoy abren `/planes` sin sesión entran primero con una cuenta de prueba. La cobertura de `src/lib` pasa a bloquear por debajo de 80 %, como ya estaba planeado en `CONSTRAINTS.md`.

**Comandos:**

```bash
npx supabase start          # Supabase local (Docker abierto)
npx supabase test db        # reglas de seguridad
npm run test:coverage       # unitarias con cobertura
npm run test:e2e            # flujos en Chrome, Android y iPhone
npx supabase db push        # lleva las migraciones al proyecto de desarrollo
```

**Archivos:**

```
src/app/(auth)/             # entrar, entrar/listo, contrasena, bienvenida
src/components/auth/        # formularios, código, Turnstile, guardia de sesión
src/lib/auth/, src/lib/profile/
supabase/migrations/        # profiles, fotos, eliminar cuenta
supabase/templates/         # correos en español
supabase/tests/             # pgTAP
```

## 8. Criterios de aceptación

1. Una persona nueva entra con Google, pone su nombre y llega a `/planes`.
2. Una persona nueva entra con un código por correo. Pedir otro código solo se puede después de 60 segundos, y la pantalla dice cuánto falta.
3. Se puede crear una cuenta con contraseña, confirmarla con el código, entrar y recuperar la contraseña olvidada.
4. Entrar con Google y con código al mismo correo lleva a la misma cuenta.
5. Sin sesión, las pantallas privadas mandan a `/entrar` y al terminar regresan a la pantalla que se pidió. Un regreso hacia otro sitio se ignora.
6. La app responde lo mismo para un correo registrado y para uno que no lo está, en todos los formularios.
7. pgTAP demuestra que nadie puede leer ni cambiar el perfil o la foto de otra persona, que sin sesión no se lee nada y que nadie cambia los campos protegidos.
8. Eliminar la cuenta borra el perfil, la foto y el acceso. Solo funciona con la propia cuenta y con una entrada de menos de 15 minutos.
9. La foto subida mide 256 × 256 px y no trae metadatos.
10. El tema guardado en el perfil se aplica al entrar en otro dispositivo, sin parpadeo en la siguiente visita.
11. Cada error de la sección 5 se muestra en español y dice qué hacer.
12. Las pantallas nuevas pasan todas las pruebas de accesibilidad de `design-system`.
13. Los correos llegan en español, con el nombre "Ya Quedamos".
14. Ninguna llave secreta está en el repo, en el navegador ni en el chat.
15. El CI está en verde con las pruebas de base de datos incluidas, y el Worker sigue dentro de la tolerancia de `CONSTRAINTS.md`.
16. Lo probaste en tu celular y lo aprobaste.
17. Desde la página principal se llega a "Crear cuenta" con un toque. Cambiar entre "Entrar" y "Crear cuenta" no borra el correo escrito ni a dónde ibas.
18. Al volver a la pantalla de entrar, "Último usado" está en la forma con la que se entró en ese dispositivo, y en ninguna si nadie ha entrado.
19. Tu foto abre un menú con tu nombre, tu correo, Ajustes y Cerrar sesión, también con el teclado.

## 9. Riesgos

| Riesgo | Qué hacemos |
|---|---|
| Resend pide un dominio propio para conectarse a Supabase, y su dirección de prueba podría no servir por esa vía | Se comprueba primero. Si no sirve, en desarrollo se entra con Google y el código se prueba en local hasta comprar el dominio. El resto del módulo no cambia |
| 100 correos al día con Resend gratis | Google va primero, hay 60 segundos entre códigos y Turnstile frena a los bots |
| La pantalla de Google dice "supabase.co" en vez de "Ya Quedamos" | Es normal sin dominio verificado. Se corrige en `launch` |
| Safari en iPhone borra la sesión tras 7 días sin abrir la página | No pasa con la app instalada en la pantalla de inicio. En Safari, volver a entrar toma un toque con Google |
| Las pruebas con Supabase alargan el CI | Solo se levantan los servicios que se usan y corren en paralelo con lo demás |
| Una migración llega tarde a la base publicada | Cada PR con migración se aplica antes de publicar el código que la usa; se automatiza en `launch` |
| Un error en la creación del perfil bloquearía todos los registros | Tiene prueba propia en pgTAP y acepta cuentas sin nombre |

## 10. Cambios a SPEC.md que apruebas con esto

1. El acceso por correo usa **código**, ya no "código o enlace".
2. Las **preferencias de notificaciones** pasan al módulo `notifications`.
3. En `profiles`, `avatar_url` se llama `avatar_path` (las fotos son privadas). Quién es el autor de la plataforma llega con `platform-admin`, en `private.platform_admins`.
4. Se agregan las rutas `/entrar/listo`, `/contrasena` y `/bienvenida`.

## 11. Límites

Aplican los de SPEC.md §19. En este módulo, además:

- **Siempre:** una tabla nueva se entrega con sus reglas y sus pruebas en el mismo PR.
- **Preguntar primero:** abrir el registro a más personas, comprar el dominio, agregar otra forma de entrar o guardar un dato personal que no esté en la sección 6.
- **Nunca:** registrar correos, códigos o contraseñas en los mensajes de error o en los registros del servidor; apagar la confirmación del correo en un proyecto publicado.

## 12. Fuentes (consultadas el 18 de diciembre de 2026)

- Correos de Supabase: [SMTP propio y límites](https://supabase.com/docs/guides/auth/auth-smtp) · [plantillas en el plan gratis](https://supabase.com/docs/guides/auth/auth-email-templates)
- Entrar: [código por correo](https://supabase.com/docs/guides/auth/auth-email-passwordless) · [Google](https://supabase.com/docs/guides/auth/social-login/auth-google) · [unión de cuentas](https://supabase.com/docs/guides/auth/identities) · [contraseñas](https://supabase.com/docs/guides/auth/password-security) · [límites de intentos](https://supabase.com/docs/guides/auth/rate-limits)
- Datos: [perfiles y eliminar cuentas](https://supabase.com/docs/guides/auth/managing-user-data) · [campos de la sesión](https://supabase.com/docs/guides/auth/jwt-fields) · [dueño de los archivos](https://supabase.com/docs/guides/storage/security/ownership)
- Turnstile: [con Supabase](https://supabase.com/docs/guides/auth/auth-captcha) · [llaves de prueba](https://developers.cloudflare.com/turnstile/troubleshooting/testing/) · [plan gratis](https://developers.cloudflare.com/turnstile/plans/)
- Resend: [con Supabase](https://resend.com/docs/send-with-supabase-smtp) · [dirección de prueba](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain) · [límites](https://resend.com/docs/knowledge-base/account-quotas-and-limits)
- Google: [modo de prueba y sus 100 personas](https://support.google.com/cloud/answer/15549945)
- Safari: [límite de 7 días](https://webkit.org/tracking-prevention/)

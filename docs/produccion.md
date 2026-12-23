# Publicar Ya Quedamos

Cómo se publica la app, qué hace falta para abrirla al público y qué hacer si algo falla. Los pasos que le tocan al autor están uno por uno en la [guía de pruebas](guia-de-pruebas.md), sección 17.

## Los dos sitios

| | Desarrollo | Producción |
|---|---|---|
| Worker | `ya-quedamos-dev` | `ya-quedamos` |
| Dirección | https://ya-quedamos-dev.rurbis.workers.dev | El dominio propio, y solo ese |
| Base de datos | Proyecto `ya-quedamos-dev` | Un segundo proyecto de Supabase |
| Cuándo se publica | Sola, cuando un cambio entra a `main` y el CI pasa | A mano: **Actions → Deploy → Run workflow**, `main`, `production` |
| Ajustes | Entorno `dev` de GitHub | Entorno `production` de GitHub |

El CI prueba cada cambio una vez, en su pull request, con las pruebas repartidas en varias máquinas. Al entrar a `main` comprueba que el código sea idéntico al que ya pasó y lo publica; si no lo es, o no lo puede saber, repite todas las pruebas ([ci.yml](../.github/workflows/ci.yml)).

El mismo flujo ([deploy.yml](../.github/workflows/deploy.yml)) publica los dos: revisa los ajustes, construye, aplica las migraciones nuevas, publica y comprueba que la app responda. Producción **se niega** si:

- El CI no pasó en ese commit.
- Falta un ajuste, el dominio, o el correo o el domicilio del aviso de privacidad.
- La base de datos es la de desarrollo, la llave de Turnstile es de prueba, o un valor público parece una llave secreta.

## Abrir producción

Va en este orden, porque cada paso usa el anterior. Las llaves, las contraseñas y los pagos son siempre del autor. Lo demás lo puede hacer Claude.

1. **Dominio.** Comprarlo y tenerlo en la misma cuenta de Cloudflare.
2. **Supabase.** Crear el segundo proyecto, en la misma región que el de desarrollo (`us-east-1`).
3. **Turnstile.** Crear un widget que solo acepte el dominio nuevo.
4. **Resend.** Verificar el dominio (son registros DNS en Cloudflare) y crear una llave de envío.
   - **El logo junto al correo.** La imagen del remitente la pone cada app de correo, no el correo. Sin dominio propio no se puede cambiar. Con dominio hay dos formas gratis: una cuenta de Google para la dirección del remitente, con el logo como foto de perfil (se ve en Gmail), y [Apple Branded Mail](https://www.resend.com/docs/knowledge-base/how-do-i-set-up-apple-branded-mail.md) (se ve en Mail del iPhone). La tercera, [BIMI](https://support.google.com/a/answer/10911320?hl=en), pide un certificado de paga.
5. **Google.** Agregar `https://<proyecto>.supabase.co/auth/v1/callback` a las direcciones autorizadas del cliente y publicar la pantalla de consentimiento, que ya no será solo para la lista de prueba.
6. **Ajustes de acceso de Supabase.** Los de la tabla de abajo.
7. **Llaves para los avisos.** Un par nuevo con `npm run vapid`: no se comparten con desarrollo.
8. **GitHub, entorno `production`.** Las variables y el secreto de la otra tabla.
9. **Token de Cloudflare.** El de GitHub (`CLOUDFLARE_API_TOKEN`) debe tener permiso sobre el dominio nuevo: **Zone → Workers Routes → Edit**.
10. **Publicar** con **Run workflow**. La primera vez crea el Worker y le pone el dominio.
11. **Secretos del Worker** `ya-quedamos`, en Cloudflare: `GEMINI_API_KEY`, `SUPABASE_SECRET_KEY`, `VAPID_PRIVATE_KEY` y `RESEND_API_KEY`. Van después de publicar, porque antes el Worker no existe.
12. **Tope de visitas** en Cloudflare: **Security → Security rules → Rate limiting**. El plan gratis da una regla.
13. **Alta del autor** en el panel de la plataforma, y el **respaldo semanal** apuntando a la base nueva.
14. **Repaso** de la guía de pruebas en el sitio nuevo, antes de compartirlo.

### Ajustes de acceso (Supabase → Authentication)

Son los mismos de [supabase/config.jsonc](../supabase/config.jsonc), que es la referencia. Ese archivo es para la computadora: no se sube al proyecto, porque trae direcciones locales y una llave de prueba.

| Dónde | Ajuste |
|---|---|
| URL Configuration | Site URL: `https://<dominio>`. Redirect URLs: solo `https://<dominio>/entrar/listo` |
| Providers → Email | Confirmar el correo, encendido. Cambio seguro de correo y de contraseña, encendidos, y pedir la contraseña actual. Mínimo 10 caracteres. Código de 6 dígitos que dura 600 segundos |
| Providers → Google | El ID y el secreto del cliente |
| Attack Protection | CAPTCHA con Turnstile y el secreto del widget nuevo |
| Emails → SMTP | Resend, con un remitente del dominio |
| Emails → Templates | [code.html](../supabase/templates/code.html) en los cinco correos con código, asunto "Tu código de Ya Quedamos". [password-changed.html](../supabase/templates/password-changed.html) en el aviso de contraseña |
| Rate Limits | Los de fábrica. Con SMTP propio salen 30 correos por hora: hay que subirlo antes de anunciar la app |

### Ajustes de GitHub (Settings → Environments)

| Nombre | Tipo | `dev` | `production` |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Variable | Puesta | Obligatoria |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Variable | Puesta | Obligatoria |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Variable | Puesta | Obligatoria |
| `SITE_URL` | Variable | No hace falta | Obligatoria: `https://<dominio>`, sin nada después |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Variable | Opcional | Obligatoria |
| `NEXT_PUBLIC_LEGAL_ADDRESS` | Variable | Opcional | Obligatoria |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Variable | Opcional | Sin ella no hay notificaciones |
| `ALERT_EMAIL_FROM` | Variable | Opcional | `Ya Quedamos <avisos@<dominio>>`. Sin ella las alertas salen de la dirección de prueba de Resend |
| `SUPABASE_ACCESS_TOKEN` | Secreto | Opcional: sin él, las migraciones se aplican con `npm run db:push:dev` antes de unir el cambio, y el flujo **se niega** a publicar si faltan | Obligatorio |

El token de Supabase se limita a un solo proyecto y a tres permisos: **Project settings: Read only**, **Database: Read and write** y **Connection pooling: Read only**.

`CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID` son secretos del repositorio y sirven para los dos.

## Si una versión sale mal

1. En Cloudflare, **Workers → ya-quedamos → Deployments**, elegir la versión anterior y **Rollback**. Es inmediato.
2. Arreglar en `main`, probar en desarrollo y volver a publicar.

Regresar la app **no** deshace las migraciones. Por eso una migración nunca puede romper la versión que ya está publicada: primero se agrega lo nuevo, y lo viejo se quita en una versión posterior.

## Si se pierden datos

Hay una copia cifrada de cada domingo, guardada 90 días en un repositorio privado. Cómo se recupera: [ops/backup](../ops/backup/README.md).

## Dónde mirar cuando algo falla

| Qué | Dónde |
|---|---|
| Una publicación o una prueba | GitHub, pestaña **Actions** |
| La lectura de tickets y la tarea diaria | El panel de la plataforma, en la app |
| Errores del Worker | Cloudflare, **Workers → el Worker → Logs**. Solo hay eventos de la app, sin datos personales |
| Entrar, correos y base de datos | Supabase, **Logs** |

# SPEC-landing: página principal, legales e instalar la app

> **Estado:** escrita el 22 de diciembre de 2026. Las decisiones marcadas con ◆ las tomó Claude y se pueden cambiar · **Plan:** [tasks/plan.md](tasks/plan.md) · **Módulo:** 13 de 14 (`landing`) · **Depende de:** `design-system` y todas las pantallas de la app
> Especificación general: [SPEC.md](SPEC.md) §4.11, §10 y §20 · Decisiones que aplica: [ADR-0001](docs/adr/0001-hosting-cloudflare-supabase.md) · Estilo: [DESIGN.md](DESIGN.md) · Producto: [PRODUCT.md](PRODUCT.md)

## 1. Objetivo

Que alguien que recibe el link entienda en cinco segundos qué hace Ya Quedamos, lo compruebe en la misma página y cree su primer Plan. Que sepa, antes de dar un dato, qué se guarda y quién lo ve. Y que pueda poner la app en la pantalla de inicio de su celular.

Es también la portada del proyecto en el portafolio: lo primero que ve quien llega desde GitHub.

## 2. Alcance

**Incluye:**
- `/`: la página principal, en lugar de "En construcción".
- `/privacidad` y `/terminos`, y dónde se aceptan.
- Instalar la app: manifest, íconos, el botón "Instalar la app" y los pasos para iPhone.
- Capturas y un video cortos de la app real, con un comando que los vuelve a hacer.
- Lo que leen los buscadores y las redes: títulos, descripciones, imagen para compartir, sitemap y robots.
- Lighthouse en el CI, como pide SPEC §20.

**No incluye:**
- Testimonios, cifras de uso, logos de prensa ni "miles de usuarios": todavía no hay y no se inventan (PRODUCT.md).
- Usar la app sin internet.
- La revisión legal: la hace una persona con conocimiento legal antes de abrir la app.
- Medir visitas: no hay analítica ni cookies de terceros ◆.

## 3. La idea

La página **es el ticket**. Ya Quedamos tiene un ticket con cara que cambia de ánimo según lo que falta por pagar. En la página principal ese ticket cuenta la historia: arriba hay una cuenta con deudas, la persona toca "Ya pagó" en cada una, el ticket se va poniendo contento y al final dice "¡Ya quedaron!". Es la promesa de la app hecha con sus propias piezas y su propio cálculo, no con un dibujo ◆.

El título es un dicho que en México todos saben terminar: **"Cuentas claras, amistades largas"** ◆.

## 4. La página

| # | Sección | Qué afirma | Con qué lo prueba |
|---|---|---|---|
| 1 | Portada | Las cuentas del grupo quedan claras, gratis | Un celular con un Plan real, el ticket y "Crear mi primer Plan" |
| 2 | Así funciona | Son tres pasos, y al final nadie debe nada | El ticket que se puede tocar: los gastos de un viaje, quién le paga a quién con el menor número de pagos, y "¡Ya quedaron!" |
| 3 | Funciones | Hace lo que en el chat se vuelve un lío | Una hoja de color por función, con su captura: leer el ticket con IA, dividir de cinco formas, menos transferencias, pagos que confirma quien los recibe, y todo anotado (historial, recurrentes, gráficas y archivos) |
| 4 | Para quién | Sirve para el viaje y para la renta | Viajes, roomies, parejas y fiestas, cada uno con su Plan |
| 5 | Lo que cuidamos | Es dinero entre amigos y se trata con seriedad | Lo que la app hace y lo que nunca hace, en frases que se pueden comprobar en el repositorio |
| 6 | Preguntas | No hay letra chica | Diez respuestas a la vista, sin acordeón |
| 7 | Empieza | El primer paso ya está abierto | El formulario de la app con un campo: el nombre del Plan. Lo que se escribe ahí ya aparece en "Nuevo Plan" ◆. Abajo, "Instalar la app" |
| 8 | Pie | — | El nombre a todo lo ancho, privacidad, términos y el código en GitHub |

**Reglas de la página:**
- Violeta y crema, Figtree y los tokens de siempre. Campos de color lisos; el degradado sigue en sus tres lugares, que aquí solo aparecen dentro de las capturas.
- Títulos de dos líneas como máximo en cualquier ancho, sin etiquetas chicas encima, sin números 01/02/03 y sin filas de tarjetas iguales con íconos.
- La única ilustración es el ticket. Todo lo demás son capturas de la app.
- Todo se entiende sin JavaScript y con `prefers-reduced-motion`. Nada queda escondido si un script falla.
- El celular es la composición principal, no la de escritorio encogida.

## 5. Decisiones del módulo

| Tema | Decisión |
|---|---|
| Con sesión abierta | La página no pregunta si hay sesión ◆: es estática y ligera. "Entrar" lleva a `/planes`, que abre los Planes o pide entrar, y "Crear cuenta" a `/crear-cuenta`, que hace lo mismo con quien ya entró. La app instalada abre directo en `/planes` |
| Capturas | Las hace Playwright contra el Supabase local con personas ficticias (`npm run captures`) ◆, en claro y en oscuro, a doble densidad, en WebP. Viven en `public/landing/`. Si una pantalla cambia, se vuelven a hacer con el mismo comando |
| Tema de las capturas | Siguen al tema de la página, también al que se eligió a mano. Solo se descarga la que se ve |
| Video | Uno: el momento en que se salda un Plan. MP4 sin sonido, en bucle, con botón de pausa y una imagen fija para quien pide menos movimiento |
| Aviso de privacidad | Con los elementos de los artículos 15 y 16 de la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (DOF 20-03-2025, última reforma 14-11-2025), en español claro, y arriba un resumen |
| Quién responde | Rubén Rascón Félix, el mismo nombre de la licencia. El correo de contacto y el domicilio que pide la ley los pone el autor en dos variables de GitHub (`NEXT_PUBLIC_CONTACT_EMAIL` y `NEXT_PUBLIC_LEGAL_ADDRESS`) ◆: así no quedan en el código. Mientras falten, la página lo dice y la app sigue cerrada |
| Dónde se acepta | En `/entrar` y `/crear-cuenta` hay una línea con los links antes de dar el correo. En `/bienvenida`, antes de "Listo": "Al tocar «Listo» confirmas que tienes 18 años o más, aceptas los Términos y das tu consentimiento para guardar tus gastos y pagos como dice el Aviso de privacidad" ◆. No se guarda un dato nuevo: sin pasar por ahí la cuenta no tiene nombre |
| Edad | 18 años ◆. Lo pedían los términos de la API de Gemini, que iba a leer los tickets. Se queda igual con Cloudflare: la app lleva cuentas de dinero entre personas |
| Buscadores | Solo se pueden indexar `/`, `/privacidad` y `/terminos`. La dirección `workers.dev` no se indexa ◆, para que no compita con el dominio propio |
| Dirección del sitio | `SITE_URL` al construir: la usan la imagen para compartir, el sitemap y los links canónicos |
| Instalar | En Android y computadora, el botón abre el diálogo del navegador (`beforeinstallprompt`). En iPhone abre una hoja con los pasos, porque Safari no deja hacerlo con un botón. También está en Ajustes y, en iPhone, junto a los avisos push. Si la app ya está instalada o el navegador no puede, no aparece. En iPhone la app instalada guarda su propia sesión: la primera vez pide entrar |
| Peso | La página no carga Supabase ni nada de la app ◆ |

## 6. Aviso de privacidad y términos

**El aviso dice, con lo que de verdad hace el código:** quién responde; qué datos se guardan (cuenta, Planes, fotos de tickets, avisos y uso de la IA); para qué, separando lo necesario; que los gastos son información patrimonial y se pide consentimiento expreso; qué ven los demás miembros de un Plan; qué servicios los procesan (Supabase, Cloudflare, Google, Resend y los servicios de push) y que no se venden ni se transfieren; cuánto duran; cómo descargar, corregir, borrar y oponerse (derechos ARCO), con los plazos de la ley; cookies; cambios al aviso; y ante quién quejarse (Secretaría Anticorrupción y Buen Gobierno).

**Los términos dicen:** qué es la app y que no es un banco ni mueve dinero; que la IA se puede equivocar y siempre se revisa; que los pagos son un registro entre las personas; qué no se permite; que es gratis y sin garantías; que el código tiene todos los derechos reservados; cómo se termina y qué ley aplica.

## 7. Cómo se prueba

| Qué | Cómo |
|---|---|
| El ticket que se toca, las cuentas y los datos del contacto | Vitest |
| Cada sección, los links, el ticket hasta "¡Ya quedaron!", el nombre del Plan que viaja al formulario, sin JavaScript | Playwright (`e2e/landing.spec.ts`) en los tres navegadores |
| Accesibilidad en claro y oscuro, letra al 200 %, áreas táctiles, 360 px | Las pruebas de `design-system`, también en las tres páginas |
| Instalar | Playwright revisa el manifest, los íconos y la hoja del iPhone; en un celular real, la guía de pruebas |
| Rendimiento, accesibilidad, buenas prácticas y SEO | Lighthouse en celular, en el CI |

## 8. Criterios de aceptación

1. La página explica qué es la app y muestra "Crear mi primer Plan" sin deslizar, en un celular de 360 px y en computadora.
2. Tocar los pagos del ticket llega a "¡Ya quedaron!" con las cuentas correctas, con el dedo, con el teclado y con lector de pantalla.
3. El nombre escrito en "Empieza" aparece en "Nuevo Plan" después de entrar.
4. Las capturas y el video son de la app real, con datos ficticios, en los dos temas.
5. Los títulos ocupan dos líneas o menos a 360, 768 y 1440 px.
6. El aviso de privacidad tiene los seis elementos del artículo 15, y se llega a él desde la página, desde `/entrar` y desde Ajustes.
7. La app se puede instalar: manifest completo, íconos normales, recortables y de Apple, y abre en `/planes` sin barra del navegador.
8. Compartir el link muestra título, descripción e imagen.
9. Lighthouse en celular: Rendimiento ≥ 90, Accesibilidad ≥ 95, Buenas prácticas ≥ 95, SEO ≥ 95, LCP < 2.5 s y CLS < 0.1, medido en el CI.
10. CI en verde y el Worker dentro de `CONSTRAINTS.md`.

## 9. Fuentes

- Ley Federal de Protección de Datos Personales en Posesión de los Particulares, texto vigente: https://www.diputados.gob.mx/LeyesBiblio/ref/lfpdppp.htm
- Términos de la API de Gemini, cuando era el lector: https://ai.google.dev/gemini-api/terms
- Next.js: `node_modules/next/dist/docs/app/guides/progressive-web-apps.md` y `.../file-conventions/metadata/`
- Instalar una PWA: https://web.dev/learn/pwa/installation-prompt

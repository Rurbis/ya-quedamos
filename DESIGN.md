---
name: Ya Quedamos
description: Divide gastos con tus amigos, gratis. Violeta y crema, con un ticket que cambia de ánimo.
colors:
  canvas: "#ECE1F5"
  surface: "#FFFAF2"
  surface-raised: "#FFFDF9"
  panel: "#E6DDD1"
  ink: "#211333"
  ink-muted: "#64567A"
  line: "#E8DCE6"
  line-strong: "#86759C"
  brand: "#6F1ED7"
  brand-hover: "#5F17BD"
  brand-ink: "#5F17BD"
  on-brand: "#FFFFFF"
  brand-tint: "#EBDCFB"
  positive: "#0A6F50"
  negative: "#B0390A"
  danger: "#B4232E"
  on-danger: "#FFFFFF"
  warning: "#7F5000"
  ticket: "#CDB0F4"
  ticket-mid: "#A47BE0"
  ticket-deep: "#5E1ABA"
  ticket-ink: "#2A0E55"
  deep: "#3E0F86"
  magenta: "#C24FD8"
  orchid: "#E58DEB"
  cream: "#FFF8EC"
  gold: "#F5B82E"
  gold-deep: "#B97A08"
  lilac: "#CDB0F4"
  rose: "#D06AE2"
  mint: "#5FD9A8"
  peach: "#FFA270"
  member-orange: "#C4470A"
  member-green: "#087A56"
  member-pink: "#C2255C"
  member-blue: "#1971C2"
  member-yellow: "#F2B01E"
  member-purple: "#9C36B5"
  on-member: "#FFFFFF"
  on-member-yellow: "#211333"
  canvas-dark: "#150A24"
  surface-dark: "#241339"
  surface-raised-dark: "#2E1B48"
  panel-dark: "#37214F"
  ink-dark: "#F7F0FB"
  ink-muted-dark: "#BDABD3"
  line-dark: "#402B5D"
  line-strong-dark: "#8F78B3"
  brand-dark: "#8A43F0"
  brand-hover-dark: "#7A35DB"
  brand-ink-dark: "#CBA6FF"
  brand-tint-dark: "#3C2163"
  positive-dark: "#5FD9A8"
  negative-dark: "#FFA270"
  danger-dark: "#FF8A8A"
  on-danger-dark: "#150A24"
  warning-dark: "#F5C04A"
  ticket-dark: "#C4A2F2"
  ticket-mid-dark: "#9A6EDB"
  ticket-deep-dark: "#7A35DB"
typography:
  wordmark:
    fontFamily: "Quicksand, Figtree, sans-serif"
    fontWeight: 700
    letterSpacing: "-0.02em"
  amount-display:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "2.875rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.035em"
  display:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "2.125rem"
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  heading:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.45
  body-sm:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.4
  label:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1.3
  caption:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.35
  micro:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.2
rounded:
  sm: "12px"
  md: "18px"
  lg: "28px"
  xl: "32px"
  full: "9999px"
spacing:
  unit: "4px"
  gutter: "16px"
  section: "28px"
components:
  button-primary:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.on-brand}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    height: "52px"
    padding: "0 20px"
  button-secondary:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    height: "52px"
    padding: "0 20px"
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.on-danger}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    height: "52px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    height: "54px"
    padding: "0 16px"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "18px"
  avatar:
    rounded: "{rounded.full}"
    size: "40px"
  fab:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.on-brand}"
    rounded: "{rounded.full}"
    size: "62px"
---

# Design System: Ya Quedamos

> Fuente de verdad visual. Los valores de arriba son normativos y viven en código en `src/styles/tokens.css`; si cambian, se cambian en los dos lugares en el mismo commit. La verdad del producto está en [PRODUCT.md](PRODUCT.md) y la decisión en [SPEC-design-system.md](SPEC-design-system.md).

## Overview

**Violeta y crema.** El autor eligió este estilo el 18 de diciembre de 2026, a partir de un boceto interactivo. Reemplaza al "Estándar en índigo" del 17 de diciembre.

- **De dónde sale.** La app ficticia Buckme, de Grand Theft Auto VI, aporta la tarjeta violeta con degradado, los paneles arena con un personaje y las pastillas con contorno. Nu aporta los títulos grandes, los accesos redondos y el monto enorme al capturar. Es inspiración: no se usan sus logos, personajes ni letras, que son marcas de sus dueños.
- **Qué es nuestro.** El ticket con cara que cambia de ánimo según lo que falta por pagar, la palomita del logo y los colores del dinero.
- **Modo:** app para operar. La estructura sigue siendo la que la gente ya conoce; la personalidad vive en el ticket, el color y el movimiento, nunca en esconder una acción.
- **Escena:** un grupo de amigos en la mesa, en el súper o en el coche, con el celular en una mano, de día o de noche. Por eso los dos temas reciben el mismo cuidado y el automático sigue al celular.

## Brand

- **Nombre:** siempre **Ya Quedamos**, con mayúscula en las dos palabras, también en el logo.
- **Logo** (`LogoMark`): un ticket inclinado con la orilla de abajo en zigzag y una palomita recortada. Es de un solo color y toma el del texto.
- **Letras del nombre** (`Wordmark`): Quicksand 700. Esa letra no se usa en nada más.
- **El ticket** (`Ticket`) tiene cuatro ánimos, y cada uno significa algo:

| Ánimo | Cuándo |
|---|---|
| `owes` | Debes dinero en ese Plan |
| `calm` | Faltan varios pagos, o todavía no hay nada |
| `almost` | Falta un solo pago |
| `settled` | Todos están a mano |

El ticket acompaña: siempre hay un texto al lado que dice lo mismo, y para los lectores de pantalla es decorativo.

## Colors

Cada color tiene un trabajo. Los valores de tema oscuro llevan el sufijo `-dark`; los que no lo tienen son iguales en los dos temas.

### Primary
- **Violeta** (`brand`): relleno de lo que se puede tocar (botón principal, "+", opción elegida).
- **Violeta para texto** (`brand-ink`): títulos de un Plan, montos protagonistas, enlaces e íconos que se tocan.
- **Violeta suave** (`brand-tint`): la sección activa de la barra y los avisos que piden una acción.
- **Violeta hondo** (`deep`), **magenta**, **orquídea**, **crema** y **oro**: solo en la tarjeta principal, la entrada, la celebración, los avisos flotantes y las pistas (en violeta hondo).
- **Lila** (`lilac`) pinta los renglones del ticket sobre violeta; **rosa** (`rose`), el logo gigante de la tarjeta principal; **oro hondo** (`gold-deep`), el canto de la moneda; **menta** (`mint`) y **durazno** (`peach`), el confeti. No se usan en nada más.

### Gradients
Los degradados son iguales en los dos temas y viven en `tokens.css`:

| Token | Dónde | Colores |
|---|---|---|
| `--yq-hero` | Tarjeta principal | `#B04BD2` → `#6A1FC9` → `#6F27CE` → `#B94BD3`, a 118° |
| `--yq-splash` | Entrada | `#7A22E2` → `#6119C4`, de arriba abajo |
| `--yq-party` | Celebración | `#5E17BE` → `#7C27DF` → `magenta`, a 165° |
| `--yq-plan-owed` | Tarjeta de un Plan donde te deben | Verde: `#207B53` → `#0A573B` → `#0C6645` → `#1E8054`, a 118° |
| `--yq-plan-owes` | Tarjeta de un Plan donde debes | Naranja: `#B05222` → `#8F3209` → `#A43D0C` → `#BD4F1B`, a 118° |
| `--yq-plan-even` | Tarjeta de un Plan donde estás a mano | Azul noche: `#6262BF` → `#2A2766` → `#353181` → `#6463CB`, a 118° |

Encima va una trama de tickets en blanco al 13 %. El texto sobre ellos es blanco; una prueba mide el contraste con los píxeles reales, porque axe no puede hacerlo sobre un degradado.

El color de la tarjeta de un Plan dice cómo va tu saldo ahí, así que cada quien ve el suyo y cambia cuando cambian las cuentas. Un Plan sin gastos va en azul noche.

### Money
- **Debes** va en `negative` (naranja) y **prestaste** o **te debe** en `positive` (verde), en las filas. En la tarjeta principal y en las de Plan el monto va en blanco, con "Te deben", "Debes" o "Estás a mano" encima; en las de Plan, el fondo es verde, naranja o azul noche.
- El saldo grande de un Plan va en violeta cuando te deben o están a mano, y en naranja cuando debes.
- El color nunca va solo: siempre lo acompaña "te deben", "debes" o "prestaste".

### Member palette
Seis colores para avatares, categorías y gráficas: naranja, verde, rosa, azul, amarillo y morado. Las iniciales van en blanco (`on-member`), salvo sobre el amarillo, que lleva tinta (`on-member-yellow`). A cada miembro se le asigna un color según su orden de llegada al Plan.

### Neutral
- `canvas` (lila, o noche en oscuro) es el fondo; `surface` (crema), el de tarjetas, listas y barra; `surface-raised`, el de hojas y la barra de acciones; `panel` (arena), el del ticket.
- `ink` es el texto principal; `ink-muted`, el secundario. Ningún monto va en `ink-muted`.
- `line` separa; `line-strong` dibuja el borde de los campos y controles (contraste de al menos 3:1).

### States
- `danger` para errores y acciones destructivas. `warning` para lo pendiente. El éxito usa `positive`.

### Named Rules
- **El degradado tiene cuatro lugares:** la tarjeta principal, las tarjetas de Plan, la entrada y la celebración. El violeta con magenta es solo de la tarjeta principal, para que ninguna otra se confunda con ella. Botones, textos y fondos van en color liso. Los difuminados que solo desvanecen un color propio hasta lo transparente (la orilla de un nombre largo) no cuentan como degradado.
- **Ningún color suelto.** Los componentes solo usan tokens; `src/styles/tokens.test.ts` falla si encuentra un color escrito a mano.
- **Contraste medido.** Cada par de texto y fondo cumple WCAG 2.2 AA en los dos temas: 4.5:1 para texto normal y 3:1 para texto grande, íconos y bordes de controles. Una prueba en `src/styles/tokens.test.ts` lo vigila.

## Typography

**Figtree** variable para toda la app y **Quicksand** 700 solo para el nombre. Las dos se sirven desde nuestro dominio con `next/font`, solo con el subconjunto latino.

### Hierarchy
| Estilo | Tamaño / interlineado | Peso | Uso |
|---|---|---|---|
| `amount-display` | 46 / 1.1 | 700 | El saldo grande de un Plan |
| `display` | 34 / 1.05 | 600 | Título de pantalla |
| `title` | 22 / 1.15 | 600 | Títulos de hojas y secciones |
| `heading` | 17 / 1.3 | 600 | Nombre del Plan en la barra y títulos dentro de una tarjeta |
| `body` | 16 / 1.45 | 400 | Texto y campos (16 px evita que el iPhone haga zoom al escribir) |
| `body-sm` | 15 / 1.4 | 400 | Descripciones y textos de apoyo |
| `label` | 15 / 1.3 | 600 | Etiquetas de campos, pestañas y botones chicos |
| `caption` | 14 / 1.35 | 500 | Encabezados de día y metadatos |
| `micro` | 13 / 1.2 | 500 | Nombres de la barra de abajo |

### Named Rules
- **El nombre se adapta.** En la portada, la entrada y el catálogo, `Wordmark` mide hasta 42 px y baja con el ancho de la pantalla. En la tarjeta principal mide 20 px. El texto de la celebración mide 18 px.
- **Cifras tabulares.** Todo monto usa `font-variant-numeric: tabular-nums` para que las cifras queden alineadas.
- **Un monto nunca se corta.** El saldo grande baja de tamaño hasta que cabe en su tarjeta.
- **Nada por debajo de 13 px.**

## Layout

- Pensada primero para celular, desde 360 px de ancho. Márgenes laterales de 16 px y espaciado en múltiplos de 4 px (con medios pasos de 2 px dentro de las piezas).
- **Celular, pantallas principales:** arriba, el logo a la izquierda y la campanita de Avisos con tu foto a la derecha, en una franja que se queda fija; título grande, contenido, y abajo una barra flotante en forma de pastilla (Planes · Amigos · Ajustes) con el botón "+" a su lado.
- **Celular, dentro de un Plan:** barra superior con regresar, nombre centrado, campanita y opciones; panel arena con el ticket; la tarjeta de saldo encimada; y abajo una barra de acciones con "Agregar gasto" y "Registrar pago" en lugar de la navegación.
- **Desde 768 px:** la navegación pasa a un riel lateral de 88 px con el "+" arriba, y el contenido se centra con un ancho máximo de 640 px.
- **Con la letra al 200 %** (menos de `20rem` de ancho, la variante `max-xs`): una sola columna, acciones apiladas, el "+" encima de la barra y textos que bajan de renglón. Un monto nunca se parte.
- Los formularios abren en hojas que suben desde abajo en celular y en diálogos centrados en escritorio.

## Elevation & Depth

La profundidad sale del color: lila, crema, arena. Solo lo que flota lleva sombra.

- **Claro:** lo que flota (barra, "+", menú, hojas) lleva `0 10px 24px -6px rgb(24 20 28 / 18%)`, y la barra de acciones del Plan `0 -12px 30px -14px rgb(24 20 28 / 18%)`. Las tarjetas no llevan sombra.
- **Oscuro:** sin sombras. La profundidad sale del tono de la superficie.

## Shapes

| Token | Medida | Uso |
|---|---|---|
| `sm` | 12 px | Piezas chicas dentro de otra |
| `md` | 18 px | Botones, campos y avisos flotantes |
| `lg` | 28 px | Tarjetas, listas y diálogos |
| `xl` | 32 px | Esquinas de arriba de las hojas |
| `full` | círculo | Avatares, "+", pastillas, barra, pestañas y opciones |

## Components

- **Botones:** 52 px de alto, o 44 px en su versión chica (pastilla). Cuatro variantes: principal (violeta), secundario (crema con borde), discreto (solo texto violeta) y peligroso (rojo). Al presionar se encogen un poco y regresan con rebote. Al cargar mantienen su ancho y muestran un indicador.
- **Campos:** 54 px de alto, borde `line-strong` y foco violeta. La etiqueta va arriba, la ayuda abajo en `ink-muted` y el error abajo en `danger`, con ícono. El monto de un gasto usa el campo enorme: 60 px, sin caja, con una línea debajo.
- **Tarjeta principal:** el resumen de todos los Planes, violeta con degradado, el logo gigante de fondo y una trama de tickets.
- **Tarjeta de Plan:** como la principal, pero más baja (9 rem) y del color de tu saldo: verde si te deben, naranja si debes y azul noche si están a mano. Arriba a la izquierda, el emoji en un círculo crema y el nombre; abajo a la izquierda, cuándo se creó en `micro` y, debajo, "2 de 6 ya quedaron" o lo que espera tu respuesta; abajo a la derecha, el saldo. Si algo espera tu respuesta, arriba a la derecha va cuánto, en un círculo crema que también se ve con la tarjeta encimada. De fondo, la trama de tickets y el logo gigante, muy tenue. Todas miden lo mismo. Con la letra muy grande crece lo que necesite.
- **Tarjetero:** cuando las tarjetas no caben en la pantalla se apilan como en una billetera, con una línea del color del fondo entre una y otra. La elegida queda en medio de la pantalla y se ve completa; las demás enseñan su nombre, y las más lejanas solo la orilla. Un monto nunca se ve cortado: aparece cuando la tarjeta casi está completa. La página se desliza libre, sin detenerse en cada tarjeta, y al soltarla se acomoda la más cercana. Hasta arriba, la primera queda debajo del título; hasta abajo, las dos últimas se ven completas. Con `prefers-reduced-motion`, en pantallas muy bajas o con la letra muy grande es una lista normal.
- **Nombres en un renglón:** un nombre o un correo que no cabe en su tarjeta no baja de renglón: sus últimos 3 rem se difuminan. Con el cursor encima se lee completo, y los lectores de pantalla siempre lo leen completo. Con la letra al 200 % sí baja.
- **Tarjeta de saldo:** la protagonista de un Plan. Etiqueta, monto que rueda, una pastilla con lo que falta y los miembros con palomita o reloj.
- **Lo que espera tu respuesta:** en un Plan, los pagos por confirmar y quien quiere unirse van en una tarjeta violeta lisa encima de la de saldo, a la vista sin deslizar. El botón que resuelve va en crema y el otro con contorno (`onBrand` y `onBrandOutline`). Enseña dos y "Ver N más". Es lo único violeta lleno en esa parte de la pantalla: por eso se nota sin parpadear ni moverse.
- **Pistas:** una burbuja en `deep` con pocas palabras, cuya punta señala el botón que sigue. Sale una a la vez, un segundo después que lo demás, nunca tapa el botón que señala y se cierra con una X para no volver.
- **Filas de gasto:** ícono de categoría en círculo, descripción, quién pagó y, a la derecha, cuánto te toca. Se agrupan por día dentro de una tarjeta.
- **Avatares:** círculo con iniciales en el color del miembro. Un miembro pendiente de unirse se dibuja con borde punteado y sin relleno. Los de la tarjeta de saldo se tocan y abren el perfil, con 44 px para el dedo; "+3" enseña a los que no caben.
- **Pestañas y opciones:** pastilla con un fondo violeta que se desliza hasta la elegida. Se mueven con las flechas del teclado. Si no caben, se deslizan de lado: la pastilla se difumina 3 rem en la orilla donde hay más, y la elegida queda en medio. En Planes son las secciones: Tus Planes · Ya quedaron · Archivados · Papelera. También se cambia deslizando el dedo de lado sobre el contenido: el contenido sigue al dedo, el fondo violeta se inclina un poco hacia la que sigue y, al soltar, la nueva entra desde su lado. Si no llegó lejos, todo regresa. Después de la última no hay más y el contenido apenas cede.
- **Campanita:** arriba en todas las pantallas, junto a tu foto o a lo que ofrece la pantalla. Un círculo rojo dice cuántos avisos hay nuevos, hasta 9+.
- **Menús:** el del "+" y el de tu foto. Una tarjeta que flota y crece desde la esquina del botón que la abrió, con filas de 56 px e ícono en círculo. Se cierran con Escape o tocando fuera.
- **Etiqueta "Último usado":** `brand-tint` con letra `brand-ink`, montada en la esquina del botón que marca.
- **Hojas:** suben desde abajo y se asientan con un rebote corto. Se cierran con Escape, con el fondo, con el botón o arrastrando hacia abajo.
- **Avisos en pantalla:** en `deep`, encima de la barra; desaparecen solos y dejan leer el mensaje.

### Motion
- **Carácter:** rebote corto, como una calcomanía que se pega. Dos resortes hechos con `linear()` de CSS: `--ease-spring` (pasa 4 % y regresa) para lo que se desliza, y `--ease-bounce` (pasa 18 %) para lo que aparece chico y festivo.
- **Duraciones:** 120 ms para presionar, 350 a 600 ms para lo que lleva resorte, 240 ms para salir. Lo que se va, se va sin rebote.
- **Cifras que ruedan:** cuando cambia un saldo, cada dígito gira hasta su valor.
- **De la tarjeta al Plan:** la tarjeta de color se vuelve el panel del ticket, y el saldo viaja a su lugar. Solo al tocar la tarjeta: desde un aviso, el Plan simplemente aparece. Mientras viaja, el ticket va por debajo de las tarjetas que se enciman en su panel, igual que cuando ya llegó.
- **Entrada:** al abrir la app, el logo cae, se escribe el nombre y la pantalla violeta se encoge hasta la tarjeta principal. Se ve una vez por sesión, dura unos dos segundos y se salta con un toque.
- **Celebración:** al saldarse un Plan, el violeta inunda la pantalla, brinca el ticket contento y cae confeti con el logo. En letra chica dice dónde encontrar el Plan si falta algo. Se cierra con "Listo".
- Con `prefers-reduced-motion` solo hay desvanecidos: nada se desplaza, rueda ni rebota, y no hay entrada ni confeti. Al deslizar entre secciones, la nueva solo aparece.

## Página principal

La única pantalla que quiere convencer. Usa los mismos colores, letra y ticket que la app, con más tamaño. Vive en `src/app/(site)`, sus estilos en `src/styles/landing.css` y nada de esto se usa dentro de la app.

- **La página es el ticket.** El ticket con cara sostiene el celular en la portada, se deja saldar en "Así funciona" y asoma sobre el formulario del final.
- **Letras:** tres tamaños más, que siguen el ancho de la pantalla. `poster` (40 a 96 px, 700) solo en el título de la portada; `headline` (34 a 68 px, 700) en el título de cada sección; `lead` (18 a 22 px, 400) en el texto que lo acompaña. Ningún título pasa de dos líneas a 360, 768 y 1440 px, y lo revisa una prueba.
- **Hojas de color:** cada función ocupa una hoja lisa (lila, arena, violeta, violeta hondo o crema) que en computadora se pega arriba mientras la siguiente la tapa y deja ver su nombre. En el celular van una tras otra. Aquí no hay degradados: los de la app solo salen dentro de las capturas.
- **Papel cortado:** la orilla en zigzag del ticket separa la portada, el ticket que se toca y el final.
- **Capturas:** son de la app real con personas inventadas, dentro de un celular dibujado en CSS. Las hace `npm run captures`, en claro y en oscuro, y siguen al tema de la página. Si una pantalla cambia, se vuelven a hacer.
- **Movimiento:** lo que entra al deslizar sube 3 rem, sin transparencia, para que el texto tenga su contraste en todo momento. Con `prefers-reduced-motion` nada se mueve y el video se queda en una imagen. Sin JavaScript se lee completa.
- **Lo que no lleva:** etiquetas chicas sobre los títulos, pasos con número, filas de tarjetas iguales con ícono, testimonios ni cifras de uso.
- **Ícono de la app:** `src/app/icon.svg` es el original. `npm run icons` saca de ahí los del celular: normal, recortable (el dibujo cabe en el círculo del 80 %), el de Apple y la silueta de las notificaciones.
- **Imagen para compartir:** `src/app/opengraph-image.png` (1200 × 630) es la portada, hecha con `npm run captures`.

## Do's and Don'ts

- **Sí:** usar los tokens. Escribir "te deben" o "debes" junto a cada monto con color. Probar cada pantalla en claro, en oscuro y a 360 px. Darle al ticket el ánimo que dicen los datos.
- **No:** usar colores sueltos ni la variante `dark:` de Tailwind (el tema cambia a través de los tokens). Escribir el nombre en minúsculas. Poner degradados fuera de sus cuatro lugares. Usar emojis como íconos de la interfaz: el emoji solo es del Plan, porque lo elige la persona. Poner sombras en el tema oscuro. Usar al ticket para regañar a alguien que debe.

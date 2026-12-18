---
name: Ya Quedamos
description: Divide gastos con tus amigos, gratis. Estilo estándar de la categoría, en índigo.
colors:
  canvas: "#FAFAF8"
  surface: "#FFFFFF"
  surface-raised: "#FFFFFF"
  ink: "#1C1F2E"
  ink-muted: "#5D6175"
  line: "#E4E4EA"
  line-strong: "#8A8EA3"
  brand: "#4C4FD6"
  brand-ink: "#3F42C4"
  on-brand: "#FFFFFF"
  brand-tint: "#ECEDFD"
  positive: "#0A6F50"
  negative: "#B93D0B"
  danger: "#C92A2A"
  on-danger: "#FFFFFF"
  warning: "#8F5B00"
  member-orange: "#C4470A"
  member-green: "#087A56"
  member-pink: "#C2255C"
  member-blue: "#1971C2"
  member-yellow: "#F2B01E"
  member-purple: "#9C36B5"
  on-member: "#FFFFFF"
  on-member-yellow: "#1C1F2E"
  canvas-dark: "#0F1330"
  surface-dark: "#191E42"
  surface-raised-dark: "#20264F"
  ink-dark: "#EEF0FA"
  ink-muted-dark: "#A9ADCB"
  line-dark: "#2B3160"
  line-strong-dark: "#6B71A3"
  brand-dark: "#8F93FF"
  brand-ink-dark: "#AEB1FF"
  on-brand-dark: "#0F1330"
  brand-tint-dark: "#252B63"
  positive-dark: "#5FD9A8"
  negative-dark: "#FFA270"
  danger-dark: "#FF8A8A"
  on-danger-dark: "#0F1330"
  warning-dark: "#F5C04A"
typography:
  amount-display:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  heading:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.3
  caption:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.4
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
  full: "9999px"
spacing:
  unit: "4px"
  gutter: "16px"
  section: "24px"
components:
  button-primary:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.on-brand}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    height: "44px"
    padding: "0 16px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    height: "44px"
    padding: "0 16px"
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.on-danger}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    height: "44px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    height: "48px"
    padding: "0 14px"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "16px"
  avatar:
    rounded: "{rounded.full}"
    size: "40px"
  fab:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.on-brand}"
    rounded: "{rounded.full}"
    size: "56px"
---

# Design System: Ya Quedamos

> Fuente de verdad visual. Los valores de arriba son normativos y viven en código en `src/styles/tokens.css`; si cambian, se cambian en los dos lugares en el mismo commit. La verdad del producto está en [PRODUCT.md](PRODUCT.md) y la decisión en [SPEC-design-system.md](SPEC-design-system.md).

## Overview

**Estándar en índigo.** Ya Quedamos se ve como las mejores apps de la categoría (Splitwise, Tricount): estructura conocida, lista limpia, avatares con iniciales y el dinero siempre al frente. El autor eligió este estilo el 17 de diciembre de 2026, entre tres direcciones y luego entre tres colores.

- **Modo:** app para operar. La persona debe saber dónde está todo antes de notar el estilo.
- **Escena:** un grupo de amigos en la mesa, en el súper o en el coche, con el celular en una mano, de día o de noche. Por eso los dos temas reciben el mismo cuidado y el automático sigue al celular.
- **Carácter:** confiable como una app de finanzas, cálido como una app entre amigos. Nada de vidrio esmerilado, gradientes ni adornos.

## Colors

Cada color tiene un trabajo. Los valores de tema oscuro llevan el sufijo `-dark`.

### Primary
- **Índigo de marca** (`brand`): solo lo que se puede tocar. Botón principal, botón "+", pestaña activa, interruptores encendidos y foco de teclado.
- **Índigo para texto** (`brand-ink`): enlaces y acciones de texto como "Confirmar".
- **Índigo suave** (`brand-tint`): fondos de avisos que piden una acción, como un pago por confirmar.

### Money
- **Te deben** (`positive`, verde) y **debes** (`negative`, naranja). Son iguales en cualquier color de marca, para que el dinero siempre se lea igual.
- El color nunca va solo: siempre lo acompaña "te deben", "debes" o "prestaste".

### Member palette
Seis colores para avatares, categorías y gráficas: naranja, verde, rosa, azul, amarillo y morado. Las iniciales van en blanco (`on-member`), salvo sobre el amarillo, que lleva tinta (`on-member-yellow`). A cada miembro se le asigna un color según su orden de llegada al Plan.

### Neutral
- `canvas` es el fondo de la pantalla; `surface`, el de las tarjetas, filas y la barra de abajo; `surface-raised`, el de las hojas y los diálogos.
- `ink` es el texto principal; `ink-muted`, el secundario. Ningún monto va en `ink-muted`.
- `line` separa; `line-strong` dibuja el borde de los campos y controles (contraste de al menos 3:1).

### States
- `danger` para errores y acciones destructivas. `warning` para avisos que no bloquean.
- El éxito usa `positive`.

### Named Rules
- **Una sola voz de acción.** Si algo es índigo, se puede tocar.
- **Contraste medido.** Cada par de texto y fondo cumple WCAG 2.2 AA en los dos temas: 4.5:1 para texto normal y 3:1 para texto grande, íconos y bordes de controles. Una prueba en `src/styles/tokens.test.ts` lo vigila.

## Typography

**Inter** variable, servida desde nuestro dominio con `next/font`, solo con el subconjunto latino. Es una sola familia para toda la app; la landing podrá sumar una para títulos en su módulo.

### Hierarchy
| Estilo | Tamaño / interlineado | Peso | Uso |
|---|---|---|---|
| `amount-display` | 32 / 1.1 | 700 | El saldo grande de un Plan |
| `title` | 24 / 1.2 | 700 | Título de pantalla y nombre del Plan |
| `heading` | 18 / 1.3 | 600 | Títulos de hojas y secciones |
| `body` | 16 / 1.5 | 400 | Texto y campos (16 px evita que el iPhone haga zoom al escribir) |
| `body-sm` | 14 / 1.45 | 400 | Descripciones y textos de apoyo |
| `label` | 14 / 1.3 | 600 | Botones, pestañas y etiquetas |
| `caption` | 13 / 1.4 | 500 | Fechas, encabezados de día y metadatos |

### Named Rules
- **Cifras tabulares.** Todo monto usa `font-variant-numeric: tabular-nums` para que las cifras queden alineadas.
- **Nada por debajo de 13 px.**

## Layout

- Pensada primero para celular, desde 360 px de ancho. Márgenes laterales de 16 px y espaciado en múltiplos de 4 px.
- **Celular:** barra superior, contenido y barra de abajo (Planes · Avisos · Ajustes) con la zona segura del iPhone. El botón "+" flota abajo a la derecha, sobre la barra.
- **Desde 768 px:** la barra de abajo pasa a un riel lateral de 88 px, el botón "+" sube a la parte de arriba del riel y el contenido se centra con un ancho máximo de 640 px.
- Los formularios abren en hojas que suben desde abajo en celular y en diálogos centrados en escritorio.

## Elevation & Depth

Tres niveles y nada más: fondo (`canvas`), tarjeta (`surface`) y capa que sube (`surface-raised`: hojas, diálogos y el botón "+").

- **Claro:** sombras suaves con desplazamiento. Las tarjetas llevan `0 1px 3px rgb(16 18 40 / 6%), 0 1px 2px rgb(16 18 40 / 4%)` y las capas que suben `0 8px 24px rgb(16 18 40 / 12%), 0 2px 6px rgb(16 18 40 / 8%)`.
- **Oscuro:** sin sombras. La profundidad sale del tono de la superficie y de bordes `line`.

## Shapes

| Token | Medida | Uso |
|---|---|---|
| `sm` | 8 px | Etiquetas de estado y chips |
| `md` | 12 px | Botones, campos y avisos |
| `lg` | 16 px | Tarjetas, hojas y diálogos |
| `full` | círculo | Avatares, el botón "+" y los íconos de categoría |

## Components

- **Botones:** 44 px de alto como mínimo. Hay cuatro variantes: principal (índigo), secundario (superficie con borde), discreto (solo texto índigo) y peligroso (rojo). Al cargar mantienen su ancho y muestran un indicador; desactivados bajan su opacidad y no responden.
- **Campos:** 48 px de alto, borde `line-strong` y foco con anillo índigo de 2 px. La etiqueta va arriba, la ayuda abajo en `ink-muted` y el error abajo en `danger`, con ícono. El campo de monto usa teclado decimal y muestra el símbolo de la moneda.
- **Tarjeta de saldo:** el componente protagonista. Lleva la etiqueta, el monto grande en el color de dinero, quién debe qué y dos acciones.
- **Filas de gasto:** ícono de categoría en círculo, descripción, quién pagó y, a la derecha, cuánto te toca. Se agrupan por día.
- **Avatares:** círculo con iniciales en el color del miembro. Un miembro pendiente se dibuja con borde punteado y sin relleno.
- **Pestañas:** subrayado índigo de 3 px en la activa; se mueven con las flechas del teclado.
- **Hojas:** suben desde abajo con esquinas superiores de 16 px y una barra para arrastrar. Se cierran con Escape, con el fondo o con el botón de cerrar.
- **Avisos en pantalla:** abajo y centrados, encima de la barra; desaparecen solos y dejan leer el mensaje.

### Motion
- **Duraciones:** 120 ms para presionar, 200 ms para cambios de estado y 280 ms para que una hoja entre.
- **Curva:** salida suave, `cubic-bezier(0.22, 1, 0.36, 1)`.
- **Momento propio:** al saldarse un Plan, la tarjeta de saldo muestra "¡Ya quedaron!": un círculo verde con palomita crece, salen diez chispas en los colores de los miembros y las palabras suben un poco. Dura menos de un segundo y se ve una sola vez.
- **Micro-animaciones:** un gasto recién agregado entra desde arriba con un fondo índigo suave que se desvanece; un estado que acaba de cambiar ("Confirmado") aparece creciendo un poco.
- Con `prefers-reduced-motion` solo hay desvanecidos: nada se desplaza ni rebota.

## Do's and Don'ts

- **Sí:** usar los tokens. Escribir "te deben" o "debes" junto a cada monto con color. Probar cada pantalla en claro, en oscuro y a 360 px.
- **No:** usar colores sueltos ni la variante `dark:` de Tailwind (el tema cambia a través de los tokens). Usar índigo en algo que no se puede tocar. Usar emojis como íconos de la interfaz: el emoji solo es del Plan, porque lo elige la persona. Poner sombras en el tema oscuro.

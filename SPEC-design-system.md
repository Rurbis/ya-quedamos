# SPEC-design-system: Sistema de diseño

> **Estado:** aprobada el 17 de diciembre de 2026; estilo nuevo aprobado el 18 de diciembre de 2026 · **Plan:** [tasks/plan.md](tasks/plan.md) · **Módulo:** 2 de 14 (`design-system`) · **Depende de:** `foundation`
> Especificación general: [SPEC.md](SPEC.md) · Verdad del producto para diseño: [PRODUCT.md](PRODUCT.md)

## 1. Objetivo

Decidir una sola vez cómo se ve y cómo se siente Ya Quedamos, y dejarlo construido para que ningún módulo siguiente tenga que decidir nada visual:

1. **Elegir el estilo** entre tres direcciones visuales.
2. **Escribirlo en `DESIGN.md`**: colores, tipografía, espaciado, esquinas, sombras y movimiento, para el tema claro y el oscuro.
3. **Construir los componentes base** (botones, campos, hojas que suben desde abajo, pestañas, avisos…) y el esqueleto de la app para celular, accesibles desde el inicio.

Al terminar, `identity` arma el login usando estas piezas, sin inventar estilos.

## 2. Alcance

**Incluye:**
- Las tres direcciones visuales y la elegida.
- `PRODUCT.md` (ya escrito, sale de SPEC.md) y `DESIGN.md`.
- Los tokens de diseño en CSS para claro y oscuro, y el tema automático con selector manual.
- Las fuentes, guardadas en nuestro propio servidor.
- Los componentes base y el esqueleto de la app: la barra de abajo, el botón "+" y la barra superior.
- El elemento distintivo del estilo elegido, las micro-animaciones y la celebración "¡Ya quedaron!".
- Una página de catálogo, `/diseno`, con cada componente en todos sus estados, para revisarla en el celular y probarla.
- Pruebas automáticas de accesibilidad y contraste.

**No incluye:**
- Pantallas con datos reales: el login llega en `identity` y los Planes en `plans`.
- Los componentes de cada dominio (formulario de gasto, saldos, escaneo). Cada módulo los arma con estas piezas.
- Las gráficas: aquí solo se define su paleta; se construyen en `insights`.
- La landing, el logotipo, el manifest y los íconos de la PWA: llegan en `landing`. Mientras tanto el nombre se escribe con la tipografía de títulos.

## 3. Lo que necesito de ti

| Cuándo | Qué |
|---|---|
| Listo | Elegir la dirección: **Estándar en índigo** (17 de diciembre de 2026), reemplazada por **Violeta y crema** (18 de diciembre de 2026) |
| Listo | Aprobar esta especificación, incluidas las 3 dependencias nuevas de la sección 4 (17 de diciembre de 2026) |
| Al final | Abrir `/diseno` en tu celular, en claro y en oscuro, y decirme qué no te convence |

## 4. Decisiones del módulo

| Tema | Decisión |
|---|---|
| Dirección visual | **Violeta y crema.** Fondo lila, tarjetas crema, paneles arena y el violeta como color de marca (`#6F1ED7` en claro, `#8A43F0` en oscuro), con un tema oscuro violeta muy profundo (`#150A24`). Se inspira en la app ficticia Buckme, de Grand Theft Auto VI, y en Nu, sin usar sus logos, personajes ni letras. Se aprobó sobre un boceto interactivo el 18 de diciembre de 2026 y reemplaza al "Estándar en índigo", que se había elegido un día antes. La estructura conocida de la categoría se conserva; la landing usa el mismo estilo con más expresión en su módulo |
| Elemento distintivo | Un ticket con cara y cuatro ánimos (debes, faltan pagos, falta uno, todos a mano). Es un dibujo propio en SVG, en código, sin imágenes que descargar. El mismo ticket, simplificado y con una palomita recortada, es el logo |
| Nombre | Siempre "Ya Quedamos", con mayúsculas, también en el logo |
| Tokens | Variables CSS en la configuración de Tailwind 4 (`@theme`), en `src/styles/`. Los componentes usan los tokens, nunca colores sueltos |
| Tema | Automático según el celular, con selector Automático / Claro / Oscuro guardado en el dispositivo. Sin parpadeo del tema equivocado al cargar. En `identity` se guarda también en el perfil |
| Color | El violeta rellena solo lo que se puede tocar; en texto marca títulos y saldos. El degradado a magenta vive en tres lugares: la tarjeta principal, la entrada y la celebración; las tarjetas de Plan llevan otros tres, según el saldo. Seis colores vivos para miembros, categorías y gráficas, cada uno con una versión más oscura para texto y líneas. Colores de estado (éxito, aviso, error) solo donde significan algo. El color nunca es la única señal: deber o que te deban también se dice con texto |
| Tipografía | Figtree para toda la app y Quicksand solo para el nombre, servidas desde nuestro dominio con `next/font` (el navegador no le pide nada a Google). Números tabulares en todos los montos |
| Medidas | Espaciado en múltiplos de 4 px, esquinas de 18 a 32 px y áreas táctiles de al menos 44 × 44 px |
| Hojas y diálogos | El elemento nativo `<dialog>` del navegador, que ya maneja el foco y la tecla Escape. Sin librería de componentes |
| Animación | CSS con resortes hechos con `linear()`, sin librerías. Entre pantallas, el componente `<ViewTransition>` de React 19.3. Si el celular pide menos movimiento (`prefers-reduced-motion`), se reducen a un desvanecido o se quitan |
| Montos | Una función `formatMoney` en `src/lib/money/` que da formato con `Intl.NumberFormat("es-MX")` a partir de centavos, con pruebas |
| Estructura | Componentes en `src/components/ui/`, el esqueleto en el grupo de rutas `(app)` y el catálogo en `/diseno` (no se indexa en buscadores; en `launch` se decide si sigue visible) |
| Dependencias nuevas (piden tu aprobación) | `lucide-react` para íconos (licencia ISC; se incluye solo cada ícono usado), `sonner` para los avisos en pantalla (licencia MIT, muy ligera) y `@axe-core/playwright` para probar accesibilidad (licencia MPL-2.0, solo en desarrollo) |

## 5. Componentes base

Cada uno se muestra en `/diseno` con sus estados: normal, al pasar el mouse, con foco de teclado, presionado, desactivado y, cuando aplica, cargando y con error.

| Grupo | Componentes |
|---|---|
| Acciones | Botón (principal, secundario, discreto, peligroso), botón de solo ícono, enlace |
| Formularios | Campo de texto, campo de monto (teclado numérico y símbolo de la moneda), área de texto, selector, casilla, interruptor, opciones segmentadas (para el tema y la forma de dividir) y el contenedor con etiqueta, ayuda y error |
| Datos | Avatar de miembro (iniciales con su color, foto o miembro pendiente), miembros con palomita o reloj según si ya quedaron, monto (positivo, negativo, cero, cifras largas) y su versión que rueda al cambiar, barra de avance, fila de lista, encabezado de sección por fecha, etiqueta de estado ("por confirmar", "confirmado", "pendiente") |
| Estados de pantalla | Vacío, cargando (esqueleto) y error con acción para reintentar. Si la pantalla entera no se puede dibujar, el ticket lo dice y ofrece recargar; si es porque hay una versión nueva, o porque regresó la conexión, se recarga sola ◆. Si sus archivos tardan o no llegan, lo dice la propia página, sin esperar a sus estilos (SPEC-launch §4) |
| Navegación | Barra superior (regresar, título, acciones), pestañas con flechas del teclado y que también se deslizan con el dedo ◆, la campanita de Avisos (fija arriba en todas las pantallas), barra flotante (Planes · Amigos · Ajustes), el botón "+" con sus dos acciones (Agregar gasto · Escanear ticket), el menú de tu foto (Ajustes · Cerrar sesión), accesos redondos y la barra de acciones de un Plan |
| Capas | Hoja que sube desde abajo, diálogo de confirmación y avisos en pantalla |
| Identidad | Logo, nombre, el ticket con sus cuatro ánimos, la tarjeta principal, la tarjeta de Plan, la entrada de la app y la celebración "¡Ya quedaron!" |

En pantallas anchas (desde 768 px) la barra de abajo pasa a un riel lateral y el contenido se centra con un ancho máximo cómodo para leer.

## 6. Orden de trabajo

Al aprobar esta especificación se detalla en `tasks/plan.md` y `tasks/todo.md`.

1. Escribir `DESIGN.md` con el contrato del estilo Estándar en índigo.
2. Tokens claro/oscuro, fuentes y tema sin parpadeo, con la prueba de contraste.
3. `formatMoney` con pruebas primero (TDD).
4. Acciones y formularios.
5. Datos y estados de pantalla.
6. Pestañas, hoja, diálogo y avisos.
7. Esqueleto de la app: barras, botón "+" y versión de escritorio.
8. Elemento distintivo, micro-animaciones y celebración.
9. Página `/diseno` y pruebas de Playwright con axe.
10. `CONSTRAINTS.md` (las reglas nuevas pasan a bloquear), README y revisión contigo.

El 18 de diciembre de 2026, con los pasos 1 a 8 listos en índigo, se aprobó el estilo nuevo. Antes del paso 9 se rehacen los pasos 1, 2 y 4 a 8 con ese estilo (fase 3 bis de `tasks/todo.md`).

## 7. Criterios de aceptación

1. `DESIGN.md` describe la dirección elegida y todos los tokens de claro y oscuro: colores con su uso, escala tipográfica, espaciado, esquinas, sombras y bordes, y movimiento.
2. Ningún componente usa colores sueltos: todo sale de los tokens.
3. El tema sigue al celular por defecto, el selector manual funciona y se recuerda, y al recargar no aparece ni por un instante el tema equivocado (lo comprueba Playwright).
4. Una prueba calcula el contraste de cada par de texto y fondo de los tokens en los dos temas: al menos 4.5:1 para texto normal y 3:1 para texto grande, íconos y bordes de controles (fórmula de WCAG 2.2).
5. `/diseno` muestra cada componente de la sección 5 con todos sus estados.
6. axe no encuentra violaciones graves ni críticas en `/diseno`, en claro y en oscuro, en celular y en escritorio.
7. Todo se puede usar con teclado y el foco siempre se ve. La hoja y el diálogo mantienen el foco dentro, se cierran con Escape y lo regresan al botón que los abrió.
8. Cada elemento que se puede tocar en `/diseno` responde en al menos 44 × 44 px (lo comprueba Playwright). Los enlaces dentro de una frase quedan fuera, como en WCAG 2.5.8: agrandarlos taparía el renglón de al lado.
9. Con `prefers-reduced-motion` activado no hay desplazamientos, rebotes, cifras que ruedan, entrada ni confeti.
10. `formatMoney` tiene pruebas con cero, negativos, montos de millones y tres monedas, y todos los montos usan números tabulares.
11. El esqueleto funciona desde 360 px de ancho hasta escritorio, y con el texto al 200 % nada se corta ni se encima.
12. El CI está en verde, la cobertura de `src/lib` no baja y el Worker sigue dentro de la tolerancia de tamaño de `CONSTRAINTS.md`.
13. Revisaste `/diseno` en tu celular y lo aprobaste.

## 8. Riesgos

| Riesgo | Qué hacemos |
|---|---|
| El estilo se ve bien en una muestra y cansa en la app completa | `/diseno` muestra todo junto en los dos temas antes de seguir; lo ajustamos ahí, no en cada pantalla |
| Los colores vivos (sobre todo el amarillo) no alcanzan el contraste | Cada color tiene una versión oscura para texto y líneas; la prueba de contraste lo vigila |
| Las fuentes hacen lenta la primera carga | Máximo dos familias, solo los caracteres latinos y `font-display: swap`; se mide el peso |
| La animación de la hoja nativa no funciona igual en Safari de iPhone | Se prueba en WebKit con Playwright; si falla, la hoja aparece sin animación, pero funciona |
| El estilo se parece demasiado a Buckme o a Nu | Solo se toman ideas de composición y color; logo, personaje, letras y textos son propios, y `DESIGN.md` lo dice |
| La entrada estorba a quien solo quiere anotar un gasto | Una vez por sesión, unos dos segundos, se salta con un toque y no existe con movimiento reducido |
| Construir componentes que nadie usa | Solo los de la sección 5; los de cada dominio se hacen en su módulo |

## 9. Preguntas resueltas

1. **Dirección visual:** Estándar en índigo (17 de diciembre de 2026); desde el 18 de diciembre de 2026, Violeta y crema.

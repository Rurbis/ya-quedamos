# SPEC-design-system: Sistema de diseño

> **Estado:** aprobada el 17 de diciembre de 2026 · **Plan:** [tasks/plan.md](tasks/plan.md) · **Módulo:** 2 de 14 (`design-system`) · **Depende de:** `foundation`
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
| Listo | Elegir la dirección: **Estándar en índigo** (17 de diciembre de 2026) |
| Listo | Aprobar esta especificación, incluidas las 3 dependencias nuevas de la sección 4 (17 de diciembre de 2026) |
| Al final | Abrir `/diseno` en tu celular, en claro y en oscuro, y decirme qué no te convence |

## 4. Decisiones del módulo

| Tema | Decisión |
|---|---|
| Dirección visual | **Estándar en índigo.** El estilo de la categoría (como Splitwise o Tricount) bien hecho: estructura conocida, lista limpia y avatares con iniciales. El color de marca es índigo (`#4C4FD6` en claro, `#8F93FF` en oscuro) y el tema oscuro es azul muy profundo (`#0F1330`). El verde de "te deben" y el naranja de "debes" no cambian. Se eligió entre tres direcciones (Talavera, La cuenta y Estándar) y luego entre tres colores (esmeralda, índigo y rosa mexicano), dibujadas sobre la pantalla del Plan; la landing usa el mismo estilo con más expresión en su módulo |
| Tokens | Variables CSS en la configuración de Tailwind 4 (`@theme`), en `src/styles/`. Los componentes usan los tokens, nunca colores sueltos |
| Tema | Automático según el celular, con selector Automático / Claro / Oscuro guardado en el dispositivo. Sin parpadeo del tema equivocado al cargar. En `identity` se guarda también en el perfil |
| Color | Un color de marca que marca solo lo que se puede tocar. Seis colores vivos para miembros, categorías y gráficas, cada uno con una versión más oscura para texto y líneas. Colores de estado (éxito, aviso, error) solo donde significan algo. El color nunca es la única señal: deber o que te deban también se dice con texto |
| Tipografía | Máximo dos familias, servidas desde nuestro dominio con `next/font` (el navegador no le pide nada a Google). Números tabulares en todos los montos |
| Medidas | Espaciado en múltiplos de 4 px, esquinas de 12 a 16 px y áreas táctiles de al menos 44 × 44 px |
| Hojas y diálogos | El elemento nativo `<dialog>` del navegador, que ya maneja el foco y la tecla Escape. Sin librería de componentes |
| Animación | Solo CSS, con duraciones cortas. Si el celular pide menos movimiento (`prefers-reduced-motion`), se reducen a un desvanecido o se quitan |
| Montos | Una función `formatMoney` en `src/lib/money/` que da formato con `Intl.NumberFormat("es-MX")` a partir de centavos, con pruebas |
| Estructura | Componentes en `src/components/ui/`, el esqueleto en el grupo de rutas `(app)` y el catálogo en `/diseno` (no se indexa en buscadores; en `launch` se decide si sigue visible) |
| Dependencias nuevas (piden tu aprobación) | `lucide-react` para íconos (licencia ISC; se incluye solo cada ícono usado), `sonner` para los avisos en pantalla (licencia MIT, muy ligera) y `@axe-core/playwright` para probar accesibilidad (licencia MPL-2.0, solo en desarrollo) |

## 5. Componentes base

Cada uno se muestra en `/diseno` con sus estados: normal, al pasar el mouse, con foco de teclado, presionado, desactivado y, cuando aplica, cargando y con error.

| Grupo | Componentes |
|---|---|
| Acciones | Botón (principal, secundario, discreto, peligroso), botón de solo ícono, enlace |
| Formularios | Campo de texto, campo de monto (teclado numérico y símbolo de la moneda), área de texto, selector, casilla, interruptor, opciones segmentadas (para el tema y la forma de dividir) y el contenedor con etiqueta, ayuda y error |
| Datos | Avatar de miembro (iniciales con su color, foto o miembro pendiente), monto (positivo, negativo, cero, cifras largas), fila de lista, encabezado de sección por fecha, etiqueta de estado ("por confirmar", "confirmado", "pendiente") |
| Estados de pantalla | Vacío, cargando (esqueleto) y error con acción para reintentar |
| Navegación | Barra superior (regresar, título, acciones), pestañas con flechas del teclado, barra de abajo (Planes · Avisos · Ajustes) y el botón "+" con sus dos acciones (Agregar gasto · Escanear ticket) |
| Capas | Hoja que sube desde abajo, diálogo de confirmación y avisos en pantalla |
| Identidad | El elemento distintivo del estilo elegido y la celebración "¡Ya quedaron!" |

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

## 7. Criterios de aceptación

1. `DESIGN.md` describe la dirección elegida y todos los tokens de claro y oscuro: colores con su uso, escala tipográfica, espaciado, esquinas, sombras y bordes, y movimiento.
2. Ningún componente usa colores sueltos: todo sale de los tokens.
3. El tema sigue al celular por defecto, el selector manual funciona y se recuerda, y al recargar no aparece ni por un instante el tema equivocado (lo comprueba Playwright).
4. Una prueba calcula el contraste de cada par de texto y fondo de los tokens en los dos temas: al menos 4.5:1 para texto normal y 3:1 para texto grande, íconos y bordes de controles (fórmula de WCAG 2.2).
5. `/diseno` muestra cada componente de la sección 5 con todos sus estados.
6. axe no encuentra violaciones graves ni críticas en `/diseno`, en claro y en oscuro, en celular y en escritorio.
7. Todo se puede usar con teclado y el foco siempre se ve. La hoja y el diálogo mantienen el foco dentro, se cierran con Escape y lo regresan al botón que los abrió.
8. Cada elemento que se puede tocar en `/diseno` mide al menos 44 × 44 px (lo comprueba Playwright).
9. Con `prefers-reduced-motion` activado no hay animaciones de desplazamiento ni rebotes.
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
| Construir componentes que nadie usa | Solo los de la sección 5; los de cada dominio se hacen en su módulo |

## 9. Preguntas resueltas

1. **Dirección visual:** Estándar en índigo (17 de diciembre de 2026).

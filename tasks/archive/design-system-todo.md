# Tareas: módulo `design-system`

> Plan: [plan.md](design-system-plan.md) · Especificación: [SPEC-design-system.md](../../SPEC-design-system.md) · Módulo anterior: [archive/foundation-todo.md](foundation-todo.md)

## Fase 1: Fundamentos (rama `feat/design-foundations`)

- [x] **Tarea 1: DESIGN.md**
  - Aceptación: describe el estilo Estándar en índigo y todos los tokens de claro y oscuro (colores con su uso, tipografía, espaciado, esquinas, sombras, bordes y movimiento), y las reglas de uso del color.
  - Verificar: lectura contra SPEC-design-system §4 y §7.1.
  - Archivos: `DESIGN.md`.
  - Depende de: nada. Tamaño: S.
- [x] **Tarea 2: tokens, fuente y tema**
  - Aceptación: `tokens.css` con los dos temas; Tailwind solo expone colores del sistema; Inter servida desde nuestro dominio; tema automático y manual sin parpadeo; la prueba de contraste pasa.
  - Verificar: `npm test` (contraste y resolución del tema), `npm run build`, revisión en el navegador en claro y oscuro.
  - Archivos: `src/styles/tokens.css`, `src/app/globals.css`, `src/app/layout.tsx`, `src/lib/theme/*`, `src/styles/tokens.test.ts`.
  - Depende de: 1. Tamaño: M.
- [x] **Tarea 3: `formatMoney` con TDD**
  - Aceptación: da formato a centavos con `Intl.NumberFormat("es-MX")`; probada con cero, negativos, millones y tres monedas.
  - Verificar: `npm run test:coverage` (cobertura de `src/lib/money` ≥ 95 %).
  - Archivos: `src/lib/money/format-money.ts`, `src/lib/money/format-money.test.ts`.
  - Depende de: nada. Tamaño: S.

### Checkpoint A
- [x] Contraste, tema y `formatMoney` en verde; CI en verde (PR #9).

## Fase 2: Componentes (rama `feat/ui-components`)

- [x] **Tarea 4: acciones y formularios**
  - Hecho además: `parseMoney` (lee lo que la persona escribe en el campo de monto, con pruebas) y una primera versión de `/diseno` para revisar cada componente; la tarea 9 la completa con las pruebas de accesibilidad.
  - Aceptación: botón (4 variantes, cargando, solo ícono), enlace, campo de texto, campo de monto, área de texto, selector, casilla, interruptor, opciones segmentadas y contenedor con etiqueta, ayuda y error. Áreas táctiles ≥ 44 px y foco visible.
  - Verificar: `npm run typecheck`, `npm run lint` y revisión en `/diseno`.
  - Archivos: `src/components/ui/*`.
  - Depende de: 2. Tamaño: M.
- [x] **Tarea 5: datos y estados de pantalla**
  - Aceptación: avatar (iniciales, foto, pendiente), monto (positivo, negativo, cero, cifras largas), fila de lista, encabezado de sección, etiqueta de estado, y los estados vacío, cargando y error.
  - Verificar: igual que la tarea 4.
  - Archivos: `src/components/ui/*`.
  - Depende de: 2 y 3. Tamaño: M.
- [x] **Tarea 6: pestañas, hoja, diálogo y avisos**
  - Aceptación: pestañas con flechas del teclado; hoja y diálogo con foco atrapado, Escape y regreso del foco; avisos con `sonner`.
  - Verificar: pruebas de Playwright de teclado y foco.
  - Archivos: `src/components/ui/*`, `e2e/*`.
  - Depende de: 4. Tamaño: M.

## Fase 3: Esqueleto (rama `feat/app-shell`)

- [x] **Tarea 7: esqueleto de la app**
  - Aceptación: barra superior, barra de abajo (Planes · Avisos · Ajustes), botón "+" con sus dos acciones y riel lateral desde 768 px. Funciona desde 360 px.
  - Verificar: Playwright en celular y escritorio.
  - Archivos: `src/app/(app)/layout.tsx`, `src/components/shell/*`.
  - Depende de: 6. Tamaño: M.
- [x] **Tarea 8: movimiento y celebración**
  - Aceptación: micro-animaciones al agregar y confirmar, y la celebración "¡Ya quedaron!"; con movimiento reducido no hay desplazamientos ni rebotes.
  - Verificar: Playwright con `reducedMotion: "reduce"`.
  - Archivos: `src/components/ui/*`, `src/styles/*`.
  - Depende de: 7. Tamaño: S.

### Checkpoint B
- [x] El esqueleto funciona en 360 px y en escritorio; CI en verde (PR #11).

## Fase 3 bis: estilo nuevo, Violeta y crema (rama `feat/violet-redesign`)

El autor aprobó el boceto interactivo el 18 de diciembre de 2026.

- [x] **Tarea 11: reglas y base**
  - Aceptación: SPEC, PRODUCT y DESIGN describen el estilo nuevo; tokens, fuentes, esquinas y resortes en código; la prueba de contraste pasa en los dos temas.
  - Verificar: `npm test` y `npm run build`.
  - Archivos: `*.md`, `src/styles/*`, `src/app/globals.css`, `src/app/layout.tsx`.
- [x] **Tarea 12: marca y cifras**
  - Aceptación: logo, nombre, ticket con cuatro ánimos y montos que ruedan; los lectores de pantalla leen el monto completo una sola vez.
  - Verificar: `npm test`, `npm run typecheck` y revisión en `/diseno`.
  - Archivos: `src/components/brand/*`, `src/components/ui/amount.tsx`.
- [x] **Tarea 13: componentes, navegación y pantallas**
  - Aceptación: todas las piezas de SPEC-design-system §5 con el estilo nuevo; barra flotante, barra de acciones del Plan y accesos; `/diseno/planes` y `/diseno/plan` comparten cuentas que cuadran.
  - Verificar: Playwright en celular y escritorio; nada se desborda a 360 px.
  - Archivos: `src/components/*`, `src/app/*`, `e2e/*`.
- [x] **Tarea 14: entrada, transición y celebración**
  - Aceptación: entrada una vez por sesión que se salta con un toque; el ticket y el saldo viajan de la tarjeta al Plan; celebración a pantalla completa con foco atrapado; nada de esto se mueve con movimiento reducido.
  - Verificar: Playwright con `reducedMotion: "reduce"` y sin él.
  - Archivos: `src/components/brand/*`, `src/components/ui/celebration.tsx`, `src/app/globals.css`.

### Checkpoint C
- [x] El estilo nuevo está publicado, los dos temas pasan contraste y el CI está en verde (PR #12).

## Fase 4: Catálogo y cierre (rama `test/design-catalog`)

- [x] **Tarea 9: `/diseno` y pruebas de accesibilidad**
  - Aceptación: cada componente con todos sus estados; axe sin violaciones graves ni críticas en claro y oscuro, celular y escritorio; áreas táctiles ≥ 44 px; tema sin parpadeo al recargar.
  - Verificar: `npm run test:e2e`.
  - Archivos: `src/app/diseno/*`, `e2e/accessibility.spec.ts`, `e2e/theme.spec.ts`, `package.json`.
  - Depende de: 8. Tamaño: M.
- [x] **Tarea 10: cierre**
  - Aceptación: `CONSTRAINTS.md` con axe y contraste como reglas que bloquean; README actualizado; tamaño del Worker medido.
  - Verificar: CI en verde y despliegue correcto.
  - Archivos: `CONSTRAINTS.md`, `README.md`.
  - Depende de: 9. Tamaño: S.

### Checkpoint final
- [ ] Se cumplen los 13 criterios de SPEC-design-system §7.
- [x] El autor revisó el estilo publicado y lo aprobó (18 de diciembre de 2026).

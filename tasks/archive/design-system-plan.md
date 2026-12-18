# Plan de implementación: módulo `design-system`

> Especificación: [SPEC-design-system.md](../../SPEC-design-system.md) · Lista de tareas: [todo.md](design-system-todo.md) · Módulo anterior: [archive/foundation-plan.md](foundation-plan.md)

## Resumen

Convertir la dirección elegida (Violeta y crema; antes, Estándar en índigo) en un sistema que se pueda usar: `DESIGN.md`, tokens para claro y oscuro, componentes base accesibles, el esqueleto de la app y una página de catálogo (`/diseno`) con pruebas de accesibilidad.

## Decisiones de arquitectura

Revisadas en la documentación oficial el 17 de diciembre de 2026:

- **Tokens en dos capas.** Las variables de cada tema (`--yq-*`) viven en `src/styles/tokens.css` y cambian según el tema. Tailwind las expone como utilidades con `@theme inline` y se borra su paleta por defecto (`--color-*: initial`), así nadie usa un color fuera del sistema. Fuente: https://tailwindcss.com/docs/theme#referencing-other-variables y https://tailwindcss.com/docs/theme#overriding-the-default-theme
- **Tema sin parpadeo.**
  - "Automático" no necesita JavaScript: es `@media (prefers-color-scheme: dark)` sobre `:root` sin atributo.
  - Si la persona elige Claro u Oscuro, un script en línea dentro de `<head>` pone `data-theme` en `<html>` antes de pintar, leyendo `localStorage`. `<html>` lleva `suppressHydrationWarning`, y el selector vuelve a aplicar el atributo en `useLayoutEffect` por el remontaje de desarrollo.
  - Los componentes no usan la variante `dark:`; todo cambia a través de los tokens.
  - Fuente: guía local de Next.js 16, `node_modules/next/dist/docs/app/guides/preventing-flash-before-hydration.md`, secciones "Themes" y "Re-applying attributes in development".
  - En `launch`, la política de seguridad de contenido (CSP) tendrá que permitir ese script por su hash.
- **Fuentes:** Figtree variable para la app y Quicksand 700 para el nombre, con `next/font/google`, solo el subconjunto latino. Next las sirve desde nuestro dominio, así que el navegador no le pide nada a Google. Fuente: `node_modules/next/dist/docs/app/getting-started/fonts.md` ("Google Fonts").
- **Hojas y diálogos:** el elemento `<dialog>` con `showModal()`. Ya trae el foco atrapado, Escape y el fondo inerte. La animación de entrada usa `@starting-style`; si un navegador no la soporta, la hoja aparece sin animación.
- **Movimiento:** resortes con la función `linear()` de CSS, sin librería. Las cifras que ruedan son columnas de dígitos que cambian con `transform`. De la tarjeta al Plan se usa `<ViewTransition>`, que React 19.3 ya trae; si el navegador no lo soporta, la pantalla cambia sin animación. Fuente: guía local de Next.js 16, `node_modules/next/dist/docs/app/guides/view-transitions.md`.
- **El ticket y el logo** son SVG dentro de componentes de React: se pintan con los tokens, cambian de tema solos y no hay imágenes que descargar.
- **Íconos:** `lucide-react`, importando cada ícono por nombre. **Avisos:** `sonner`, con `<Toaster />` en el layout.
- **Pruebas:**
  - Vitest para lo puro: `formatMoney`, la resolución del tema y el contraste de los tokens. Esta última prueba lee `tokens.css` y calcula la fórmula de WCAG.
  - Playwright para el comportamiento real en `/diseno`: teclado, foco, tamaños táctiles, tema sin parpadeo y movimiento reducido.
  - `@axe-core/playwright` en los dos temas y en celular y escritorio.
- **Ramas y PRs:** uno por bloque, con "Rebase and merge" y fusión automática al pasar el CI.
  1. `feat/design-foundations` (tareas 1 a 3)
  2. `feat/ui-components` (4 a 6)
  3. `feat/app-shell` (7 y 8)
  4. `feat/violet-redesign` (11 a 14, el estilo nuevo)
  5. `test/design-catalog` (9 y 10)

## Orden y dependencias

```
1 DESIGN.md ─► 2 tokens + fuente + tema ─► 4 acciones y formularios ─► 6 capas ─► 7 esqueleto ─► 8 movimiento ─► 9 catálogo + axe ─► 10 cierre
3 formatMoney ─────────────────────────────► 5 datos y estados ───────┘
```

## Checkpoints

- **A (después de la 3):** los tokens pasan la prueba de contraste, el tema no parpadea y `formatMoney` está cubierta.
- **B (después de la 8):** el esqueleto funciona en 360 px y en escritorio; el CI está en verde.
- **C (después de la 14):** el estilo nuevo está en toda la app, en los dos temas, y las pruebas de contraste, teclado y movimiento reducido pasan.
- **Final:** se cumplen los 13 criterios de SPEC-design-system §7, incluida tu revisión de `/diseno` en el celular.

## Riesgos

| Riesgo | Impacto | Qué hacemos |
|---|---|---|
| El remontaje de desarrollo borra `data-theme` | Bajo | `useLayoutEffect` lo vuelve a aplicar, como indica la guía de Next.js |
| La hoja con `<dialog>` se comporta distinto en Safari | Medio | Se prueba con Playwright y se deja una versión sin animación que siempre funciona |
| El Worker crece por los componentes | Bajo | Las pantallas son estáticas; se mide el tamaño en cada PR contra `CONSTRAINTS.md` |
| La prueba de contraste lee mal el CSS | Medio | `tokens.css` sigue un formato fijo y la prueba falla si no encuentra un token esperado |

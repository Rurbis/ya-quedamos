# Tareas: módulo `landing`

> Plan: [plan.md](landing-plan.md) · Especificación: [SPEC-landing.md](../../SPEC-landing.md) · Módulo anterior: [archive/platform-admin-todo.md](platform-admin-todo.md)

- [x] **Tarea 1: capturas y video**
  - Aceptación: `npm run captures` deja las pantallas en claro y oscuro y el video en `public/landing/`, con datos ficticios; criterio 4.
  - Verificar: correrlo dos veces y ver los archivos.
- [x] **Tarea 2: la página principal**
  - Aceptación: las ocho secciones, el ticket que se toca y el nombre que viaja a "Nuevo Plan"; criterios 1, 2, 3 y 5.
  - Verificar: `npm test`, `npx playwright test landing` y verla a 360, 768 y 1440 px en los dos temas.
- [x] **Tarea 3: privacidad y términos**
  - Aceptación: las dos páginas, los links en `/entrar`, `/bienvenida`, Ajustes y el pie; criterio 6.
  - Verificar: `npx playwright test landing accessibility identity`.
- [x] **Tarea 4: instalar la app y buscadores**
  - Aceptación: manifest, íconos, botón e instrucciones de iPhone, imagen para compartir, sitemap y robots; criterios 7 y 8.
  - Verificar: `npx playwright test landing`.
- [x] **Tarea 5: Lighthouse y cierre**
  - Aceptación: Lighthouse en el CI con los límites de SPEC §20, guía de pruebas, README con capturas, SPEC, CONSTRAINTS, DESIGN y el Worker medido; criterios 9 y 10.

### Checkpoint final
- [x] Se cumplen los criterios 1 a 10 de SPEC-landing §8.
- [ ] El autor sigue la guía de pruebas y lo aprueba (pendiente para su regreso).

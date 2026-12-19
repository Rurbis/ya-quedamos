# Tareas: módulo `identity`

> Plan: [plan.md](identity-plan.md) · Especificación: [SPEC-identity.md](../../SPEC-identity.md) · Módulo anterior: [archive/design-system-todo.md](design-system-todo.md)

## Fase 1: Base de datos (rama `feat/identity-database`)

- [x] **Tarea 1: perfiles, fotos y eliminar cuenta**
  - Aceptación: tabla `profiles`, espacio privado `avatars` y función `delete_my_account`, con sus reglas; nada se puede alcanzar sin sesión.
  - Verificar: `npx supabase test db`; al romper una regla a propósito, alguna prueba falla.
  - Archivos: `supabase/migrations/`, `supabase/tests/`, `.github/workflows/ci.yml`.

## Fase 2: Pantallas (rama `feat/identity-screens`)

- [x] **Tarea 2: piezas de sesión**
  - Aceptación: validaciones, mensajes de error, rutas de regreso seguras, proveedor de cuenta y Turnstile.
  - Verificar: `npm test` (pruebas primero).
  - Archivos: `src/lib/auth/`, `src/lib/profile/`, `src/components/auth/`.
- [x] **Tarea 3: entrar y registrarse**
  - Aceptación: criterios 1, 2, 4, 5, 6 y 11 de la especificación.
  - Verificar: `npx playwright test identity`.
  - Archivos: `src/app/(auth)/entrar/`.
- [x] **Tarea 4: contraseña**
  - Aceptación: criterio 3; el mismo flujo sirve para recuperar, crear y cambiar.
  - Verificar: `npx playwright test identity`.
  - Archivos: `src/app/(auth)/contrasena/`.
- [x] **Tarea 5: bienvenida y perfil**
  - Aceptación: criterios 9 y 10; editar nombre y foto desde Ajustes.
  - Verificar: `npx playwright test identity`.
  - Archivos: `src/app/(auth)/bienvenida/`, `src/app/(app)/ajustes/`.
- [x] **Tarea 6: cerrar sesión y eliminar cuenta**
  - Aceptación: criterio 8.
  - Verificar: `npx playwright test identity`.
- [x] **Tarea 7: correos y encabezados de seguridad**
  - Aceptación: criterio 13; encabezados en todas las páginas.
  - Archivos: `supabase/templates/`, `next.config.ts`.

### Checkpoint A
- [x] Todos los flujos pasan en Chrome, Android y iPhone, con accesibilidad y letra grande.

## Fase 3: Servicios y cierre (rama `docs/identity-close`)

- [x] **Tarea 8: Google, Turnstile y Resend en el proyecto de desarrollo**
  - Aceptación: criterio 14; se puede entrar en la versión publicada.
- [x] **Tarea 9: cierre**
  - Aceptación: `CONSTRAINTS.md`, README, SPEC y guía de pruebas al día.

### Checkpoint final
- [x] Se cumplen los criterios 1 a 15 de SPEC-identity §8.
- [ ] Criterio 16: el autor sigue la guía de pruebas y lo aprueba. El 19 de diciembre de 2026 pidió dejar sus pruebas pendientes y seguir con los demás módulos.

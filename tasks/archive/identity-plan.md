# Plan de implementación: módulo `identity`

> Especificación: [SPEC-identity.md](../../SPEC-identity.md) · Lista de tareas: [todo.md](identity-todo.md) · Módulo anterior: [archive/design-system-plan.md](design-system-plan.md)

## Resumen

Registro, inicio de sesión y perfil. Primero la base de datos con sus reglas probadas, luego las pantallas, y al final los servicios externos y la guía de pruebas para el autor.

## Decisiones de arquitectura

- **Todo en el navegador.** Las pantallas son estáticas (ADR-0001) y hablan con Supabase con la sesión de la persona. No hay rutas del Worker ni llave secreta. Se borra `src/lib/supabase/server.ts`, que nadie usa; vuelve con la primera ruta del Worker, en `receipts`.
- **Cerrado por defecto.** La primera migración quita los permisos automáticos de tablas y funciones. Una prueba general revisa las reglas que toda tabla debe cumplir, también las de los módulos que vienen.
- **Eliminar la cuenta** es una función de Postgres sin parámetros, así no hay forma de nombrar la cuenta de otra persona. Revisa que la sesión exista y tenga menos de 15 minutos (`auth.sessions`).
- **Un proveedor de cuenta** (`AccountProvider`) en el esqueleto de la app: sabe si hay sesión, carga el perfil y manda a `/entrar` o a `/bienvenida`.
- **Turnstile** se carga con su script oficial solo en las pantallas que lo usan. En local y en el CI usa las llaves de prueba de Cloudflare, así cada flujo comprueba también que el código antibots se manda.
- **Tipos de la base de datos** generados por Supabase (`src/lib/supabase/database.types.ts`). El CI falla si no coinciden con las migraciones.
- **Las pruebas de punta a punta** corren contra Supabase local y leen los códigos de su buzón (Mailpit). Cada prueba crea su propia cuenta.

## Orden

```
1 base de datos ─► 2 piezas de sesión ─► 3 entrar ─► 4 contraseña ─► 5 bienvenida y perfil ─► 6 eliminar cuenta ─► 8 servicios ─► 9 cierre
                                           └► 7 correos y encabezados ──────────────────────────────────────────────┘
```

Ramas: `feat/identity-database` (1), `feat/identity-screens` (2 a 7) y `docs/identity-close` (8 y 9).

## Riesgos

Los de SPEC-identity §9, y además:

| Riesgo | Qué hacemos |
|---|---|
| Publicar las pantallas antes de configurar los servicios dejaría la app sin entrada | Los servicios se configuran antes de fusionar la rama de pantallas. `/diseno` no pide sesión |
| Las pruebas dependen de que Cloudflare responda (Turnstile de prueba) | Si falla en el CI más de una vez, el widget se prueba en una sola prueba y el resto corre sin él |

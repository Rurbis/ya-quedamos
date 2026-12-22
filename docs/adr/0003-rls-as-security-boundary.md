# ADR-0003: Row Level Security es la frontera de seguridad

- **Estado:** Aceptado.
- **Fecha:** 17 de diciembre de 2026
- **Módulo:** `foundation`; se aplica desde `identity` en cada tabla nueva
- **Relacionado:** ADR-0001 (las pantallas leen los datos desde el navegador)

## Contexto

Por ADR-0001, el navegador consulta Supabase directamente con la sesión del usuario: no hay un servidor propio en medio que filtre los datos. Cualquiera puede abrir las herramientas del navegador y mandar consultas a mano con la llave pública (`sb_publishable_…`), que por diseño viaja en el código.

Por eso los permisos no pueden vivir en la interfaz. Si la pantalla esconde un botón pero la base de datos acepta la operación, la regla no existe.

El requisito original lo pide así: que no cualquiera pueda entrar a un Plan y que un amigo no pueda modificar las cuentas de otro (SPEC §5).

## Decisión

1. **RLS activo en todas las tablas del esquema `public`, sin excepción.** Una tabla sin políticas no deja leer ni escribir nada: se parte de "todo prohibido".
2. **El rol `anon` no recibe permisos sobre tablas.** Solo `authenticated` los recibe, y luego las políticas filtran fila por fila. En la prueba de ADR-0001, una consulta sin sesión recibió `401 permission denied`.
3. **Las políticas siguen las reglas de SPEC §5:**
   - solo los miembros activos de un Plan leen sus datos;
   - solo quien creó un gasto o un admin del Plan lo edita;
   - solo quien recibe un pago lo confirma;
   - el historial (`activity_log`) solo admite inserciones;
   - nadie cambia su propio rol ni se da de alta como autor de la plataforma (`private.platform_admins`, que llegó con `platform-admin`).
4. **Lo que tiene varias reglas o varios pasos es una función de Postgres** que el navegador llama por RPC: crear un gasto con su división, aprobar una solicitud, confirmar un pago. La función revisa quién la llama con `auth.uid()` y hace todo en una sola transacción.
5. **La llave secreta de Supabase solo existe en el Worker**, para el cron y las alertas. Nunca en el navegador ni en el repo.
6. **Cada política tiene su prueba en pgTAP** (`npx supabase test db`), que comprueba tanto lo permitido como lo prohibido.

## Alternativas descartadas

- **Un servidor propio que valide todo antes de llegar a la base de datos.** Es el modelo de servidor que ADR-0001 descartó por los 10 ms de CPU del plan gratis. Además, la base de datos seguiría expuesta si alguien usa la llave pública directamente.
- **Permisos solo en la interfaz.** Descartado: cualquiera puede saltarse la interfaz.

## Consecuencias

- Una tabla nueva no se considera terminada sin RLS, sus políticas y sus pruebas pgTAP (CONSTRAINTS.md).
- Las políticas se escriben pensando en el rendimiento: se indexan las columnas que filtran (`plan_id`, `user_id`) y se usa `(select auth.uid())` para que Postgres lo evalúe una sola vez por consulta, como recomienda la guía de Supabase.
- Las pruebas de RLS son la parte más importante de la seguridad. Un error ahí expone datos de otros usuarios, así que el módulo `launch` incluye una auditoría de seguridad.
- Las sesiones viven en cookies que JavaScript puede leer, como en cualquier app con Supabase en el navegador. Se mitiga con una política CSP estricta contra XSS (SPEC §5 y [ADR-0004](0004-strict-scripts-in-static-pages.md)).

## Fuentes

- Row Level Security en Supabase: https://supabase.com/docs/guides/database/postgres/row-level-security
- Llaves de API de Supabase (pública y secreta): https://supabase.com/docs/guides/api/api-keys
- Pruebas de la base de datos con pgTAP: https://supabase.com/docs/guides/database/testing

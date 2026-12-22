# Plan de implementación: módulo `platform-admin`

> Especificación: [SPEC-platform-admin.md](../../SPEC-platform-admin.md) · Lista de tareas: [todo.md](platform-admin-todo.md) · Módulo anterior: [archive/notifications-plan.md](notifications-plan.md)

## Decisiones de arquitectura

- **El autor es una fila privada.** `private.platform_admins` no se ve desde la API; cada función del panel la revisa. La pantalla solo pregunta `am_i_platform_admin()` para mostrar la fila en Ajustes, y aunque mintiera, la base de datos no le daría nada.
- **Un solo JSON por pantalla.** `platform_overview()` junta todos los números con consultas agregadas sobre tablas pequeñas: una petición, sin nombres ni ids.
- **La gráfica se comparte.** La de columnas de un Plan (`insights`) se separa en una pieza que recibe columnas y formatos; las dos gráficas la usan y las pruebas de `insights` la cuidan.
- **El correo se aparta antes de mandarlo.** `claim_alert_email()` marca las alertas en la misma operación que las lee; si Resend falla, `release_alert_email()` las regresa. Así dos escaneos a la vez no mandan dos correos.
- **El Worker habla con Resend por HTTP**, sin librería, como con Gemini y Supabase: una sola petición.
- **Las pruebas del interruptor corren al final**, en un proyecto de Playwright que depende de los demás, porque apagar la lectura afecta a todas las pruebas que escanean.

## Orden

1. Base de datos, porque el panel, los controles y el correo leen de ahí.
2. El panel en modo lectura, con la fila en Ajustes.
3. Los controles: interruptor, límites, reanudar y cerrar alertas.
4. El correo al autor y el registro de la tarea diaria.
5. Cierre.

## Riesgos

| Riesgo | Qué tanto | Qué hacemos |
|---|---|---|
| Apagar la lectura en una prueba rompe otras que corren al mismo tiempo | Alto | Proyecto de Playwright aparte que corre al final |
| El correo del autor queda en el repo público | Medio | Se lee de la base de datos al mandarlo; el SQL para hacerse autor se corre fuera del repo |
| Resend sin dominio rechaza el correo si la cuenta de Resend es de otro correo | Medio | La guía pide usar el mismo correo; el error queda en los registros y la alerta en el panel |
| Las consultas del panel crecen con los datos | Bajo | Todo filtra por fecha con índices; se mide en `launch` con datos reales |

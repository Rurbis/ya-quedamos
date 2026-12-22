# Plan de implementación: módulo `notifications`

> Especificación: [SPEC-notifications.md](../../SPEC-notifications.md) · Lista de tareas: [notifications-todo.md](notifications-todo.md) · Módulo anterior: [recurring-plan.md](recurring-plan.md)

## Decisiones de arquitectura

- **La base de datos escribe los avisos.** Un trigger sobre `activity_log` (gastos, recurrentes y pagos) y otro sobre `join_requests` los escriben en la misma transacción que la acción. Ninguna pantalla puede olvidar uno, y nadie los escribe a mano.
- **Preferencias al escribir.** Al nacer, cada aviso ya sabe si va a la campanita y si espera push, según lo que eligió quien lo recibe. Lo que nadie quiere no se guarda.
- **Realtime solo para la campanita.** La app escucha los `INSERT` de sus propios avisos (RLS) y refresca la cuenta y la lista con la caché de siempre.
- **Push sin librerías.** RFC 8291 (cifrado) y RFC 8292 (VAPID) con WebCrypto, que el Worker ya trae. Se prueba con los vectores del RFC.
- **El Worker no recibe nada que mandar.** `/api/push` con sesión solo pide a la base de datos los push pendientes (llave secreta), hasta 10 por vuelta; la app vuelve a llamar si quedan. La tarea diaria también los manda.
- **Un service worker mínimo** (`public/sw.js`): mostrar el aviso y abrir la app. El manifest y la instalación llegan con `landing`.

## Orden

1. Base de datos, porque todo lo demás lee de ahí.
2. La campanita y la pantalla Avisos, que ya sirven sin push.
3. Preferencias y recordatorios.
4. El push: primero el cifrado con sus vectores, luego de punta a punta.
5. Cierre.

## Riesgos

| Riesgo | Qué tanto | Qué hacemos |
|---|---|---|
| Cifrar muchos push pasa de los 10 ms de CPU | Medio | Hasta 10 por vuelta; la app pide otra vuelta si quedan |
| Realtime apagado en el CI | Alto | Se enciende en `supabase start` del CI |
| No se puede recibir push real en las pruebas | Alto | Un servicio de push de mentira recibe el mensaje y la prueba lo descifra con las llaves del dispositivo |
| El autor aún no pone las llaves VAPID | Seguro | Sin ellas Ajustes lo dice y todo lo demás funciona; queda en la guía de pruebas |

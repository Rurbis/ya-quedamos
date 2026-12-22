# Plan de implementación: módulo `receipts`

> Especificación: [SPEC-receipts.md](../SPEC-receipts.md) · Lista de tareas: [todo.md](todo.md) · Módulo anterior: [archive/balances-plan.md](archive/balances-plan.md)

## Decisiones de arquitectura

- **Dividir por artículo no depende de la IA.** Los artículos son del gasto. El ticket solo los escribe por ti, así que todo se puede construir y probar antes de tener la llave de Gemini.
- **Una sola regla para propina, impuestos y descuentos:** el total se reparte en proporción a lo que pidió cada quien. El reparto usa el mismo método del residuo mayor, con enteros grandes para no perder centavos.
- **La base de datos decide quién escanea.** La ruta del Worker pasa la sesión de la persona, y la llave secreta solo sirve para anotar el resultado.
- **La ruta usa `fetch` y nada más.** Ni la librería de Google ni la de Supabase: menos código que arrancar dentro de los 10 ms de CPU.
- **La IA entra por una interfaz (`ReceiptParser`).** El adaptador de Gemini es un archivo; cambiar de proveedor es escribir otro.
- **Las pruebas usan un Gemini de mentira por HTTP,** no un atajo dentro de la app: recorren el mismo código que producción.

## Orden

```
1 base de datos ─► 2 reparto y lectura ─► 3 ruta y Gemini ─► 4 dividir por artículo ─► 5 foto ─► 6 escanear ─► 7 cierre
```

## Riesgos

| Riesgo | Qué se hace |
|---|---|
| Todavía no hay llave de Gemini | El adaptador sigue la documentación y se prueba contra el servidor de mentira. Queda anotado que falta probarlo con el real |
| El reparto difiere entre el navegador y la base de datos | Mismos casos en las dos suites y una prueba de punta a punta que los compara |
| La ruta pasa de 10 ms de CPU | Sin librerías y con poco tráfico. Se mide en `launch` (ADR-0001) |
| La cuota se gasta con llamadas a mano | Límites por hora, por mes y por día dentro de la base de datos |
| Muchos artículos en una pantalla chica | Se elige a la persona y se tocan sus artículos; se revisa a 360 px y con letra al 200 % |

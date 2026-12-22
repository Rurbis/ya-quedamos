# Plan de implementación: módulo `insights`

> Especificación: [SPEC-insights.md](../../SPEC-insights.md) · Lista de tareas: [insights-todo.md](insights-todo.md) · Módulo anterior: [receipts-plan.md](receipts-plan.md)

## Decisiones de arquitectura

- **Una sola lectura para todo.** La pantalla trae todos los gastos y pagos del Plan, de mil en mil. Las gráficas y los dos archivos salen de ahí, así que no pueden decir cosas distintas.
- **Las cuentas son funciones puras** en `src/lib/insights` y `src/lib/export`: se prueban sin navegador, con propiedades para el dinero.
- **El archivo se describe una vez.** Un "reporte" neutro (tablas con texto, números y fechas) que luego escriben el Excel y el PDF.
- **El código pesado se carga al tocar.** jsPDF y el escritor de Excel entran con `import()` dentro del botón; la pantalla no los descarga.
- **Sin migraciones.** Nada cambia en la base de datos.

## Orden

```
1 cuentas ─► 2 pantalla de gráficas ─► 3 reporte y Excel ─► 4 PDF ─► 5 descargar ─► 6 cierre
```

## Riesgos

| Riesgo | Qué se hace |
|---|---|
| Un .xlsx hecho a mano que Excel quiera reparar | Pruebas que abren el zip y una revisión en Microsoft Excel real |
| Letras que el PDF no tiene | Se limpian antes de escribir, con prueba; el Excel lleva todo |
| jsPDF hace crecer el Worker | Se mide con `wrangler deploy --dry-run`; si crece, se quitan sus partes opcionales |
| Descargar en iPhone dentro de la app instalada | Botón "Compartir" con la hoja del sistema; queda en la guía de pruebas |
| Plan con miles de gastos | Lectura de mil en mil y cuentas en una pasada |

# Plan: módulo `launch`

> Especificación: [SPEC-launch.md](../SPEC-launch.md) · Tareas: [todo.md](todo.md) · Plan anterior: [archive/landing-plan.md](archive/landing-plan.md)

## Orden

```
1. Auditoría y topes ─► 2. Scripts estrictos ─► 3. Producción ─► 4. Respaldo ─► 5. Medir ─► 6. README y cierre
```

La auditoría va primero porque puede cambiar la base de datos. Los scripts van antes de medir, porque cambian lo que se entrega. El respaldo necesita la base de datos en su forma final.

## Decisiones técnicas

- **Topes en la base de datos.** El de los cambios vive en `private.enter_plan()`, por donde ya pasa todo lo que cambia un Plan. No hay que recordarlo en cada función.
- **Huellas después de construir.** `next build` deja el HTML de cada página; `scripts/strict-scripts.ts` le agrega la lista de sus scripts. OpenNext copia ese HTML, así que vale igual en Cloudflare y en `next start`, donde corren las pruebas.
- **Producción como entorno de GitHub.** Un entorno puede tener sus propios valores, pero si le falta uno GitHub usa el del repositorio, que es el de desarrollo. Por eso el flujo compara las dos bases de datos antes de publicar.
- **El respaldo es una carpeta que se copia.** `ops/backup/` tiene los programas, el flujo y las instrucciones. El flujo y las instrucciones van en un repositorio privado; los programas se leen de este, así mejoran con la app.

## Riesgos

| Riesgo | Qué se hace |
|---|---|
| La lista de scripts bloquea algo que solo pasa en una pantalla | Playwright falla con cualquier bloqueo, en todas las pantallas y navegadores |
| Una versión nueva de Next.js cambia cómo escribe el HTML | El script se detiene si una página no tiene `<head>` o si se queda sin lista |
| Un respaldo que nadie ha recuperado | Se recupera uno de verdad antes de darlo por bueno, y los pasos quedan escritos |

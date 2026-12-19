# Plan de implementación: módulo `ledger`

> Especificación: [SPEC-ledger.md](../../SPEC-ledger.md) · Lista de tareas: [todo.md](ledger-todo.md) · Módulo anterior: [archive/invitations-plan.md](invitations-plan.md)

## Decisiones de arquitectura

- **La base de datos reparte, el navegador dibuja.** Las dos usan el residuo mayor con las personas en orden de llegada, y las pruebas de los dos lados comparten casos. Lo que se manda es lo que la persona escribió (porciones, porcentajes), nunca las partes ya calculadas.
- **El borrador es texto.** El formulario guarda lo que se tecleó, tal cual, y funciones puras lo leen. Así se puede probar todo sin dibujar nada, y cambiar de forma de dividir no borra lo escrito.
- **Las listas salen de las tablas, los cambios de las funciones.** Leer directo, con los permisos por renglón, deja que el navegador pida el gasto con quién pagó y cómo se divide en una sola petición.
- **El identificador del gasto nace en el navegador.** Si se pierde la respuesta y se vuelve a guardar, la base de datos ya lo conoce y no lo repite.

## Orden

```
1 base de datos ─► 2 lógica en el navegador ─► 3 agregar ─► 4 ver, editar y eliminar ─► 5 actividad y papelera ─► 6 cierre
```

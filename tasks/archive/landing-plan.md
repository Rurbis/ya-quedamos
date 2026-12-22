# Plan de implementación: módulo `landing`

> Especificación: [SPEC-landing.md](../../SPEC-landing.md) · Lista de tareas: [todo.md](landing-todo.md) · Módulo anterior: [archive/platform-admin-plan.md](platform-admin-plan.md)

## Decisiones de arquitectura

- **Una página estática con islas pequeñas.** Todo es HTML del servidor; solo tienen JavaScript el ticket que se toca, las pestañas de "Para quién", el botón de instalar y el formulario del final.
- **Las cuentas del ticket las hace `src/lib/money`,** la misma lógica de la app, no números escritos a mano.
- **Las capturas son un comando, no un archivo suelto.** `npm run captures` crea personas y Planes ficticios en el Supabase local, toma las pantallas en los dos temas y las convierte a WebP; el video sale de los cuadros de Chrome con ffmpeg.
- **El tema decide la captura con CSS.** Hay dos `<img>` y se esconde una; con `loading="lazy"` el navegador solo pide la que se ve.
- **El nombre del Plan viaja en `sessionStorage`,** no en la dirección: la dirección no lleva datos de nadie.
- **El contacto y el domicilio son variables al construir,** para que no queden en el repositorio.

## Orden

1. Capturas y video, porque el diseño se hace alrededor de ellos.
2. La página principal.
3. Legales, y dónde se aceptan.
4. Instalar la app, íconos y buscadores.
5. Lighthouse, pruebas y cierre.

## Riesgos

| Riesgo | Qué tanto | Qué hacemos |
|---|---|---|
| Las capturas pesan y bajan el rendimiento | Alto | WebP a la medida, carga diferida fuera de la portada, y Lighthouse en el CI |
| Las capturas quedan viejas | Medio | Un comando las rehace; se anota en `launch` |
| Un aviso de privacidad que promete algo que el código no hace | Alto | Cada frase se revisa contra la base de datos y las rutas; revisión legal antes de abrir |
| Las hojas que se apilan tapan texto con letra grande o pantallas bajas | Medio | Solo se apilan si la pantalla es alta y ancha; en celular van una tras otra |

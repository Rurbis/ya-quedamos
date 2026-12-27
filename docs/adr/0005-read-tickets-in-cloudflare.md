# ADR-0005: Los tickets los lee un modelo en Cloudflare

- **Estado:** Aceptado. Cambia lo que decían SPEC §6 y SPEC-receipts §3, que usaban la API de Gemini.
- **Fecha:** 26 de diciembre de 2026
- **Módulo:** `receipts`
- **Relacionado:** [ADR-0001](0001-hosting-cloudflare-supabase.md) (la app vive en Cloudflare, en el plan gratis)

## Contexto

La app iba a leer los tickets con la API de Gemini, pagada con los créditos mensuales del plan Google AI Pro del autor. Para usarlos, Google pide antes un prepago. El mínimo normal es de 5 USD, pero a esta cuenta le pidió 600 MXN, que no se devuelven y vencen en un año. Google no lo baja.

El nivel gratuito de Gemini no sirve: ahí Google usa las fotos para mejorar sus productos, y el aviso de privacidad promete lo contrario.

Workers AI, de Cloudflare, corre modelos abiertos que leen imágenes:

- El plan gratis da 10,000 neuronas al día, sin tarjeta. Al acabarse responde con un error y vuelve a las 00:00 UTC: no puede cobrar.
- Cloudflare se compromete a no guardar lo que se le manda ni usarlo para entrenar.
- El Worker lo usa con una conexión propia (*binding*): no hay otra llave que cuidar.

Se probaron con 10 tickets inventados (restaurante, súper largo, gasolina, despintado, con letra manuscrita, en dólares, chuecos y con sombra) y una foto que no era un ticket:

| Modelo | Tickets sin ningún error | Neuronas por ticket |
|---|---|---|
| `@cf/google/gemma-4-26b-a4b-it` | 10 de 10 | 10 a 34 |
| `@cf/meta/llama-4-scout-17b-16e-instruct` | 8 de 10 | 58 a 126 |

Los dos reconocieron la foto que no era un ticket.

## Decisión

1. **Lee `@cf/google/gemma-4-26b-a4b-it`, en Workers AI,** sin el razonamiento previo del modelo y con la respuesta en un solo renglón. Eso último baja la espera del ticket más largo de 23 a 15 segundos.
2. **El modelo decide el proveedor.** La variable `RECEIPT_MODEL` acepta otro modelo de Cloudflare (`@cf/…`) o uno de Gemini, que además necesita `GEMINI_API_KEY`. El adaptador de Gemini se queda, con sus pruebas, por si Cloudflare deja de alcanzar. Antes de usarlo hay que cambiar el aviso de privacidad.
3. **La petición no pasa por AI Gateway,** que podría guardar las fotos en sus registros.

## Alternativas descartadas

- **Pagar el prepago de Google.** Cuesta 600 MXN antes de leer el primer ticket.
- **La API de Claude.** Tiene un mínimo de 5 USD y agrega otra empresa al aviso de privacidad. Sigue siendo una opción si hace falta leer mejor.
- **Leer en el teléfono (OCR).** Descarga varios megabytes y no entiende qué es propina, descuento o total.

## Consecuencias

- Leer tickets no cuesta nada. Cada uno usa de 20 a 50 neuronas: las 100 lecturas al día gastan alrededor de la tercera parte del cupo gratis, o la mitad si todas necesitaran una segunda revisión.
- El cupo es de toda la cuenta de Cloudflare: lo comparten desarrollo, producción y `npm run eval:receipts`.
- Lo que mide la precisión son tickets reales (SPEC §20), y falta hacerlo. Los inventados son más fáciles.
- Un modelo de Cloudflare se puede retirar. Si pasa, la lectura se pausa y al autor le llega una alerta.
- La conexión a la IA siempre es la verdadera, también desde la computadora, y pide una sesión de Cloudflare. Por eso las pruebas usan una IA de mentira, `wrangler dev` corre con `--local` y preparar la caché usa `wrangler.cache.jsonc`.

## Lo que enseñó el primer ticket real

El mismo 26 de diciembre, el segundo ticket que se escaneó en el sitio no se leyó: a los 45 segundos la app dijo que la IA estaba ocupada. No lo estaba. El modelo ya había leído el ticket completo y se quedó repitiendo `"shop","shop","shop"…` en `doubtful`, la lista de lo que no se veía bien, porque el esquema no decía cuántas cosas podía llevar.

Se midió con ese ticket y los 10 inventados, también oscuros, chuecos, cortados, tapados y movidos:

| | Sin tope | Con tope |
|---|---|---|
| Lecturas trabadas, con fotos buenas o algo malas | 1 de 22 | 0 de 22 |
| Lecturas trabadas, con fotos muy malas | 10 de 33 | 0 de 33 |

Pasaba sobre todo cuando el modelo tenía una duda, así que con tickets reales habría sido común. Los tickets inventados del primer ensayo eran tan claros que nunca dudó.

Aparte, 3 de unas 200 peticiones tardaron más de 30 segundos sin razón aparente; las mismas fotos, en otro intento, de 2 a 5. De ahí el segundo intento a los 12 segundos (SPEC-receipts §3).

## Por qué la foto va en partes

Ya sin trabarse, el mismo ticket escaneado dos veces dio dos resultados, y los dos mal: en uno, el total era el impuesto. El modelo casi no veía las letras. Encoge cada foto a 280 cuadritos, unos 650 mil puntos, sin importar qué tan grande sea; acepta hasta 1,120, pero Cloudflare ignora ese ajuste (se probaron cuatro formas de pedirlo). Lo que sí acepta es recibir varias fotos.

Se comparó con fotos de ese ticket hechas a partir de una captura, de cerca, de lejos, chuecas, oscuras y borrosas:

| | Foto completa | En partes |
|---|---|---|
| Total correcto | 15 de 19 | 17 de 17 |
| Todos los renglones correctos | 4 de 19 | 14 de 17 |

- Entre más grandes las letras, menos errores: con 4 partes salieron perfectos 12 de 14, y con 3, 7. Mandar además la foto completa no ayudó.
- Cambiar solo las instrucciones (que el impuesto no es el total, que los donativos también son renglones) arregló totales, pero no renglones.
- La segunda revisión, cuando no suma, corrigió 2 de 5 y no empeoró ninguna.
- Con la foto acostada las partes salen peor que la foto completa: 2 totales de 4 contra 4 de 4. Por eso esa no se parte.
- Una parte de la foto muy movida o tapada sigue sin leerse, y ahí queda el aviso.

Cuesta más o menos el doble de neuronas y tarda casi lo mismo. Falta medirlo con fotos reales (SPEC §20).

## Fuentes

Consultadas el 26 de diciembre de 2026.

- Precios y cupo gratis: https://developers.cloudflare.com/workers-ai/platform/pricing/
- Uso de los datos: https://developers.cloudflare.com/workers-ai/platform/data-usage/
- Errores: https://developers.cloudflare.com/workers-ai/platform/errors/
- El modelo: https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/
- Cuadritos por foto de Gemma 4: https://docs.vllm.ai/projects/recipes/en/stable/Google/Gemma4.html
- Prepago de Gemini: https://ai.google.dev/gemini-api/docs/billing

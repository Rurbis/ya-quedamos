# Qué tan bien lee la IA los tickets

Compara lo que lee la IA con lo que dice cada ticket de verdad. La meta es la de SPEC §20: total, tienda y fecha en al menos 90 % de los tickets, y artículos en al menos 80 %.

Se corre a mano porque usa la IA de verdad, que gasta el cupo gratis del día en Cloudflare (de 20 a 50 neuronas por ticket, de 10,000), y porque los tickets reales nunca se suben al repositorio.

1. Crea la carpeta `tickets-reales` **junto** al repositorio, no dentro.
2. Pon las fotos (JPG, PNG o WebP) de 20 a 30 tickets distintos: restaurantes, súper, gasolina, tickets largos, arrugados o escritos a mano.
3. Al lado de cada foto va un archivo con el mismo nombre y lo que dice el ticket. Para `tacos.jpg`, `tacos.json`:

   ```json
   {
     "shop": "Tacos Don Beto",
     "date": "2026-12-18",
     "total": 220,
     "items": [75, 45, 80]
   }
   ```

   `items` es lo que cuesta cada renglón. `date` puede ser `null` si el ticket no la trae. Si no está en pesos, agrega `"currency": "USD"`.

4. Entra a Cloudflare con `npx wrangler login`. Solo hace falta una vez.
5. Corre `npm run eval:receipts`. Dice qué falló en cada ticket y el resumen.

Las fotos salen de tu computadora hacia Cloudflare, que no las guarda. Tapa antes los datos de tarjetas.

Para comparar modelos, pon sus nombres en `RECEIPT_MODELS`, separados por comas. Los de Cloudflare empiezan con `@cf/`. Los de Gemini necesitan `GEMINI_API_KEY` en `.env.local`.

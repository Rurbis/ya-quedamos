# SPEC-receipts: tickets con IA y división por artículo

> **Estado:** escrita el 19 de diciembre de 2026. Las decisiones marcadas con ◆ las tomó Claude y se pueden cambiar · **Plan:** [tasks/plan.md](tasks/plan.md) · **Módulo:** 8 de 14 (`receipts`) · **Depende de:** `ledger`
> Especificación general: [SPEC.md](SPEC.md) §4.4, §5 y §6 · Decisiones que aplica: [ADR-0001](docs/adr/0001-hosting-cloudflare-supabase.md), [ADR-0002](docs/adr/0002-money-in-integer-centavos.md) y [ADR-0003](docs/adr/0003-rls-as-security-boundary.md) · Estilo: [DESIGN.md](DESIGN.md)

## 1. Objetivo

Tomarle foto al ticket y que el gasto se llene solo. Después, que cada quien pague lo que pidió, sin que nadie saque la calculadora. La IA propone; la persona revisa y decide.

## 2. Alcance

**Incluye:**
- Escanear un ticket: foto, lectura con IA, avisos de lo que hay que revisar y el gasto listo para guardar.
- Dividir **por artículo**, venga del ticket o escrito a mano.
- La foto del ticket como comprobante de cualquier gasto, con o sin IA.
- Los límites de uso, el tope diario y el registro de alertas si se acaba el crédito.
- No gastar lecturas de más: un ticket sin guardar queda en borrador, y la app dice si ya está en el Plan.
- La herramienta para medir qué tan bien lee la IA los tickets reales.

**No incluye:**
- El correo al autor cuando se acaba el cupo y el interruptor en `/admin`: `notifications` y `platform-admin`. Aquí quedan guardadas las alertas y la configuración que van a usar.
- Borrar las fotos que se queden sueltas (por ejemplo, las de un Plan eliminado): lo hace la tarea diaria de `recurring`.

## 3. Decisiones del módulo

| Tema | Decisión |
|---|---|
| Dónde se escanea | En una hoja sobre el Plan, no en otra pantalla ◆. Se llega con "Escanear" en el Plan, con el "+" de "Tus Planes" y desde el propio gasto |
| La foto | Se reduce en el teléfono a unos 2.4 millones de puntos y menos de 400 KB ◆. Se limita el total y no el lado mayor, para que un ticket largo y angosto se siga leyendo |
| Cuándo se sube | Al guardar el gasto ◆. Mientras tanto vive en el teléfono, como borrador |
| Borrador | Lo que se escanea y no se guarda queda en el teléfono: la foto, lo que leyó la IA y lo que la persona ya había cambiado. Al tocar "Escanear" otra vez, la hoja ofrece seguir con él o descartarlo, y antes de descartarlo avisa que su lectura ya se usó |
| Cuántos y cuánto dura | Uno por persona y Plan, hasta 30 días ◆. No va a la base de datos: es de quien lo tomó y no ocupa espacio. Se borra al guardar el gasto y al cerrar sesión, y desde otro dispositivo no se ve |
| Cerrar mientras lee | La lectura sigue y su resultado queda en el borrador ◆: ya se está gastando. Solo "Cancelar" la detiene. Si el sistema cierra la app antes de que termine, queda la foto y hay que leerla otra vez |
| La misma foto | Antes de leer se compara con las de los gastos del Plan. Si ya está, se dice cuál es y quién la subió; escanear de todos modos queda a un toque ◆ |
| Cómo se compara | El teléfono saca de cada foto una huella de 256 bits con sus manchas grandes de luz y sombra (el signo de sus 16 × 16 frecuencias más bajas). La misma foto se reconoce aunque llegue reducida por otra app: con 38 fotos de prueba, cada una en 5 tamaños y 2 navegadores, cambian 19 bits como mucho, y entre tickets distintos nunca menos de 69. El límite es 40 ◆ |
| Otra foto del mismo ticket | Su huella no se parece, así que se cubre de dos formas ◆. Antes de leer, la hoja muestra los tickets que alguien subió al Plan en los últimos 2 días. Después de leer, avisa si ya hay un gasto por el mismo monto con a lo más 2 días de diferencia |
| Quién lee | `@cf/google/gemma-4-26b-a4b-it`, un modelo abierto que corre en Cloudflare ([ADR-0005](docs/adr/0005-read-tickets-in-cloudflare.md)). Es gratis dentro del cupo de cada día. El modelo se cambia con una variable |
| Cómo se le pide | Con la conexión propia del Worker (`AI`), sin llave ni librería ◆. Sin razonamiento previo y con la respuesta en un renglón: es lo que más baja la espera. Cloudflare no guarda la foto |
| En partes | El modelo encoge cada foto a unos 650 mil puntos y las letras quedan muy chicas. Por eso el teléfono parte la foto en 2 a 4 franjas de arriba a abajo, que se enciman un poco, y las manda juntas ◆. Se guarda la foto entera. Una foto acostada va completa: partirla cortaría los renglones |
| Si no suma | Cuando lo que leyó no da el total, se le dice por cuánto y vuelve a leer una vez, hasta 15 segundos ◆. Solo se usa la segunda lectura si suma; si no, queda la primera con su aviso |
| Que no se trabe | Cada lista y cada texto de la respuesta tiene un tope ◆. Sin él, cuando el modelo dudaba repetía la misma palabra hasta que se acababa el tiempo |
| Si tarda | A los 12 segundos, o si Cloudflare dice que está lleno, se pide otra vez y gana la primera respuesta ◆. A los 10 segundos la pantalla dice que sigue leyendo. A los 45 se rinde |
| Qué se le manda | Las partes de la foto, la moneda del Plan y la fecha de hoy, para que entienda fechas como 05/12/26. Nunca nombres, correos ni nada más |
| Qué se revisa | Que los artículos, impuestos, propina y descuentos sumen el total (menos de un peso de diferencia no importa), que la fecha sea posible y que la moneda sea la del Plan. Lo que no cuadra se avisa junto al formulario |
| Fecha imposible o ilegible | Se pone la de hoy y se avisa |
| Propina, impuestos y descuentos | Cada uno se escribe, se cambia o se quita, venga del ticket o no: un monto para Descuento, Propina, Impuestos y Otros cargos ◆. Al guardarlos, el total del gasto pasa a ser artículos + cargos − descuento. Se reparten solos, en proporción a lo que pidió cada quien |
| Lo que falta por explicar | Si el total no es esa suma, la diferencia se ve en su propio renglón y se reparte igual ◆. No impide guardar: a mucha gente le basta con anotar los artículos y el total. Al abrir la hoja para escribirlos, esa diferencia ya viene puesta como descuento o como otros cargos |
| Descuento de un solo artículo | Se baja el precio de ese artículo: el descuento de la cuenta es de todos ◆ |
| Descuentos en el ticket | Los renglones de DESCUENTO, AHORRO o PROMOCIÓN restan una sola vez, aunque el ticket los repita al final. Si dice TOTAL más de una vez, vale el último, ya con descuentos: lo que se pagó |
| Cantidad | Va en el nombre: "3 × Cerveza" ◆. "Separar" la convierte en tres artículos, para que cada uno tome los suyos |
| Artículo compartido | En partes iguales entre quienes lo marcaron |
| Marcar | Primero se elige a la persona y luego se tocan sus artículos ◆: son menos toques que abrir artículo por artículo |
| Sin asignar | No se puede guardar. Un botón reparte entre todos lo que falte |
| Artículos por gasto | Hasta 100 ◆ |
| Quién ve la foto | Los miembros del Plan, con una dirección que vence en 10 minutos ◆ |
| Quitar la foto | Quien puede editar el gasto. Se borra de verdad y el historial lo dice |
| Límite por persona | 30 tickets al mes (hora del centro de México) y 15 intentos por hora ◆. Si la IA falla, no cuenta para los 30 |
| Tope de todos | 100 lecturas al día ◆: caben en el cupo gratis aunque todas necesiten la segunda revisión |
| Se acaba el cupo | El escaneo se pausa una hora ◆, queda una alerta y la app invita a anotar a mano. Pasada la hora se vuelve a probar solo |
| Sin la llave secreta de Supabase | Todo funciona menos la lectura: la foto se guarda y el gasto se llena a mano |

## 4. Pantallas

| Dónde | Qué tiene |
|---|---|
| `/planes/<id>` | El acceso "Escanear" junto a Invitar y Actividad |
| `/planes`, botón "+" | "Escanear ticket". Si hay varios Planes abiertos, primero pregunta en cuál |
| Hoja "Escanear ticket" | Tomar foto o elegir una, cuántos tickets quedan este mes, el aviso de la IA y los tickets recientes del Plan. Mientras lee, se ve la foto. Con un borrador, primero pregunta si seguir con él. Si la foto ya está en el Plan, enseña el gasto que la tiene |
| Hoja "Nuevo gasto" | Lo que leyó la IA, con el aviso y lo que conviene revisar, también si ya hay un gasto que se parece. Un renglón para agregar, ver o quitar la foto. Si se cierra sin guardar, un aviso dice dónde quedó el borrador |
| Hoja "¿Cómo se divide?" | La quinta forma: "Artículos". Abajo, la cuenta completa: artículos, descuento, propina, impuestos, otros cargos y total |
| Hoja "Además de los artículos" | Un monto para cada uno y el total que resulta, mientras se escribe |
| Hoja de un gasto | La foto del ticket, los artículos con quién pidió cada uno, y el descuento, la propina y lo demás |

El aviso, siempre visible después de leer: *"Esta información fue leída por inteligencia artificial y puede contener errores, sobre todo en precios y cantidades. Revísala antes de guardar."*

## 5. Datos

| Dónde | Qué guarda |
|---|---|
| `expenses.receipt_path` | La foto del ticket, si tiene. Una foto pertenece a un solo gasto |
| `expenses.split_method` | Acepta también `items` |
| `expense_items` | `plan_id`, `expense_id`, `position`, `kind`, `name`, `amount_minor`. `kind` dice si es un artículo (`item`) o parte de la cuenta: `discount`, `tip`, `tax` u `other`, uno de cada uno como mucho y sin dueño ◆. El monto siempre es positivo: el descuento resta |
| `expense_item_members` | Quién tomó cada artículo |
| `private.receipt_scans` | Cada lectura: quién, cuándo, cómo terminó, modelo y tokens. Sin la foto ni lo que decía ◆ |
| `private.scan_settings` | Si el escaneo está encendido, los dos límites y la pausa |
| `private.platform_alerts` | Lo que el autor tiene que saber |
| Bucket `receipts` | Las fotos, en `<id del Plan>/<id>.jpg`. Cada una lleva su huella en los metadatos del archivo (`mark`) ◆: es un dato de la foto y se va con ella |
| El teléfono (IndexedDB) | Los borradores, uno por membresía |

Cambia el borrador de SPEC §9: los artículos pertenecen al gasto y no al ticket, porque también se escriben a mano y la persona los corrige.

**Permisos:** un miembro activo lee los artículos y las fotos de sus Planes. Sube fotos a sus Planes abiertos (60 al día) y nadie las cambia. Una foto que ya no es de ningún gasto la borra quien la subió o un admin.

| Función | Quién |
|---|---|
| `create_expense`, `update_expense` | Igual que antes, ahora con artículos y foto |
| `my_scans` | Cualquiera con sesión: cuántos le quedan y si se puede escanear |
| `find_same_ticket` | Un miembro del Plan: el gasto cuya foto es la misma, si lo hay. Corre con los permisos de quien pregunta, así que nunca habla de otro Plan |
| `start_receipt_scan` | Un miembro del Plan. Aparta una lectura si hay cupo |
| `finish_receipt_scan` | Solo el servidor, con la llave secreta. Dice cómo terminó |

**Ruta del Worker:** `POST /api/receipts/scan`. Recibe las partes de la foto una tras otra (`sizes` dice cuánto mide cada una) y la sesión, aparta la lectura, pregunta a la IA, anota cómo terminó y responde lo leído. Necesita la conexión `AI` de `wrangler.jsonc` y `SUPABASE_SECRET_KEY`. La atiende el Worker sin despertar a Next.js ([ADR-0001](docs/adr/0001-hosting-cloudflare-supabase.md)); `src/app/api` usa el mismo código con `next start`.

## 6. Seguridad

- La llave secreta de Supabase solo existe en el Worker y se usa para una sola cosa: anotar cómo terminó una lectura. Así nadie puede devolverse lecturas ni apagar el escaneo de los demás.
- La base de datos decide si alguien puede escanear, con la sesión de esa persona. La ruta no confía en nada de lo que mande el navegador.
- El servidor revisa el tipo real de cada parte (que empiece como un JPEG), cuántas son y cuánto pesan juntas.
- Lo que diga el ticket es un dato, nunca una instrucción: la IA no tiene herramientas, su respuesta se valida contra un esquema y en pantalla solo es texto.
- La foto sale del teléfono ya sin metadatos: se vuelve a dibujar.
- Avisar que un ticket ya está es una ayuda, no un candado: quien quiera puede leerlo igual, dentro de su límite. Una huella inventada solo provoca un aviso de más.
- El borrador solo lo abre la misma membresía, y cerrar sesión borra todos los del dispositivo.

## 7. Cómo se prueba

| Qué | Cómo |
|---|---|
| Reparto por artículo, permisos, límites, fotos y la misma foto dos veces | pgTAP, con los mismos casos de reparto que en el navegador |
| Leer la respuesta de la IA, revisarla y repartir | Vitest, con propiedades (fast-check) para el dinero |
| De punta a punta | Playwright, con una IA de mentira que contesta por HTTP: ticket bueno, que no suma, que suma al segundo intento, que no es ticket y sin cupo. También cerrar a la mitad, recargar y seguir; descartar; y subir dos veces la misma foto |
| Accesibilidad | axe en cada hoja, en claro y oscuro |
| Qué tan bien lee | `npm run eval:receipts` con tickets reales ([cómo se usa](evals/receipts/README.md)). A mano, porque usa la IA de verdad y gasta cupo |
| En el celular | [Guía de pruebas](docs/guia-de-pruebas.md), sección 11 |

## 8. Criterios de aceptación

1. De la foto al gasto guardado bastan tres toques si la lectura salió bien.
2. Nada se guarda sin que la persona lo confirme, y el aviso de la IA siempre está a la vista.
3. Lo que no cuadra se dice con palabras y en el lugar donde se corrige.
4. Por artículo, las partes suman el total exacto y son las mismas en la pantalla y en la base de datos, con propina, impuestos o descuentos. Cada uno de esos se puede escribir, cambiar y quitar, y se conserva al editar el gasto.
5. Nadie ve ni borra fotos de un Plan ajeno, y nadie pasa del límite aunque llame a la API a mano.
6. Si la IA no está, está ocupada o no tiene cupo, la persona lo entiende y sigue a mano sin perder la foto.
7. Un ticket leído no se lee dos veces por cerrar la app, y nadie lee sin saberlo una foto que ya está en el Plan.
8. 0 violaciones de axe en claro y oscuro, y todo se usa con una mano.
9. CI en verde.
10. Cuando el autor ponga la llave: con 20 tickets reales, total, tienda y fecha salen bien en al menos 90 %, y los artículos en al menos 80 % (SPEC §20).

## 9. Fuentes

Consultadas el 19 de diciembre de 2026; las de Cloudflare, el 26.

- Workers AI: https://developers.cloudflare.com/workers-ai/configuration/bindings/, https://developers.cloudflare.com/workers-ai/features/json-mode/ y las del [ADR-0005](docs/adr/0005-read-tickets-in-cloudflare.md)
- API Interactions de Gemini, el otro adaptador: https://ai.google.dev/gemini-api/docs/interactions-overview
- Respuestas con esquema: https://ai.google.dev/gemini-api/docs/structured-output
- Imágenes y resolución: https://ai.google.dev/gemini-api/docs/image-understanding y https://ai.google.dev/gemini-api/docs/media-resolution
- Modelos y precios: https://ai.google.dev/gemini-api/docs/pricing
- Errores: https://ai.google.dev/gemini-api/docs/api-errors
- Uso de los datos: https://ai.google.dev/gemini-api/terms
- Permisos de Supabase Storage: https://supabase.com/docs/guides/storage/security/access-control

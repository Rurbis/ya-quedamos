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
- La herramienta para medir qué tan bien lee la IA los tickets reales.

**No incluye:**
- El correo al autor cuando se acaba el crédito y el interruptor en `/admin`: `notifications` y `platform-admin`. Aquí quedan guardadas las alertas y la configuración que van a usar.
- Borrar las fotos que se queden sueltas (por ejemplo, las de un Plan eliminado): lo hace la tarea diaria de `recurring`.

## 3. Decisiones del módulo

| Tema | Decisión |
|---|---|
| Dónde se escanea | En una hoja sobre el Plan, no en otra pantalla ◆. Se llega con "Escanear" en el Plan, con el "+" de "Tus Planes" y desde el propio gasto |
| La foto | Se reduce en el teléfono a unos 2.4 millones de puntos y menos de 400 KB ◆. Se limita el total y no el lado mayor, para que un ticket largo y angosto se siga leyendo |
| Cuándo se sube | Al guardar el gasto ◆. Mientras tanto vive en el teléfono: si la persona se arrepiente, no queda nada guardado |
| Quién lee | `gemini-3.5-flash-lite` ◆, el modelo estable que Google recomienda para leer documentos. Cuesta cerca de 0.0025 USD por ticket. El modelo se cambia con una variable |
| Cómo se le pide | Con la API Interactions por HTTP directo y sin la librería oficial ◆: es una sola petición y así el Worker no crece. Con `store: false`, para que Google no guarde la foto |
| Qué se le manda | La foto, la moneda del Plan y la fecha de hoy, para que entienda fechas como 05/12/26. Nunca nombres, correos ni nada más |
| Qué se revisa | Que los artículos, impuestos, propina y descuentos sumen el total (menos de un peso de diferencia no importa), que la fecha sea posible y que la moneda sea la del Plan. Lo que no cuadra se avisa junto al formulario |
| Fecha imposible o ilegible | Se pone la de hoy y se avisa |
| Propina, impuestos y descuentos | Son la diferencia entre el total y los artículos ◆. Se reparten solos, en proporción a lo que pidió cada quien |
| Cantidad | Va en el nombre: "3 × Cerveza" ◆. "Separar" la convierte en tres artículos, para que cada uno tome los suyos |
| Artículo compartido | En partes iguales entre quienes lo marcaron |
| Marcar | Primero se elige a la persona y luego se tocan sus artículos ◆: son menos toques que abrir artículo por artículo |
| Sin asignar | No se puede guardar. Un botón reparte entre todos lo que falte |
| Artículos por gasto | Hasta 100 ◆ |
| Quién ve la foto | Los miembros del Plan, con una dirección que vence en 10 minutos ◆ |
| Quitar la foto | Quien puede editar el gasto. Se borra de verdad y el historial lo dice |
| Límite por persona | 30 tickets al mes (hora del centro de México) y 15 intentos por hora ◆. Si la IA falla, no cuenta para los 30 |
| Tope de todos | 100 lecturas al día ◆: en el peor caso, unos 7.50 USD al mes |
| Se acaba el crédito | El escaneo se pausa una hora ◆, queda una alerta y la app invita a anotar a mano. Pasada la hora se vuelve a probar solo |
| Sin llave de Gemini | Todo funciona menos la lectura: la foto se guarda y el gasto se llena a mano |

## 4. Pantallas

| Dónde | Qué tiene |
|---|---|
| `/planes/<id>` | El acceso "Escanear" junto a Invitar y Actividad |
| `/planes`, botón "+" | "Escanear ticket". Si hay varios Planes abiertos, primero pregunta en cuál |
| Hoja "Escanear ticket" | Tomar foto o elegir una, cuántos tickets quedan este mes y el aviso de la IA. Mientras lee, se ve la foto |
| Hoja "Nuevo gasto" | Lo que leyó la IA, con el aviso y lo que conviene revisar. También un renglón para agregar, ver o quitar la foto |
| Hoja "¿Cómo se divide?" | La quinta forma: "Artículos" |
| Hoja de un gasto | La foto del ticket y los artículos con quién pidió cada uno |

El aviso, siempre visible después de leer: *"Esta información fue leída por inteligencia artificial y puede contener errores, sobre todo en precios y cantidades. Revísala antes de guardar."*

## 5. Datos

| Dónde | Qué guarda |
|---|---|
| `expenses.receipt_path` | La foto del ticket, si tiene. Una foto pertenece a un solo gasto |
| `expenses.split_method` | Acepta también `items` |
| `expense_items` | `plan_id`, `expense_id`, `position`, `name`, `amount_minor` |
| `expense_item_members` | Quién tomó cada artículo |
| `private.receipt_scans` | Cada lectura: quién, cuándo, cómo terminó, modelo y tokens. Sin la foto ni lo que decía ◆ |
| `private.scan_settings` | Si el escaneo está encendido, los dos límites y la pausa |
| `private.platform_alerts` | Lo que el autor tiene que saber |
| Bucket `receipts` | Las fotos, en `<id del Plan>/<id>.jpg` |

Cambia el borrador de SPEC §9: los artículos pertenecen al gasto y no al ticket, porque también se escriben a mano y la persona los corrige.

**Permisos:** un miembro activo lee los artículos y las fotos de sus Planes. Sube fotos a sus Planes abiertos (60 al día) y nadie las cambia. Una foto que ya no es de ningún gasto la borra quien la subió o un admin.

| Función | Quién |
|---|---|
| `create_expense`, `update_expense` | Igual que antes, ahora con artículos y foto |
| `my_scans` | Cualquiera con sesión: cuántos le quedan y si se puede escanear |
| `start_receipt_scan` | Un miembro del Plan. Aparta una lectura si hay cupo |
| `finish_receipt_scan` | Solo el servidor, con la llave secreta. Dice cómo terminó |

**Ruta del Worker:** `POST /api/receipts/scan`. Recibe la foto y la sesión, aparta la lectura, pregunta a la IA, anota cómo terminó y responde lo leído. Necesita `GEMINI_API_KEY` y `SUPABASE_SECRET_KEY`. La atiende el Worker sin despertar a Next.js ([ADR-0001](docs/adr/0001-hosting-cloudflare-supabase.md)); `src/app/api` usa el mismo código con `next start`.

## 6. Seguridad

- Las dos llaves solo existen en el Worker. La secreta de Supabase se usa para una sola cosa: anotar cómo terminó una lectura. Así nadie puede devolverse lecturas ni apagar el escaneo de los demás.
- La base de datos decide si alguien puede escanear, con la sesión de esa persona. La ruta no confía en nada de lo que mande el navegador.
- El servidor revisa el tipo real del archivo (que empiece como un JPEG) y su tamaño.
- Lo que diga el ticket es un dato, nunca una instrucción: la IA no tiene herramientas, su respuesta se valida contra un esquema y en pantalla solo es texto.
- La foto sale del teléfono ya sin metadatos: se vuelve a dibujar.

## 7. Cómo se prueba

| Qué | Cómo |
|---|---|
| Reparto por artículo, permisos, límites y fotos | pgTAP, con los mismos casos de reparto que en el navegador |
| Leer la respuesta de la IA, revisarla y repartir | Vitest, con propiedades (fast-check) para el dinero |
| De punta a punta | Playwright, con un Gemini de mentira que contesta por HTTP: ticket bueno, que no suma, que no es ticket y sin crédito |
| Accesibilidad | axe en cada hoja, en claro y oscuro |
| Qué tan bien lee | `npm run eval:receipts` con tickets reales ([cómo se usa](evals/receipts/README.md)). A mano, porque gasta crédito |
| En el celular | [Guía de pruebas](docs/guia-de-pruebas.md), sección 11 |

## 8. Criterios de aceptación

1. De la foto al gasto guardado bastan tres toques si la lectura salió bien.
2. Nada se guarda sin que la persona lo confirme, y el aviso de la IA siempre está a la vista.
3. Lo que no cuadra se dice con palabras y en el lugar donde se corrige.
4. Por artículo, las partes suman el total exacto y son las mismas en la pantalla y en la base de datos, con propina, impuestos o descuentos.
5. Nadie ve ni borra fotos de un Plan ajeno, y nadie pasa del límite aunque llame a la API a mano.
6. Si la IA no está, está ocupada o no tiene crédito, la persona lo entiende y sigue a mano sin perder la foto.
7. 0 violaciones de axe en claro y oscuro, y todo se usa con una mano.
8. CI en verde.
9. Cuando el autor ponga las llaves: con 20 tickets reales, total, tienda y fecha salen bien en al menos 90 %, y los artículos en al menos 80 % (SPEC §20).

## 9. Fuentes

Consultadas el 19 de diciembre de 2026.

- API Interactions de Gemini: https://ai.google.dev/gemini-api/docs/interactions-overview
- Respuestas con esquema: https://ai.google.dev/gemini-api/docs/structured-output
- Imágenes y resolución: https://ai.google.dev/gemini-api/docs/image-understanding y https://ai.google.dev/gemini-api/docs/media-resolution
- Modelos y precios: https://ai.google.dev/gemini-api/docs/pricing
- Errores: https://ai.google.dev/gemini-api/docs/api-errors
- Uso de los datos: https://ai.google.dev/gemini-api/terms. También piden que las apps que usan la API no se dirijan a menores de 18 años: lo recogen los términos de `landing`.
- Permisos de Supabase Storage: https://supabase.com/docs/guides/storage/security/access-control

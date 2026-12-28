# Producto

<!-- impeccable:product-schema 1 -->

> Resumen de la verdad del producto para el trabajo de diseño. Todo sale de [SPEC.md](SPEC.md), que el autor aprobó el 17 de diciembre de 2026. Si algo cambia, se cambia primero en SPEC.md.

## Platform

web

## Users

- Grupos de amigos que dividen un viaje o una salida, roomies con gastos fijos de la casa, parejas y cualquier grupo en México y Latinoamérica.
- Casi siempre usan la app desde el celular, en el momento: en la mesa del restaurante, en la fila del súper, en el coche de regreso del viaje. Una mano ocupada, prisa y a veces poca luz o mucha luz.
- Su trabajo: anotar quién pagó qué sin pelear, saber cuánto debe cada quien y dejar constancia de que ya se pagó.

## Product Purpose

- Dividir gastos en grupo genera cuentas confusas, olvidos y desconfianza ("¿ya te pagué?"). Ya Quedamos lleva la cuenta clara y compartida.
- Un usuario crea un **Plan**, invita con un link que el admin aprueba, registra gastos a mano o escaneando el ticket con IA, y la app calcula quién le debe a quién con el menor número de transferencias.
- Éxito: registrar un gasto a mano en menos de 30 segundos en el celular, y que el grupo termine con todos los saldos en $0 ("¡Ya quedaron!").

## Positioning

- Gratis y en español neutro latinoamericano.
- Escanea el ticket con IA y permite dividir por artículo, con un aviso de que la IA puede equivocarse y la persona siempre confirma.
- Las invitaciones son seguras y cada pago lo confirma quien lo recibe. La app nunca mueve dinero: solo registra.

## Operating Context

- PWA instalable, pensada primero para celular; también se usa en escritorio.
- Navegación en la parte de abajo, un botón "+" con dos acciones (gasto manual o escanear ticket) y formularios en hojas que suben desde abajo.
- Pantallas: Mis Planes, el Plan con pestañas (Gastos · Saldos) y accesos (Escanear · Invitar · Gráficas · Actividad), agregar gasto, escanear ticket, ajustes del Plan, unirse por invitación, amigos, notificaciones, ajustes y el panel del autor. Las rutas están en SPEC.md §4.12.
- Las invitaciones se comparten por WhatsApp. A los amigos se les invita desde la app, sin link.

## Capabilities and Constraints

- Cada Plan tiene nombre, emoji, una moneda (MXN por defecto) y hasta 50 miembros. Hay miembros "pendientes" que solo son un nombre.
- Cinco formas de dividir: iguales, montos exactos, porcentajes, porciones y por artículo del ticket. Un gasto puede tener varios pagadores.
- Once categorías fijas: Comida y restaurantes, Súper, Transporte, Gasolina, Hospedaje, Entretenimiento, Servicios, Renta, Compras, Salud y Otros.
- Los montos son enteros en centavos y se muestran con `Intl.NumberFormat("es-MX")`. Las cifras pueden ser largas (por ejemplo $1,234,567.89) y deben alinearse.
- Hosting gratuito: Cloudflare Workers Free (10 ms de CPU por petición). Las pantallas se arman en el navegador (ADR-0001), así que el sistema de diseño debe ser ligero.
- Stack: Next.js 16, React 19, TypeScript y Tailwind CSS 4.

## Brand Commitments

El autor aprobó esta dirección en SPEC.md §10 y la cambió el 18 de diciembre de 2026. Es obligatoria:

- **"Premium accesible":** se siente elegante y confiable como una app de finanzas, y cálida y con color como una app social. Ni muy tech, ni muy corporativa, ni infantil.
- **Claro y oscuro con el mismo cuidado**, automático según el celular y con selector manual. Claro: fondo lila, tarjetas crema y texto color tinta. Oscuro: violeta muy profundo (no negro puro) con superficies suaves.
- **Color con orden:** el violeta como color de marca protagonista y una paleta secundaria viva de 5 o 6 colores para avatares de miembros, categorías y gráficas.
- **Tipografía:** títulos con personalidad en la landing, texto muy fácil de leer en la app y números tabulares en los montos.
- **Formas:** esquinas muy redondas (18 a 32 px) y pastillas. Solo lo que flota lleva sombra, y solo en claro. Nada de vidrio esmerilado. El degradado violeta a magenta vive en tres lugares: la tarjeta principal, la entrada y la celebración.
- **Movimiento con propósito:** rebotes cortos, cifras que ruedan cuando cambia un saldo, una entrada breve al abrir la app y una celebración a pantalla completa cuando se salda un Plan ("¡Ya quedaron!").
- **Tono:** español neutro latinoamericano, cercano y claro.
- **Una sola ilustración:** el ticket con cara, que cambia de ánimo según lo que falta por pagar. La landing usa capturas y videos reales de la app.
- **El nombre** se escribe siempre "Ya Quedamos", con mayúsculas, también en el logo.
- **Estilo elegido (18 de diciembre de 2026): violeta y crema.** Se inspira en la app ficticia Buckme, de Grand Theft Auto VI, y en Nu. Nunca usa sus logos, personajes ni letras. La estructura sigue siendo la conocida de la categoría, como Splitwise o Tricount.

## Evidence on Hand

- Todavía no hay usuarios, testimonios, cifras de uso ni capturas. No se deben inventar.
- Las capturas y videos de la landing se graban al final, con Planes de prueba y datos ficticios marcados como tales.
- El logo es un ticket con una palomita recortada, junto al nombre en Quicksand. Los dos viven en `src/components/brand/`.

## Product Principles

1. **Claridad del dinero primero.** Quién debe, cuánto y a quién se entiende de un vistazo, sin cuentas mentales.
2. **Confianza sin fricción.** Cada cambio queda en el historial y cada pago lo confirma quien lo recibe; la interfaz lo muestra sin hacer sentir vigilado a nadie.
3. **Rápido con una mano.** Las acciones frecuentes (agregar un gasto, ver saldos, confirmar un pago) se alcanzan con el pulgar y se terminan en segundos.
4. **Cálido, no infantil.** El color y la celebración hacen sentir que es una app entre amigos, sin perder seriedad con el dinero.

## Accessibility & Inclusion

- WCAG 2.2 AA en los dos temas: contraste, foco visible, lectores de pantalla y áreas táctiles de al menos 44 px.
- Respetar `prefers-reduced-motion` y `prefers-color-scheme`.
- Nombres de miembros largos, montos grandes y hasta 50 miembros no deben romper la interfaz.

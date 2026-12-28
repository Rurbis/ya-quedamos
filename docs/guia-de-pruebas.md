# Guía de pruebas

Todo lo que hay que probar a mano en Ya Quedamos, paso a paso. No hace falta saber programar: sigue cada paso, compara con **Debe pasar** y marca la casilla.

- **Dónde:** https://ya-quedamos-dev.rurbis.workers.dev, en tu celular. Al final hay una parte para la computadora.
- **Cuánto toma:** alrededor de cinco horas. Puedes hacerla por partes; cada sección se prueba sola.
- **Última actualización:** 27 de diciembre de 2026: quedaron aprobadas la barra con Amigos, la campanita, las sugerencias y las notificaciones. La lista completa de sugerencias se desliza por dentro (18.27) y en iPhone la app explica mejor cómo activar los avisos (14.31).

**Si algo no sale como dice aquí**, anota el número del punto (por ejemplo, "3.4"), qué viste y en qué celular, y toma una captura. Con eso basta.

## Lo que falta por probar

Al 27 de diciembre de 2026. Ya están aprobadas las secciones 1 a 10, la lectura de tickets, los borradores, los tickets repetidos y los descuentos (11.25 a 11.40), las notificaciones (14.16 a 14.27) y las sugerencias (18.25 a 18.28).

| Orden | Qué | Puntos |
|---|---|---|
| 1 | Links de invitación con nombre y máximo de personas | 8.20 a 8.23 |
| 2 | Amigos e invitar sin mandar link | 18.1 a 18.24 |
| 3 | Tickets: dividir por artículo, anotar a mano y las fotos | 11.9 a 11.24 |
| 4 | Todo lo demás, en orden. De la 14 faltan 14.1 a 14.15 y 14.28 a 14.30 | Secciones 12 a 17, A, B, C, D y, al final, Z |
| Cuando se pueda | En iPhone: entrar desde el ícono y activar ahí los avisos. La pantalla en blanco (8.18) ya no volvió a salir | 8.19 y 14.31 |

## Antes de empezar

- A la versión de desarrollo entra **cualquiera que tenga la dirección** y una cuenta de Google. Compártela solo con quien te ayude a probar.
- Ten a la mano una foto cualquiera en el celular.
- Para la sección 5 necesitas dos dispositivos, por ejemplo tu celular y tu computadora.
- Para la sección 8, y partes de la 9, la 10, la 11, la 12, la 13, la 14, la 15, la 16, la 17 y la 18, necesitas otra persona, o una segunda cuenta tuya de Google abierta en la computadora.
- Las secciones con número siguen el orden de la app. Las que tienen letra son repasos generales.
- La sección Z borra tu cuenta. Déjala para el final: después puedes volver a crearla.

## Por dónde empezar

**Primero entra a la app una vez** con tu cuenta de Google: son las secciones 1, 2 y 3, unos cinco minutos.

**Luego, lo que solo tú puedes poner** (una sola vez, alrededor de una hora). La app funciona sin esto, pero sin leer tickets, sin notificaciones en el celular y sin respaldos. Son llaves: guárdalas en tu bloc de notas y nunca las pegues en el chat.

| Orden | Qué enciende | Pasos |
|---|---|---|
| 1 | Tu panel de autor | 15.1 |
| 2 | Leer tickets con IA | 11.1 a 11.3 |
| 3 | Notificaciones en el celular | 14.17 |
| 4 | Correos cuando algo falla | 15.18 y 15.19 |
| 5 | Respaldo semanal | 17.1 a 17.4 |

Cuando estén puestas, avísame (sin pegar ninguna): falta medir cuánto gastan leer un ticket y mandar una notificación en el servidor gratis, y eso solo se puede con las llaves funcionando.

**Después, las pruebas**, en el orden de las secciones: de la 4 a la 17, y luego A, B, C, D y Z. Si vas a encender las notificaciones de una vez, haz antes 14.16, que revisa cómo se ve sin ellas.

**Al final, cuando tengas dominio:** 17.9 a 17.25, para abrir la app a todos.

## 1. Página principal

- [ ] **1.1** Abre la dirección. **Debe pasar:** fondo violeta, el título "Cuentas claras, amistades largas", el botón **Crear mi primer Plan**, arriba **Entrar** y **Crear cuenta**, y un ticket con cara que sostiene un celular con la app. La página completa se prueba en la sección 16.

## 2. Entrar y crear tu cuenta

- [ ] **2.1** Escribe la dirección y agrega `/ajustes` al final. **Debe pasar:** como no has entrado, te manda a "Entra a tu cuenta".
- [ ] **2.2** Toca **Continuar con Google** y, cuando Google pregunte qué cuenta usar, cancela o regresa. **Debe pasar:** vuelves a la app y puedes intentarlo otra vez. Si Google te regresa con un aviso, dice "No pudiste entrar con Google" y el botón **Volver a intentar** te lleva a la pantalla de entrar.
- [ ] **2.3** Toca **Continuar con Google** y elige tu cuenta. **Debe pasar:** ves "Entrando…" un momento y luego "¿Cómo te dicen tus amigos?", con tu nombre de Google ya escrito. (Google menciona "supabase.co" en su pantalla: es normal hasta tener dominio.)
- [ ] **2.4** Cierra sesión y abre la página principal. Toca **Crear cuenta**, arriba a la derecha. **Debe pasar:** se abre "Crea tu cuenta", con esa opción marcada en violeta, junto a **Entrar**.
- [ ] **2.5** Escribe un correo cualquiera, sin mandarlo, y toca **Entrar** y otra vez **Crear cuenta**. **Debe pasar:** el fondo violeta se desliza, cambian los textos y el correo sigue escrito.
- [ ] **2.6** En **Crear cuenta** toca **Créala aquí** (la contraseña) y luego **Regresar**. **Debe pasar:** vuelves a **Crear cuenta**.
- [ ] **2.7** En **Crear cuenta** toca **Continuar con Google** y elige una cuenta con la que nunca hayas entrado, si tienes otra. **Debe pasar:** se crea y te da la bienvenida. Con una que ya existía, entras a esa misma: nadie se queda fuera por elegir la opción equivocada.
- [ ] **2.8** Cierra sesión. **Debe pasar:** en **Entrar**, el botón con el que entraste la última vez dice "Último usado". Sale desde la segunda vez que entras en ese dispositivo.

## 3. Bienvenida

Solo sale la primera vez. Si ya habías puesto tu nombre en una prueba anterior, al entrar llegas directo a Ajustes: sigue con la sección 4 y prueba esta al final, cuando Z.4 te deje como persona nueva.

- [ ] **3.1** Borra el nombre y toca **Listo**. **Debe pasar:** te pide "Escribe tu nombre o tu apodo" y no avanza.
- [ ] **3.2** Escribe tu apodo. **Debe pasar:** el círculo cambia a tus iniciales mientras escribes.
- [ ] **3.3** Toca **Agregar foto** y elige una. **Debe pasar:** se ve en el círculo, centrada y sin deformarse. El botón ahora dice **Cambiar foto** y aparece **Quitar foto**.
- [ ] **3.4** Toca **Quitar foto**. **Debe pasar:** regresan tus iniciales. Vuelve a agregarla si la quieres.
- [ ] **3.5** Lee la línea de abajo: dice que al tocar "Listo" confirmas que tienes 18 años o más, aceptas los Términos y das tu consentimiento como dice el Aviso de privacidad. Toca **Listo**. **Debe pasar:** llegas a Ajustes, que es la pantalla que pediste en 2.1, con tu nombre y tu foto.

## 4. Ajustes

- [ ] **4.1** Mira la tarjeta de arriba. **Debe pasar:** tu foto o iniciales, tu nombre y tu correo.
- [ ] **4.2** Toca el **lápiz**. **Debe pasar:** sube una hoja con tu nombre y tu foto.
- [ ] **4.3** Cambia el nombre y cierra la hoja **sin** guardar: con la **X**, tocando fuera o arrastrándola hacia abajo. **Debe pasar:** tu nombre no cambió.
- [ ] **4.4** Abre el lápiz otra vez, cambia el nombre y la foto y toca **Guardar**. **Debe pasar:** la hoja se cierra, sale "Perfil guardado" y la tarjeta muestra lo nuevo.
- [ ] **4.5** En Tema, toca **Oscuro**, **Claro** y **Automático**. **Debe pasar:** toda la app cambia al instante y se lee bien en los tres. Automático usa el tema de tu celular.
- [ ] **4.6** Elige el que más te guste, cierra la página y vuelve a abrirla. **Debe pasar:** abre con ese tema, sin un destello del otro.
- [ ] **4.7** Pon un nombre muy largo, de unas 40 letras (es lo más que cabe), y guarda. Mira la tarjeta de arriba y luego, en **Planes**, el menú de tu foto. **Debe pasar:** el nombre se queda en un renglón y su final se difumina; con tu correo pasa lo mismo si no cabe. Vuelve a poner tu nombre.

## 5. Contraseña, código y cerrar sesión

> Mientras no haya dominio propio, los códigos solo llegan al correo con el que se abrió la cuenta de Resend. El correo viene de `onboarding@resend.dev`: si no lo ves en un minuto, busca en **Spam**. Las demás personas invitadas entran con Google.

- [ ] **5.1** En Ajustes toca **Contraseña**. **Debe pasar:** tu correo ya está escrito.
- [ ] **5.2** Toca **Mandarme un código**. **Debe pasar:** te llega un correo en español con el asunto "Tu código de Ya Quedamos" y seis números. La pantalla cuenta hacia atrás cuánto falta para poder pedir otro.
- [ ] **5.3** Escribe seis números inventados. **Debe pasar:** "Ese código no es correcto o ya venció".
- [ ] **5.4** Escribe el código bueno. **Debe pasar:** avanza solo, sin tocar **Continuar**, y te pide la contraseña nueva.
- [ ] **5.5** Prueba con `hola` y luego con `contraseña123`. **Debe pasar:** rechaza las dos y dice por qué. El **ojo** muestra y esconde lo que escribes.
- [ ] **5.6** Escribe una frase tuya de al menos 10 caracteres y toca **Guardar contraseña**. **Debe pasar:** sale "Contraseña guardada" y regresas a Ajustes.
- [ ] **5.7** Toca **Cerrar sesión** y luego **En este dispositivo**. **Debe pasar:** vuelves a la pantalla de entrar, y si abres `/planes` te pide entrar.
- [ ] **5.8** Entra en tu celular y en tu computadora con la misma cuenta. En uno de los dos toca **Cerrar sesión** y **En todos mis dispositivos**. **Debe pasar:** en el otro también se cierra; puede tardar hasta una hora en notarlo si lo dejas abierto.
- [ ] **5.9** En la pantalla de entrar toca **Usar contraseña**, escribe tu correo y una contraseña equivocada. **Debe pasar:** "El correo o la contraseña no coinciden".
- [ ] **5.10** Ahora con la contraseña buena. **Debe pasar:** entras.
- [ ] **5.11** Cierra sesión y entra con **Mandarme un código** usando el mismo correo de Google. **Debe pasar:** es la misma cuenta, con tu nombre y tu foto.
- [ ] **5.12** Cierra sesión otra vez. **Debe pasar:** "Último usado" ahora está en **Mandarme un código**.

## 6. Navegación

- [ ] **6.1** Toca **Planes**, **Amigos** y **Ajustes** en la barra de abajo. **Debe pasar:** la burbuja se desliza a la sección que tocas y cada una abre su pantalla.
- [ ] **6.2** Pon el celular en modo avión y toca **Cerrar sesión** y **En todos mis dispositivos**. **Debe pasar:** dice que no hay conexión y no te saca. Quita el modo avión.
- [ ] **6.3** En **Planes** toca tu foto, arriba a la derecha. **Debe pasar:** se abre un menú con tu nombre, tu correo, **Ajustes** y **Cerrar sesión**. Se cierra tocando fuera.
- [ ] **6.4** En ese menú toca **Ajustes**; luego regresa, ábrelo otra vez y toca **Cerrar sesión**. **Debe pasar:** el primero abre Ajustes y el segundo pregunta si en este dispositivo o en todos.
- [ ] **6.5** Mira arriba a la derecha en **Planes**, **Amigos** y **Ajustes**, y baja la pantalla en cada una. **Debe pasar:** la campanita está junto a tu foto y las dos se quedan arriba. Dentro de un Plan también está, junto al botón de sus ajustes.
- [ ] **6.6** Abre un Plan, toca **Saldos** y luego la campanita. Regresa con la flecha. **Debe pasar:** se abre **Avisos** y la flecha te regresa al mismo Plan, en **Saldos**.
- [ ] **6.7** En **Planes** desliza el dedo hacia la izquierda en medio de la pantalla, tres veces, y luego hacia la derecha. **Debe pasar:** el contenido sigue a tu dedo y pasas a **Ya quedaron**, **Archivados** y **Papelera**, y de regreso. Funciona también en una sección vacía. Tocar los nombres de arriba sigue igual.
- [ ] **6.8** Dentro de un Plan, desliza hacia la izquierda sobre los gastos. **Debe pasar:** pasas a **Saldos**, y hacia la derecha regresas a **Gastos**. En **Actividad** pasa lo mismo entre **Todo** y **Papelera**.
- [ ] **6.9** Sube y baja rápido por tus Planes, y luego desliza poquito de lado y suelta. **Debe pasar:** subir y bajar nunca cambia de sección, y con el movimiento chico todo regresa a su lugar.

## 7. Planes

- [ ] **7.1** Toca **Planes** en la barra de abajo. **Debe pasar:** como no tienes ninguno, el ticket te invita a "Crea tu primer Plan".
- [ ] **7.2** Toca **Nuevo Plan** y luego **Crear Plan** sin escribir nada. **Debe pasar:** te pide "Ponle un nombre al Plan".
- [ ] **7.3** Escribe un nombre, elige un emoji y deja la moneda en peso mexicano. Toca **Crear Plan**. **Debe pasar:** llegas a la pantalla de tu Plan, con saldo de $0.00, "Sin gastos todavía" y las pestañas **Gastos** y **Saldos**.
- [ ] **7.4** Regresa con la flecha. **Debe pasar:** tu Plan está en la lista. Su tarjeta se parece a la violeta de arriba, pero es más baja y azul noche, porque están a mano, con el emoji y el nombre a la izquierda. La violeta dice "Estás a mano".
- [ ] **7.5** Toca la tarjeta. **Debe pasar:** la tarjeta de color se convierte en el ticket del Plan. Arriba **no** debe decir que el Plan está en la papelera.
- [ ] **7.6** Toca **Invitar** y luego **Agregar a alguien sin cuenta**. Escribe "Tío Juan" y toca **Agregar al Plan**. Ahora toca el botón de arriba a la derecha (Ajustes del Plan). **Debe pasar:** en "Miembros" estás tú ("Tú · Creó el Plan") y él, con un círculo punteado y "Sin cuenta". Regresa y toca **Agregar gasto**: ya dice "Pagaste tú, entre 2". Ciérralo sin guardar.
- [ ] **7.7** Toca a Tío Juan y **Cambiar nombre**. Guarda otro nombre. **Debe pasar:** cambia en la lista.
- [ ] **7.8** Tócalo otra vez, **Sacar del Plan** y primero **Mejor no**. Repite y confirma. **Debe pasar:** la primera vez no pasa nada; la segunda desaparece de la lista.
- [ ] **7.9** En esos mismos ajustes toca el **lápiz**. Cambia el nombre, el emoji y la moneda. **Debe pasar:** se guardan los tres.
- [ ] **7.10** Toca **Archivar Plan** y confirma. **Debe pasar:** un aviso dice que está archivado y desaparecen el lápiz y **Invitar**. En **Planes**, arriba, toca **Archivados**: ahí está.
- [ ] **7.11** Ábrelo y toca **Reabrir**. **Debe pasar:** todo vuelve a poderse cambiar.
- [ ] **7.12** Crea otro Plan, entra a sus ajustes, toca **Eliminar Plan** y confirma. **Debe pasar:** regresas a la lista, ya no está y sale "El Plan está en la papelera".
- [ ] **7.13** Cambia tu nombre en Ajustes y abre los ajustes del Plan. **Debe pasar:** tu nombre nuevo también sale ahí.
- [ ] **7.14** Con un Plan abierto, pon el celular en modo avión, toca **Invitar**, luego **Agregar a alguien sin cuenta**, escribe un nombre y guarda. **Debe pasar:** dice que no hay conexión y lo que escribiste sigue ahí. Quita el modo avión y guarda: ahora sí se agrega.
- [ ] **7.15** Escribe una dirección inventada, por ejemplo `/hola`. **Debe pasar:** "Esta página no existe", con un botón a tus Planes.

### Papelera, tarjetas y orden

- [ ] **7.16** En **Planes** toca **Papelera**, arriba. **Debe pasar:** ahí está el Plan de 7.12, con "Se borra en 30 días".
- [ ] **7.17** Toca **Recuperar**. **Debe pasar:** sale "El Plan está de vuelta en Tus Planes" y ahí está otra vez.
- [ ] **7.18** Elimínalo de nuevo. En la papelera toca **Borrar para siempre** y primero **Cancelar**. Repite y confirma. **Debe pasar:** la primera vez no pasa nada; la segunda desaparece y la papelera queda vacía.
- [ ] **7.19** Crea ocho Planes o más, uno con un nombre muy largo. **Debe pasar:** todas las tarjetas miden lo mismo, también la más reciente. El nombre largo se difumina en vez de bajar de renglón.
- [ ] **7.20** Desliza despacio hacia abajo sin soltar, pasando varios Planes, y luego suelta. Hazlo también con un deslizamiento rápido. **Debe pasar:** mientras deslizas nada se detiene en cada Plan. Al soltar, la tarjeta más cercana se acomoda completa en medio de la pantalla. Hasta arriba, la primera queda debajo de "Tus Planes"; hasta abajo, las dos últimas se ven completas.
- [ ] **7.21** Toca una tarjeta lejana, de las que solo enseñan la orilla. **Debe pasar:** se viene al centro. Tócala otra vez: ahora sí se abre. Regresa: sigues en el mismo lugar de la lista.
- [ ] **7.22** Debajo de "Tus Planes" toca **Último actualizado** y elige **Nombre, de la A a la Z**. Prueba también los otros. **Debe pasar:** los Planes cambian de orden. Cierra la app y ábrela: recuerda el que elegiste.
- [ ] **7.23** Agrega un gasto a un Plan y entra a sus ajustes. **Debe pasar:** ya no se puede eliminar, solo archivar: así nadie pierde sus cuentas.
- [ ] **7.24** En un Plan con alguien más, agrega un gasto que pagaste tú y regresa a **Planes**. Luego agrega uno más grande que pagó la otra persona y regresa otra vez. **Debe pasar:** la tarjeta se pone verde y dice "Te deben"; después, naranja y dice "Debes". Las demás, sin cuentas, siguen en azul noche.
- [ ] **7.25** En un Plan con alguien más donde ya no se deba nada (registra el pago que falte), toca la flecha de regreso. **Debe pasar:** llegas a la sección **Ya quedaron**, y ahí está el Plan. En **Tus Planes** ya no sale.
- [ ] **7.26** Desde **Ya quedaron** abre el Plan, agrega un gasto y regresa. **Debe pasar:** el Plan está otra vez en **Tus Planes**. Uno recién creado, sin gastos, nunca pasa a **Ya quedaron**.
- [ ] **7.27** Desliza de lado la barra de secciones. **Debe pasar:** la orilla se difumina mientras hay más secciones de ese lado, y la que tocas queda a la vista.
- [ ] **7.28** Mira las tarjetas de **Planes**. **Debe pasar:** cada una dice, en letra chica, cuándo se creó: "Creado hoy", "Creado ayer" o "Creado el 23 dic".
- [ ] **7.29** Crea un Plan nuevo. **Debe pasar:** una pista, "Invita aquí a los demás", señala el botón **Invitar**. Ciérrala con la **X** y vuelve a entrar al Plan: ya no sale.
- [ ] **7.30** En ese Plan agrega a alguien sin cuenta. **Debe pasar:** ahora la pista dice "Anota aquí el primer gasto" y señala **Agregar gasto**. Al tocar el botón se va, y ya no vuelve.

## 8. Invitaciones

"Tú" eres quien creó el Plan. "La otra persona" usa otra cuenta, en otro dispositivo.

- [ ] **8.1** En tu Plan agrega a alguien sin cuenta con el nombre "Tío Juan" (como en 7.6). Luego toca **Invitar** y **Crear un link**. **Debe pasar:** puedes elegir 1, 7 o 30 días, y está marcado 7.
- [ ] **8.2** Toca **Crear link**. **Debe pasar:** aparece el link con los botones **Mandar por WhatsApp** y **Copiar** (en celular también **Compartir**). Abajo, en "Links activos", dice cómo termina, que lo creaste tú, cuándo vence y que nadie ha entrado.
- [ ] **8.3** Toca **Mandar por WhatsApp**. **Debe pasar:** se abre WhatsApp con el mensaje ya escrito, para elegir a quién. Mándaselo a la otra persona.
- [ ] **8.4** Regresa y toca **Copiar** y, en celular, **Compartir**. **Debe pasar:** el primero avisa "Link copiado"; el segundo abre el menú de tu celular.
- [ ] **8.5** La otra persona abre el link sin haber entrado. **Debe pasar:** ve "Te invitaron a un Plan", con **Crear cuenta** marcada si nadie ha entrado en ese dispositivo. Al entrar (y elegir su nombre, si es nueva) regresa sola a la invitación.
- [ ] **8.6** Ahí ve quién la invita y el nombre del Plan. **Debe pasar:** no ve montos ni quién más está.
- [ ] **8.7** Toca **Solicitar unirme** y luego **Ir a tus Planes**. **Debe pasar:** el Plan sale en espera ("Falta que te acepten"), y todavía no puede abrirlo. Que deje esa pantalla abierta.
- [ ] **8.8** Tú abres **Planes**. **Debe pasar:** arriba sale su nombre y "Quiere unirse a…". La tarjeta del Plan lleva un **1** y dice "1 quiere unirse". Al tocar el aviso llegas al Plan, y hasta arriba, sin deslizar, dice "(su nombre) quiere unirse". Regresa y entra ahora tocando **la tarjeta del Plan**: ese aviso se ve completo desde el principio, sin que el ticket lo tape.
- [ ] **8.9** Toca **Contestar**. **Debe pasar:** ves su nombre y su foto, y la pregunta "¿Es alguien que ya agregaste?".
- [ ] **8.10** Elige **Sí, es Tío Juan** y toca **Aceptar**. **Debe pasar:** ya no hay "Tío Juan": en su lugar está la otra persona, con su nombre. El número de miembros no cambió.
- [ ] **8.11** Mira la pantalla de la otra persona. **Debe pasar:** sin recargar, el Plan ya no está en espera, sino entre sus Planes, y en **Avisos** salió un 1: "(tu nombre) te aceptó en el Plan". Lo puede abrir, y no ve el botón **Invitar**, porque no es admin.
- [ ] **8.12** En los ajustes del Plan, sácala. Pídele que abra el mismo link, lo solicite otra vez y se quede en "Listo, ya pediste unirte". **Debe pasar:** a ti te dice "Ya estuvo en este Plan". Al aceptarla recupera su lugar, y su pantalla cambia sola a "Ya estás en el Plan".
- [ ] **8.13** Sácala otra vez y que vuelva a pedir. Ahora toca **Rechazar**. **Debe pasar:** al abrir el link, ve "No te aceptaron en el Plan".
- [ ] **8.14** Toca **Invitar**, **Crear un link** y **Cancelar** en uno de los links activos. **Debe pasar:** desaparece de la lista, y quien lo abra ve "Este link ya no sirve".
- [ ] **8.15** Abre un link y bórrale unas letras del final. **Debe pasar:** el mismo mensaje, "Este link ya no sirve".
- [ ] **8.16** Con el mismo Plan abierto en los dos celulares, la otra persona agrega un gasto, lo edita y lo elimina. **Debe pasar:** en el tuyo cambia todo sin recargar, aunque tengas apagados los avisos de gastos en **Ajustes**.
- [ ] **8.17** Cambia a otra app o bloquea tu celular un minuto. Mientras, la otra persona agrega un gasto. Regresa a Ya Quedamos. **Debe pasar:** el gasto aparece solo en un par de segundos, y lo siguiente que haga la otra persona también.

**Distinguir los links y poner un máximo**

- [ ] **8.20** Toca **Invitar** y **Crear un link**. Crea uno sin escribir nada más y otro con el **Nombre** "Grupo de la playa" y **Máximo de personas** 1. **Debe pasar:** en "Links activos" el segundo lleva su nombre y "Para 1 persona"; el primero dice "Termina en" y seis letras. Son las últimas del link: compáralas con las del que mandaste.
- [ ] **8.21** En **Máximo de personas** escribe 80 y toca **Crear link**. **Debe pasar:** te pide un número del 1 al 50. Vacío es sin límite.
- [ ] **8.22** La otra persona, que no esté en el Plan, pide entrar con "Grupo de la playa". Al contestarle, **debe decir** "Usó el link «Grupo de la playa»". Acéptala. **Debe pasar:** ese link ya no está en "Links activos", porque se llenó.
- [ ] **8.23** Que ella abra otra vez el mismo link. **Debe pasar:** dice "Ya estás en el Plan" y la lleva. Si tienes una tercera cuenta, ábrelo con ella: dice "Este link ya no sirve".

**La invitación en un iPhone**

- [ ] **8.18** Mándale un link nuevo a alguien con iPhone y que lo toque desde WhatsApp. **Debe pasar:** ve "Te invitaron a un Plan". Si su internet se atora, en unos 3 segundos dice "Cargando…" y a los 8 sale el botón **Reintentar**. Si aun así se queda **totalmente en blanco**, que copie el link (deja el dedo sobre él y toca **Copiar**) y lo abra en Safari. Anota si en Safari sí abre: así sabremos si es su Chrome o su internet.
- [ ] **8.19** Que entre con su cuenta ahí mismo, en el navegador, y toque **Solicitar unirme**. Acéptala. Luego, que abra Ya Quedamos desde el ícono de su pantalla de inicio y entre con **la misma cuenta**. **Debe pasar:** el Plan ya está ahí. Es normal que el ícono le pida entrar la primera vez: el iPhone guarda aparte la sesión de cada app, y los links siempre se abren en el navegador.

## 9. Gastos

Usa un Plan con al menos dos personas más; pueden ser sin cuenta (como en 7.6). Aquí les decimos Luis y Sofía.

**Agregar**

- [ ] **9.1** Abre el Plan y toca **Agregar gasto**. **Debe pasar:** sube una hoja con el monto listo para escribir. Dice "Pagaste tú, entre 3".
- [ ] **9.2** Toca **Guardar gasto** sin escribir nada. **Debe pasar:** te pide "Escribe cuánto fue, por ejemplo 150.50".
- [ ] **9.3** Escribe 100 y guarda. **Debe pasar:** la hoja se cierra, sale "Gasto guardado" y el gasto cae en la lista, en "Hoy", con el nombre "Otros". A la derecha dice "prestaste $66.66", y la tarjeta de arriba "Te deben $66.66".
- [ ] **9.4** Agrega otro de 300 y en "¿En qué se fue?" escribe "Tacos". **Debe pasar:** la categoría **Comida** se marca sola. Cambia el texto a "Gasolina": ahora se marca **Gasolina**.
- [ ] **9.5** En el mismo gasto, toca tú la categoría **Transporte** y cambia otra vez el texto. **Debe pasar:** se queda la que tú elegiste.
- [ ] **9.6** Cambia la fecha a ayer, escribe una nota y guarda. **Debe pasar:** el gasto sale en la sección "Ayer".
- [ ] **9.7** Toca **Agregar gasto**, escribe un monto y cierra la hoja con la **X**. Ábrela otra vez. **Debe pasar:** lo que escribiste sigue ahí. Después de guardar, la siguiente empieza en blanco.

**Quién pagó**

- [ ] **9.8** En un gasto nuevo de 300, toca **Pagaste tú**, elige a Luis y **Listo**. **Debe pasar:** el renglón dice "Pagó Luis". Al guardarlo, en la lista dice "debes $100.00".
- [ ] **9.9** En otro de 300, toca **Pagaste tú** y luego **Varias**. Pon 100 para ti. **Debe pasar:** abajo dice "Falta asignar $200.00". Pon 200 a Sofía: cambia a "Suma completa".

**Cómo se divide** (en un gasto nuevo de 100, toca **Todos, en partes iguales**)

- [ ] **9.10** **Iguales:** quita a Sofía. **Debe pasar:** ella dice "no participa" y a los otros dos les tocan $50.00.
- [ ] **9.11** **Montos:** pon 30 para ti y 80 a Luis. **Debe pasar:** dice "Sobran $10.00". Toca **Listo** y **Guardar gasto**: no se guarda y te regresa a esta parte. Corrige a 70 y guarda.
- [ ] **9.12** **Por %:** pon 33.33, 33.33 y 33.34. **Debe pasar:** cada quien ve cuánto le toca y abajo dice "Suman 100 %".
- [ ] **9.13** **Porciones:** ponte 2. **Debe pasar:** a ti te toca el doble que a los demás, y las tres partes suman justo 100.

**Ver, cambiar y eliminar**

- [ ] **9.14** Toca un gasto de la lista. **Debe pasar:** ves el monto, la categoría, la fecha, quién pagó, cuánto le toca a cada quien, la nota y quién lo registró.
- [ ] **9.15** Toca **Editar**, cambia el monto y guarda. **Debe pasar:** se actualizan el detalle, la lista y el saldo.
- [ ] **9.16** Toca **Eliminar** y primero **Cancelar**. Repite y confirma. **Debe pasar:** la segunda vez sale de la lista y el saldo vuelve a como estaba sin él.

**Actividad y papelera**

- [ ] **9.17** En el Plan toca **Actividad**. **Debe pasar:** está todo lo que hiciste, con la hora. En los cambios dice qué era y qué es ahora, por ejemplo "Monto: $300.00 → $350.00".
- [ ] **9.18** Toca **Papelera** y abre el gasto eliminado. Toca **Restaurar**. **Debe pasar:** desaparece de la papelera, vuelve al Plan y cuenta otra vez.

**Desde "Tus Planes"**

- [ ] **9.19** En **Planes** toca el botón **+** y **Agregar gasto**. **Debe pasar:** si tienes varios Planes abiertos, pregunta en cuál. Al guardar llegas a ese Plan, con tu gasto en la lista.

**Con otra persona** (como en la sección 8, que no sea admin)

- [ ] **9.20** Ella abre un gasto que registraste tú. **Debe pasar:** lo ve completo, pero no tiene **Editar** ni **Eliminar**. En uno que registró ella, sí.
- [ ] **9.21** Tú abres un gasto de ella. **Debe pasar:** como eres admin, sí lo puedes cambiar.
- [ ] **9.22** Los dos abren **Editar** en el mismo gasto. Tú guardas primero y luego ella. **Debe pasar:** a ella le avisa que el gasto cambió, y lo tuyo no se pierde.
- [ ] **9.23** Con un gasto sin pagar, intenta sacarla del Plan. **Debe pasar:** no se puede, porque tiene cuentas pendientes.

## 10. Saldos y pagos

Usa el Plan de la sección 9, con gastos guardados. "La otra persona" es la de la sección 8, en otro dispositivo; las partes que no la mencionan las puedes probar por tu cuenta.

**Ver las cuentas**

- [ ] **10.1** En el Plan toca la pestaña **Saldos**. **Debe pasar:** ves "Para quedar a mano" (quién le paga a quién) y "Cómo va cada quien", con los mismos montos que la tarjeta de arriba.
- [ ] **10.2** Toca tu nombre en "Cómo va cada quien". **Debe pasar:** salen "Tus cuentas" con cada gasto. Lo verde menos lo naranja da tu saldo.
- [ ] **10.3** Cierra y toca a Luis. **Debe pasar:** ves lo mismo, pero de él.
- [ ] **10.4** Con **Saldos** abierto, recarga la página. **Debe pasar:** sigue en **Saldos**.

**Registrar un pago que recibiste**

- [ ] **10.5** En "Para quedar a mano" toca un renglón donde alguien te paga. **Debe pasar:** sube "Registrar pago" con el monto, quién pagó y quién recibió ya puestos. Dice "Con esto queda saldado".
- [ ] **10.6** Cambia el monto por uno menor. **Debe pasar:** dice cuánto faltaría después. Con uno mayor, dice cuánto es de más.
- [ ] **10.7** Borra el monto y toca **Guardar pago**. **Debe pasar:** te pide cuánto fue.
- [ ] **10.8** Pon un monto menor y guarda. **Debe pasar:** sale "Pago registrado. Ya cuenta en los saldos", el pago aparece en "Pagos" y lo que faltaba bajó.
- [ ] **10.9** Toca ese pago y **Cancelar este pago**. Confirma. **Debe pasar:** desaparece y los saldos vuelven a como estaban.

**Que la otra persona confirme**

- [ ] **10.10** La otra persona, que te debe, abre el Plan y toca **Registrar pago** y **Guardar pago**. **Debe pasar:** son tres toques. En "Pagos" dice "Falta que (tu nombre) lo confirme", y su saldo no cambió.
- [ ] **10.11** Ella toca **Registrar pago** otra vez. **Debe pasar:** le avisa que ya hay un pago por confirmar entre ustedes. Que cierre sin guardar.
- [ ] **10.12** Tú abres **Planes**. **Debe pasar:** la tarjeta del Plan lleva un **1** y dice "1 por confirmar".
- [ ] **10.13** Entra al Plan. **Debe pasar:** hasta arriba, sin deslizar, dice "(Su nombre) dice que te pagó…", con **No me llegó** y **Confirmar**.
- [ ] **10.14** Toca **No me llegó** y confirma. **Debe pasar:** el aviso se va y los saldos no cambian. En "Pagos", ella ve "(Tu nombre) no lo confirmó".
- [ ] **10.15** Que lo registre de nuevo, y ahora toca **Confirmar**. **Debe pasar:** ahora sí baja lo que te debe, en los dos celulares; el de ella cambia sin recargar.
- [ ] **10.16** Los dos tocan **Actividad**. **Debe pasar:** están los pagos registrados, confirmados, no confirmados y cancelados, con quién lo hizo.

**Alguien sin cuenta**

- [ ] **10.17** En un Plan tuyo con dos personas sin cuenta que se deben entre ellas, toca ese renglón en "Para quedar a mano" y guarda. **Debe pasar:** cuenta de inmediato, porque como admin respondes por quien no tiene cuenta.

**¡Ya quedaron!**

- [ ] **10.18** Registra o confirma los pagos que faltan hasta el último. **Debe pasar:** el saldo gira hasta cero y sale la pantalla violeta "¡Ya quedaron!" con confeti. **Listo** la cierra.
- [ ] **10.19** Sal del Plan con la flecha y vuelve a entrar. **Debe pasar:** al salir llegas a **Ya quedaron**, donde está ahora el Plan. Al entrar, la fiesta no se repite.
- [ ] **10.20** Toca **Saldos** y **Archivar el Plan**. Confirma. **Debe pasar:** queda archivado, ya no hay botones abajo y los pagos se siguen viendo. Puedes reabrirlo.

**Los gastos dicen si ya están pagados** (en un Plan nuevo con la otra persona)

- [ ] **10.21** Ella paga un gasto de 300 entre los dos, y otro de 100. **Debe pasar:** en tu lista dicen "debes $150.00" y "debes $50.00". Regístrale un pago de $200.00 y que lo confirme. **Debe pasar:** los dos cambian a "pagaste", en gris y con una palomita. En su celular dicen "te pagaron".
- [ ] **10.22** Ella agrega otro de 200 y tú le pagas solo $40.00; que lo confirme. **Debe pasar:** ese dice "debes $60.00 de $100.00". Al abrirlo, lo explica con palabras.
- [ ] **10.23** Regístrale otro pago y que **no** lo confirme todavía. **Debe pasar:** el gasto sigue diciendo "debes": un pago cuenta hasta que lo confirman.

## 11. Tickets

Usa el Plan de la sección 9. Ten a la mano un ticket de verdad, de preferencia de un restaurante y con varias cosas.

**Mientras no esté puesta la llave** (ver "Antes de probar los tickets con IA", abajo), al elegir la foto dice "Por ahora no podemos leer tickets" y te deja anotar el gasto a mano con ella. Puedes probar todo lo demás: "Dividir por artículo, a mano" y "La foto del ticket".

**Antes de probar los tickets con IA (una sola vez)**

Los lee una inteligencia artificial de Cloudflare, donde ya vive la app. Es gratis, sin tarjeta, y no necesita llave de Google. Solo falta una llave, la de la base de datos. Nunca la pegues en el chat.

- [ ] **11.1** En el panel de Supabase abre `ya-quedamos-dev` → **Project Settings → API Keys** y copia la **secret key**. **Debe pasar:** empieza con `sb_secret_`. Guárdala en tu bloc de notas.
- [ ] **11.2** En la carpeta `ya-quedamos` corre este comando. Te pide el valor: pégalo y da Enter. Al pegarlo solo se ven asteriscos.

  ```powershell
  npx.cmd wrangler secret put SUPABASE_SECRET_KEY --name ya-quedamos-dev
  ```

  **Debe pasar:** termina con "Success!". También se puede en Cloudflare: **Workers → ya-quedamos-dev → Settings → Variables and Secrets**, una de tipo **Secret** con ese nombre, y **Deploy**.
- [ ] **11.3** Avísame, sin pegar la llave en el chat. **Debe pasar:** yo confirmo que está puesta (se ve el nombre, nunca el valor).
- [ ] **11.4 (yo)** Con tu primera lectura mido cuánto gasta del servidor gratis y del cupo de la IA: 10,000 neuronas al día, y cada ticket usa de 20 a 50.

**Escanear**

- [ ] **11.5** En el Plan toca **Escanear**. **Debe pasar:** sube la hoja con el ticket sonriendo, cuántos tickets te quedan este mes y los botones **Tomar foto** y **Elegir una foto** (en computadora, solo el segundo).
- [ ] **11.6** Toca **Tomar foto** y fotografía el ticket con el celular de pie: derecho, completo y de cerca. **Debe pasar:** se abre la cámara de atrás. Al aceptar la foto, una luz la recorre mientras dice "Leyendo el ticket…". Tarda unos segundos. Uno largo puede pasar de 10, y entonces dice "Sigue leyendo, un momento más…".
- [ ] **11.7** Cuando termina. **Debe pasar:** se abre "Nuevo gasto" ya lleno, con el aviso de que lo leyó una inteligencia artificial. Lo que no cuadra se dice en ámbar, junto al campo donde se corrige.
- [ ] **11.8** Compara el monto, el lugar, la fecha y los artículos con tu ticket. **Debe pasar:** coinciden, o lo que no cuadra trae un aviso en ámbar. Anota lo que haya salido mal: sirve para mejorarla.
- [ ] **11.9** Cierra sin guardar. **Debe pasar:** no se guardó ningún gasto, y un aviso dice que tu ticket quedó como borrador (se prueba en 11.25).
- [ ] **11.10** Escanea otra vez, pero fotografía algo que no sea un ticket. **Debe pasar:** dice que no encontró un ticket, y puedes intentar otra vez, elegir otra foto o **Anotarlo a mano**.
- [ ] **11.11** Toca **Anotarlo a mano**. **Debe pasar:** se abre un gasto vacío que conserva la foto.
- [ ] **11.12** Elige un ticket y toca **Cancelar** mientras lee. **Debe pasar:** vuelve al principio y no queda ningún borrador.
- [ ] **11.13** En **Planes** toca **+** y **Escanear ticket**. **Debe pasar:** si tienes varios Planes, primero pregunta en cuál.

**Dividir por artículo, con un ticket leído**

- [ ] **11.14** Con un ticket leído toca "Toca para dividir por artículo" y elige **Artículos**. **Debe pasar:** están los artículos con su precio y, abajo, el descuento, la propina o los impuestos si el ticket los trae, cada uno en su renglón, con el total.
- [ ] **11.15** Toca tu nombre y marca lo que pediste; toca a otra persona y marca lo suyo. **Debe pasar:** debajo de cada nombre sube lo que le toca. Un artículo marcado por dos personas se parte a la mitad.
- [ ] **11.16** Toca **Listo** con algo sin marcar y luego **Guardar gasto**. **Debe pasar:** no guarda; te regresa a lo que falta.
- [ ] **11.17** Toca **Lo que falta, entre todos**, **Listo** y **Guardar gasto**. **Debe pasar:** se guarda. Al abrir el gasto ves cuánto le toca a cada quien, qué pidió y la foto del ticket. Todo suma el total.

**Dividir por artículo, a mano**

- [ ] **11.18** Toca **Agregar gasto**, escribe en qué se fue y, en cómo se divide, elige **Artículos**. Toca **Agregar artículo** y escribe "2 x Cerveza" por 90. **Debe pasar:** aparece en la lista, marcado para ti.
- [ ] **11.19** Toca el lápiz de las cervezas y **Separar en 2**. **Debe pasar:** ahora son dos artículos de 45, para que cada quien tome la suya.
- [ ] **11.20** Asigna todo, toca **Usar $90.00 como total**, **Listo** y guarda. **Debe pasar:** el gasto queda por 90.

**La foto del ticket**

- [ ] **11.21** Abre un gasto tuyo sin foto, toca **Editar** y **Agregar foto del ticket**. Elige una y guarda. **Debe pasar:** al abrir el gasto está la foto; tócala para verla en grande.
- [ ] **11.22** Edítalo otra vez, toca la foto y **Quitar foto**. Guarda. **Debe pasar:** el gasto ya no la tiene, y **Actividad** dice que se quitó.
- [ ] **11.23** La otra persona abre un gasto tuyo con foto. **Debe pasar:** también la ve.

**Medir qué tan bien lee (cuando tengas tiempo)**

- [ ] **11.24** Junta de 20 a 30 fotos de tickets distintos en una carpeta llamada `tickets-reales`, junto a la carpeta `ya-quedamos` (no dentro). Avísame: yo preparo lo demás y te digo qué porcentaje lee bien.

**Borradores: no perder un escaneo**

- [ ] **11.25** Escanea un ticket, cambia algo (por ejemplo, en qué se fue) y cierra con la cruz. Ahora cierra la app por completo, ábrela y toca **Escanear** en ese Plan. **Debe pasar:** aparece tu ticket con su foto, el monto y cuándo lo dejaste, y dice que si continúas no gastas otro escaneo.
- [ ] **11.26** Toca **Continuar con este ticket**. **Debe pasar:** se abre el gasto como lo dejaste, con tu cambio, sin volver a leer la foto. Guárdalo y vuelve a **Escanear**: ya no hay borrador, y el número de tickets que te quedan bajó solo uno.
- [ ] **11.27** Deja otro ticket a medias, toca **Escanear** y **Descartar y escanear otro**. **Debe pasar:** avisa que se pierden la foto y lo que habías revisado, y que ese escaneo ya se usó. **Conservarlo** no borra nada; **Descartar y escanear otro** te lleva al principio.
- [ ] **11.28** Elige una foto y cierra con la cruz mientras dice "Leyendo el ticket…". **Debe pasar:** dice que lo sigue leyendo. Unos segundos después avisa que ya está leído, y al tocar **Escanear** puedes continuar.
- [ ] **11.29** Con un ticket a medias, ve a Ajustes y toca **Cerrar sesión**. **Debe pasar:** antes de cerrarla dice que ese ticket se borra de tu dispositivo.

**Tickets repetidos**

- [ ] **11.30** Escanea y guarda un ticket. Toca **Escanear** otra vez. **Debe pasar:** debajo de cuántos te quedan está "¿Ya está aquí?", con los tickets que subieron al Plan en los últimos dos días. Al tocar uno se ve su foto.
- [ ] **11.31** Elige **la misma foto** (desde la galería). **Debe pasar:** dice "Parece que este ticket ya está en el Plan", enseña el gasto y quién lo anotó, y aclara que todavía no se usó ningún escaneo. **Es el mismo, no escanear** cierra la hoja y el número de tickets no cambia. También funciona si te mandan la foto por mensaje.
- [ ] **11.32** Repite 11.31 y toca **Es otro, escanearlo**. **Debe pasar:** lo lee, y arriba del monto avisa que ya hay un gasto por el mismo monto y de esos días.
- [ ] **11.33** Tómale **otra foto** al mismo ticket de papel. **Debe pasar:** esta vez sí lo lee, porque es otra foto, pero al terminar avisa que ya hay un gasto por el mismo monto.

**Descuento, propina e impuestos**

- [ ] **11.34** Escanea otra vez el ticket del súper que salió mal, el del descuento (si la app dice que ya está en el Plan, toca **Es otro, escanearlo**). En cómo se divide, elige **Artículos**. **Debe pasar:** salen los artículos con su precio, **Descuento** en negativo y, en **Total**, lo que de verdad pagaste. Si la IA se equivoca en algo, anótalo y corrígelo con los dos pasos siguientes.
- [ ] **11.35** Toca **Editar descuento o propina** (dice **Agregar** si no hay nada). **Debe pasar:** sube la hoja "Además de los artículos" con cuatro campos, **Descuento**, **Propina**, **Impuestos** y **Otros cargos**, con lo que ya había. El **Total del gasto**, abajo, cambia mientras escribes.
- [ ] **11.36** Borra el descuento, pon 50 de propina y toca **Guardar**. **Debe pasar:** el renglón del descuento desaparece, sale el de la propina, y el total y lo que le toca a cada persona cambian solos.
- [ ] **11.37** Escribe un descuento más grande que toda la cuenta. **Debe pasar:** dice que el descuento debe ser menor que la cuenta, y no lo guarda.
- [ ] **11.38** Sin ticket: en un gasto nuevo dividido por **Artículos** agrega uno de 400 y toca **Agregar descuento o propina**. Pon 100 de descuento. **Debe pasar:** el total queda en $300.00. Si dos personas comparten el artículo, les tocan $150.00 a cada una.
- [ ] **11.39** Guarda el gasto y ábrelo. **Debe pasar:** debajo de los artículos dice "Además de los artículos", con el descuento. Al editarlo, sigue ahí.
- [ ] **11.40** Cambia ese descuento, guarda y toca **Actividad**. **Debe pasar:** dice qué era y qué es ahora, por ejemplo "Descuento: $100.00 → $80.00".

El descuento se reparte según lo que pidió cada quien: a quien pidió más le baja más. Si fue de una sola cosa, mejor baja el precio de ese artículo.

## 12. Gráficas y descargar las cuentas

Usa el Plan de la sección 9: con gastos de varias categorías, de más de un día, y al menos un pago.

**Las gráficas**

- [ ] **12.1** En el Plan toca **Gráficas**, entre Invitar y Actividad. **Debe pasar:** se abre "Gráficas" con **Todo** elegido: cuánto gastaron en todo el Plan, en cuántos gastos y cuánto te toca a ti.
- [ ] **12.2** Mira **Por categoría**. **Debe pasar:** van de la que más a la que menos, cada una con su monto y su porcentaje. Los porcentajes suman 100 y la barra más larga es la de más dinero.
- [ ] **12.3** Mira **Por persona**. **Debe pasar:** cada quien con lo que le toca, lo que pagó y su barra; tú sales como "Tú". Lo que le toca a todos suma el total de arriba.
- [ ] **12.4** Mira **En el tiempo**. **Debe pasar:** una columna por día (por semana o por mes si el Plan es largo). Arriba dice el día que más gastaron y cuánto, y esa columna está marcada.
- [ ] **12.5** Toca otra columna. **Debe pasar:** arriba cambia a ese día y su monto, y se marca la columna que tocaste.
- [ ] **12.6** Toca **Ver como tabla**. **Debe pasar:** la lista de días con lo que gastaron. Los días sin gastos no aparecen y abajo lo dice.
- [ ] **12.7** Toca **Últimos 7 días**, **Este mes** y **Mes pasado**. **Debe pasar:** todo cambia a la vez: el total, las categorías, las personas y el tiempo. Si un periodo no tiene gastos, lo dice y ofrece **Ver todo el Plan**.
- [ ] **12.8** Agrega un gasto y vuelve a **Gráficas**. **Debe pasar:** ya cuenta.
- [ ] **12.9** Abre **Gráficas** en un Plan sin gastos. **Debe pasar:** dice "Todavía no hay gastos" y ofrece **Ir al Plan**.

**Descargar las cuentas**

- [ ] **12.10** Baja hasta **Descargar las cuentas** y toca **Excel**. **Debe pasar:** se descarga "Ya Quedamos - (nombre del Plan) - (fecha).xlsx" y abajo dice **Listo** con ese nombre. Si tu celular sabe compartir archivos, aparece también **Compartir**.
- [ ] **12.11** Abre el archivo en Excel (o en Google Sheets o Numbers). **Debe pasar:** abre sin pedir reparar nada. Tiene cuatro hojas: **Resumen**, **Gastos**, **División** y **Pagos**. Los nombres son los reales, también el tuyo.
- [ ] **12.12** En **Resumen** compara la columna **Saldo** con la pestaña **Saldos** del Plan. **Debe pasar:** son los mismos (positivo: le deben; negativo: debe).
- [ ] **12.13** En **Gastos** selecciona los montos. **Debe pasar:** Excel muestra la suma abajo y es el total de **Gráficas** con **Todo**. La flechita de **Fecha** deja filtrar por mes.
- [ ] **12.14** Toca **PDF** y ábrelo. **Debe pasar:** tamaño carta, con el resumen, cómo va cada quien, quién le paga a quién, todos los gastos, los pagos y "Página 1 de N" abajo. Los acentos y la ñ se ven bien; los emoji no salen.
- [ ] **12.15** Toca **Compartir** y elige WhatsApp o Guardar en Archivos. **Debe pasar:** se manda o se guarda. Si cierras sin elegir, no pasa nada.
- [ ] **12.16** Ve a **Ajustes del Plan** y toca **Descargar las cuentas**. **Debe pasar:** abre **Gráficas** justo en la parte para descargar.
- [ ] **12.17** La otra persona descarga el Excel del mismo Plan. **Debe pasar:** lleva lo mismo que el tuyo.
- [ ] **12.18** En un Plan archivado abre **Gráficas** y descarga el PDF. **Debe pasar:** se ve y se descarga igual.

## 13. Gastos recurrentes

Usa el Plan de la sección 9, con la otra persona dentro.

**Hacer que un gasto se repita**

- [ ] **13.1** Toca **Agregar gasto**, escribe "Renta" y un monto. Debajo de quién pagó y cómo se divide toca **No se repite**. **Debe pasar:** se abre "¿Se repite?" con **No se repite**, **Cada semana**, **Cada quincena** y **Cada mes**; cada una dice qué días toca.
- [ ] **13.2** Elige **Cada mes** y toca **Listo**. **Debe pasar:** la fila ahora dice "Se repite cada mes" y cuándo se anota el siguiente.
- [ ] **13.3** Guarda. **Debe pasar:** el aviso dice "Renta · (monto) · cada mes". El gasto de hoy sale en la lista, y en **Actividad**, "Hiciste que «Renta» se repita".
- [ ] **13.4** Abre un gasto que ya existía y toca **Editar**. **Debe pasar:** no aparece **No se repite**: solo un gasto nuevo puede repetirse.

**Verlos en Ajustes del Plan**

- [ ] **13.5** Abre el gasto "Renta". **Debe pasar:** hay una fila "Se repite cada mes" con el día que toca. Tócala. **Debe pasar:** se abre **Ajustes del Plan** justo en **Gastos recurrentes**.
- [ ] **13.6** Mira la sección. **Debe pasar:** dice "1 de 20" y está la renta con su monto y "Cada mes · toca el (día)".
- [ ] **13.7** Toca la renta. **Debe pasar:** una hoja con el monto, cuándo toca, la siguiente vez, quién paga, cómo se divide y quién lo creó, con **Pausar**, **Editar** y **Eliminar**.

**Pausar, cambiar y eliminar**

- [ ] **13.8** Toca **Pausar**. **Debe pasar:** sale "Gasto recurrente en pausa"; la hoja y la lista dicen "En pausa".
- [ ] **13.9** Toca **Reanudar**. **Debe pasar:** el aviso dice cuándo se anota el siguiente. Los días que estuvo en pausa no se anotan.
- [ ] **13.10** Toca **Editar**. **Debe pasar:** se abre "Editar gasto recurrente": como un gasto, pero sin foto del ticket, con **Se repite cada** (Semana, Quincena, Mes) y **Siguiente vez** en lugar de la fecha.
- [ ] **13.11** Pon el día de hoy en **Siguiente vez** y toca **Guardar cambios**. **Debe pasar:** no guarda y pide un día después de hoy.
- [ ] **13.12** Cambia el monto, elige **Quincena**, pon un día de la próxima semana y guarda. **Debe pasar:** sale "Gasto recurrente actualizado". La lista muestra el monto nuevo y "Cada quincena". El gasto de hoy se queda con el monto de antes.
- [ ] **13.13** La otra persona abre la renta en **Ajustes del Plan**. **Debe pasar:** la ve, pero sin botones: dice que solo tú, que lo creaste, o un admin la pueden cambiar.
- [ ] **13.14** Toca **Eliminar** y confirma. **Debe pasar:** sale "Gasto recurrente eliminado" y ya no está en Ajustes, pero el gasto de hoy sigue en la lista del Plan.

**Que se anote solo**

Se anota todos los días a las 6 de la mañana, hora del centro de México. Necesita la llave secreta de Supabase en Cloudflare (pasos 11.3 y 11.4): sin ella no anota nada.

- [ ] **13.15** Crea un gasto de prueba que se repita **Cada semana**. Al día que toca, después de las 6 de la mañana, abre el Plan. **Debe pasar:** el gasto se anotó solo, con la fecha de ese día, el mismo monto y dividido igual. En **Actividad** dice "«(nombre)» se anotó solo". Bórralo después si quieres.
- [ ] **13.16** En otro Plan, crea un gasto que se repita **Cada semana** y archiva el Plan. Al día que toca, abre sus **Ajustes**. **Debe pasar:** no se anotó nada. El gasto dice "En pausa: el Plan está archivado" y en **Actividad** sale "«(nombre)» se pausó solo".
- [ ] **13.17** (Opcional) En el panel de Cloudflare abre **Workers → ya-quedamos-dev → Settings → Trigger Events**. **Debe pasar:** hay un horario (Cron) `0 12 * * *`, que son las 6 de la mañana en México.

## 14. Avisos

Usa el Plan de la sección 9, con la otra persona dentro. Ella usa su celular o la computadora.

**La campanita**

- [ ] **14.1** Abre **Planes**. La otra persona agrega un gasto en el Plan. **Debe pasar:** sin recargar, en la campanita de arriba aparece un círculo con un 1.
- [ ] **14.2** Toca la campanita. **Debe pasar:** "(nombre) agregó «(concepto)»", con el monto, el Plan y hace cuánto, marcado como nuevo. El círculo se quita.
- [ ] **14.3** Con Avisos abierto, la otra persona agrega otro gasto. **Debe pasar:** aparece arriba sin recargar.
- [ ] **14.4** Toca el primer aviso. **Debe pasar:** se abre el Plan con ese gasto abierto.
- [ ] **14.5** Agrega tú un gasto. **Debe pasar:** a ti no te llega aviso; a la otra persona sí.
- [ ] **14.6** La otra persona registra que te pagó (sección 10). **Debe pasar:** te llega "(nombre) dice que te pagó" con "Confirma si llegó". Al tocarlo se abre **Saldos**. Confírmalo: a ella le llega "(tu nombre) confirmó tu pago".
- [ ] **14.7** Alguien pide unirse con un link de invitación (sección 8). **Debe pasar:** a los admins les llega "(nombre) quiere unirse". Al tocarlo se abre el Plan.
- [ ] **14.8** Entra con una cuenta sin avisos y abre **Avisos**. **Debe pasar:** dice "No tienes avisos", qué llegará ahí y el link **Elegir qué avisos recibo**, que abre Ajustes justo en Avisos.

**Elegir qué te avisamos**

- [ ] **14.9** En **Ajustes** baja a **Avisos**. **Debe pasar:** dos tarjetas, **En la app** y **Como notificación**, cada una con **Gastos nuevos**, **Pagos**, **Recordatorios de pago** y **Solicitudes e invitaciones**, todos encendidos.
- [ ] **14.10** En **En la app** apaga **Gastos nuevos**. La otra persona agrega un gasto. **Debe pasar:** no aparece en Avisos. Recarga Ajustes: sigue apagado. Vuelve a encenderlo: el siguiente gasto sí llega.

**Recordar un pago**

- [ ] **14.11** Haz que la otra persona te deba: agrega un gasto que pagaste tú. En **Saldos**, en su deuda. **Debe pasar:** hay dos botones, **Recordar** y **Por WhatsApp**.
- [ ] **14.12** Toca **Recordar**. **Debe pasar:** sale "Le avisamos a (nombre)" y la fila dice "Ya le recordaste. Puedes otra vez mañana a las (hora)". **Recordar** ya no está.
- [ ] **14.13** La otra persona abre **Avisos**. **Debe pasar:** "(tu nombre) te recuerda lo que debes", con "Debes (monto)" y el Plan. Al tocarlo se abre **Saldos**.
- [ ] **14.14** Toca **Por WhatsApp**. **Debe pasar:** se abre WhatsApp con el mensaje escrito: "Hola, (nombre). En (Plan) te toca pagarme (monto)." y el link del Plan. No tienes que mandarlo.
- [ ] **14.15** Con alguien del Plan que no tiene cuenta (agregado solo con su nombre). **Debe pasar:** su deuda tiene **Por WhatsApp** pero no **Recordar**, y el mensaje no lleva link.

**Notificaciones en el celular**

Necesitan dos llaves que se ponen una sola vez, con un comando (abajo). **Mientras no estén:**

- [ ] **14.16** En **Ajustes → Avisos → Como notificación**. **Debe pasar:** la primera fila, "Avisos en este dispositivo", dice "Todavía no están listos. Mientras, te avisamos aquí en la app." Todo lo demás funciona.

**Preparar las llaves (una sola vez).**

- [ ] **14.17** En la computadora abre PowerShell en la carpeta `ya-quedamos` y escribe `npm.cmd run vapid:dev`. **Debe pasar:** cuenta cuatro pasos y, en unos cuatro minutos, termina con "Listo. Abre Ajustes → Avisos…". Hace las llaves, guarda cada una en su lugar sin enseñártelas y vuelve a publicar la app: no hay nada que copiar.
- [ ] **14.18** Escribe otra vez `npm.cmd run vapid:dev`. **Debe pasar:** dice "Las dos llaves ya estaban puestas. No cambié nada."

Si algo falla, el comando dice en qué paso y lo puedes repetir.

**Probarlas** (en un Android con Chrome; en la computadora funciona igual con Chrome, Edge o Firefox)

- [ ] **14.21** En **Ajustes → Avisos** mira "Avisos en este dispositivo". **Debe pasar:** está apagado y dice "Apagados aquí. Al activarlos, tu navegador te pedirá permiso." Abrir la app nunca pide permiso por sí sola.
- [ ] **14.22** Enciéndelo. **Debe pasar:** el celular pide permiso para notificaciones. Al tocar **Permitir**, sale "Listo. Te llegarán aquí." y queda encendido.
- [ ] **14.23** Cierra la app o bloquea el celular. La otra persona agrega un gasto. **Debe pasar:** en unos segundos llega la notificación con el ícono de la app, "(nombre) agregó «(concepto)»" y el monto con el Plan.
- [ ] **14.24** Toca la notificación. **Debe pasar:** abre el Plan con ese gasto abierto.
- [ ] **14.25** La otra persona te toca **Recordar** (14.12 al revés). **Debe pasar:** llega "(nombre) te recuerda lo que debes", y al tocarla abre **Saldos**.
- [ ] **14.26** En **Como notificación** apaga **Gastos nuevos**. La otra persona agrega un gasto. **Debe pasar:** no llega notificación, pero sí sale en Avisos.
- [ ] **14.27** Apaga "Avisos en este dispositivo". **Debe pasar:** sale "Ya no te llegarán aquí." y el siguiente gasto ya no llega como notificación.
- [ ] **14.28** Enciéndelo, y en Chrome bloquea las notificaciones del sitio (candado junto a la dirección → **Permisos** → **Notificaciones** → **Bloquear**). Vuelve a Ajustes. **Debe pasar:** ya no hay interruptor: explica que las bloqueaste y cómo permitirlas.
- [ ] **14.29** Con las notificaciones permitidas otra vez y encendidas, cierra sesión **En este dispositivo** y vuelve a entrar. **Debe pasar:** "Avisos en este dispositivo" está apagado: al salir se apagan.
- [ ] **14.30** Enciéndelas en el celular y en la computadora. Cierra sesión **En todos mis dispositivos**. La otra persona agrega un gasto. **Debe pasar:** no llega notificación a ninguno de los dos.
- [ ] **14.31** En un iPhone, abre Ajustes en Safari. **Debe pasar:** "Avisos en este dispositivo" explica que en iPhone y iPad solo se activan si abres Ya Quedamos desde su ícono, y **Cómo agregar el ícono** abre los pasos. Luego abre Ya Quedamos **desde su ícono**, entra a Ajustes y activa los avisos. **Debe pasar:** ahí sí sale el interruptor, y el iPhone pide permiso al tocarlo. Si el ícono abre la página dentro del navegador, bórralo y agrégalo otra vez con esos pasos. Hace falta iOS 16.4 o más nuevo.

## 15. Panel de la plataforma

Solo para ti, como autor de la app: ves cuánto se usa la IA, cuánto cuesta y si algo falla, y puedes apagar la lectura de tickets para todos. Nadie más lo ve. Los números son solo conteos: el panel nunca dice quién es nadie.

**Darte de alta como autor (una sola vez).** Primero entra a la app al menos una vez (sección 2): si tu cuenta no existe, no hay a quién dar de alta. Repetirlo no cambia nada.

- [ ] **15.1** En el panel de Supabase abre `ya-quedamos-dev` → **SQL Editor** → **New query**. Pega esto, cambia `TU_CORREO` por el correo con el que entras a la app y toca **Run**:

  ```sql
  insert into private.platform_admins (user_id)
  select id from auth.users where lower(email) = lower('TU_CORREO')
  on conflict do nothing;
  ```

  **Debe pasar:** dice "Success. No rows returned". Si luego no ves el panel en 15.2, casi siempre es que el correo no es el mismo con el que entraste: corrígelo y vuelve a tocar **Run**.

**Entrar al panel**

- [ ] **15.2** Abre **Ajustes** y baja. **Debe pasar:** antes de **Cuenta** hay una sección **Plataforma** con la fila **Panel de la plataforma** ("Uso de la IA, alertas y límites").
- [ ] **15.3** Tócala. **Debe pasar:** arriba dice "Panel de la plataforma", con una flecha que regresa a Ajustes. Debajo: **Alertas**, **Lectura de tickets**, **Uso de la IA**, **Personas y Planes**, **Avisos push**, **Espacio** y **Tarea diaria**. Hasta abajo, "Actualizado hoy a las (hora)." y el botón **Actualizar**.
- [ ] **15.4** En **Alertas**. **Debe pasar:** "Todo en orden. No hay alertas abiertas."
- [ ] **15.5** En **Lectura de tickets**. **Debe pasar:** el interruptor "Lectura de tickets con IA" encendido, con "Encendida: cualquiera con cuenta puede escanear tickets.", y la fila **Límites** con "30 por persona al mes · 100 al día".
- [ ] **15.6** En **Uso de la IA**. **Debe pasar:** cuatro tarjetas (**Hoy**, **Este mes**, **Neuronas del mes**, que es como Cloudflare mide la IA, y **Tokens del mes**), la gráfica de los últimos 30 días (o "Nadie ha escaneado tickets en los últimos 30 días.") y **Errores este mes** con cuatro renglones.
- [ ] **15.7** Con la llave de la sección 11 puesta, escanea un ticket, vuelve al panel y toca **Actualizar**. **Debe pasar:** **Hoy** sube en 1 y aparece la columna de hoy. **Ver como tabla** muestra los días con tickets.
- [ ] **15.8** En **Personas y Planes** y **Avisos push**. **Debe pasar:** solo números (cuentas, personas activas, Planes abiertos y archivados, dispositivos y push enviados). Ningún nombre ni correo.
- [ ] **15.9** En **Tarea diaria**, al día siguiente de poner la llave de Supabase (11.2). **Debe pasar:** "La última vez fue hoy a las 6:00 a.m." y lo que hizo: gastos recurrentes, fotos y avisos que borró, y push que mandó. Sin esa llave, o antes de su primera vuelta, dice "Todavía no ha corrido."
- [ ] **15.9b** En **Espacio**. **Debe pasar:** dos tarjetas, **Base de datos** (de 500 MB) y **Fotos** (de 1 GB), con cuánto ocupan, el porcentaje y una barra. Hoy casi vacías: la base pesa unos 13 MB. Si un día llegan al 80 %, te llega un correo y sale la alerta en el panel.

**Para cualquier otra persona.** Necesitas a la otra persona.

- [ ] **15.10** La otra persona abre **Ajustes**. **Debe pasar:** no tiene la sección **Plataforma**.
- [ ] **15.11** Escribe en su navegador la dirección de la app con `/admin` al final. **Debe pasar:** ve "Esta página no existe", igual que con cualquier dirección inventada.

**Los controles.** Cambian la app para todos: al terminar, déjalos como estaban.

- [ ] **15.12** Apaga **Lectura de tickets con IA**. **Debe pasar:** sale "Lectura de tickets apagada" y abajo dice "Apagada: nadie puede escanear; los gastos se anotan a mano."
- [ ] **15.13** En un Plan toca **Escanear**. **Debe pasar:** "Por ahora no podemos leer tickets. Anota el gasto a mano: lo puedes guardar con la foto."
- [ ] **15.14** Vuelve al panel y enciéndelo. **Debe pasar:** "Lectura de tickets encendida", y **Escanear** vuelve a decir cuántos tickets te quedan.
- [ ] **15.15** Toca **Límites**. **Debe pasar:** se abre "Límites de la lectura" con **Tickets por persona al mes** (30) y **Lecturas de todos al día** (100). Abajo del segundo dice cuánto costaría el peor mes con el máximo.
- [ ] **15.16** Escribe `101` en el primero y toca **Guardar**. **Debe pasar:** "Escribe un número entero de 0 a 100." y no se guarda.
- [ ] **15.17** Escribe `31` y toca **Guardar**. **Debe pasar:** "Límites guardados" y la fila dice "31 por persona al mes · 100 al día". En **Escanear**, "Te quedan (número) de 31 tickets este mes." Regrésalo a `30`.

**El correo de alertas (una sola vez).** Cuando se acaba el cupo gratis de la IA o su modelo deja de servir, la app pausa la lectura una hora, abre una alerta en el panel y te manda un correo, como mucho uno al día. Mientras no tengamos dominio propio, Resend solo puede mandarlo al correo de **tu cuenta de Resend**: debe ser el mismo con el que entras a la app. Nunca pegues la llave en el chat.

- [ ] **15.18** Entra a https://resend.com/api-keys y toca **Create API Key**. Nombre: `ya-quedamos-dev`; permiso: **Sending access**. **Debe pasar:** te muestra la llave una sola vez. Guárdala en tu bloc de notas.
- [ ] **15.19** En el panel de Cloudflare abre **Workers → ya-quedamos-dev → Settings → Variables and Secrets** y agrega una de tipo **Secret**: `RESEND_API_KEY`, con la llave. Toca **Deploy**. **Debe pasar:** sale en la lista con su valor oculto.

**Probar una alerta de verdad** (opcional; necesita la llave de la sección 11 y la de Resend)

- [ ] **15.20** En Cloudflare, en **Workers → ya-quedamos-dev → Settings → Variables and Secrets**, agrega una de tipo **Text**: `RECEIPT_MODEL`, con el valor `@cf/modelo-de-prueba`. Toca **Deploy**. Escanea un ticket. **Debe pasar:** "Por ahora no podemos leer tickets…".
- [ ] **15.21** Abre el panel. **Debe pasar:** en **Alertas**, "El modelo de la IA no funciona", qué revisar, cuándo pasó y "Te mandamos un correo." En **Lectura de tickets**, "En pausa hasta hoy a las (una hora después)…" con el botón **Reanudar ahora**.
- [ ] **15.22** Revisa tu correo (y la carpeta de spam). **Debe pasar:** llegó "Ya Quedamos: el modelo de la IA no funciona", con qué pasó, qué hizo la app, qué revisar y el link al panel, que lo abre.
- [ ] **15.23** Escanea otra vez. **Debe pasar:** no se lee (está en pausa) y no llega un segundo correo.
- [ ] **15.24** En Cloudflare borra la variable `RECEIPT_MODEL` y toca **Deploy**. En el panel toca **Reanudar ahora**. **Debe pasar:** "Listo. El siguiente ticket vuelve a probar." y el siguiente ticket se lee.
- [ ] **15.25** Toca **Ya lo resolví** en la alerta. **Debe pasar:** "Alerta cerrada" y **Alertas** vuelve a "Todo en orden".

## 16. Página principal, privacidad e instalar la app

Lo que ve alguien que todavía no tiene cuenta. No hace falta entrar, salvo donde lo dice.

**La página**

- [ ] **16.1** Abre la dirección en tu celular y baja despacio hasta el final. **Debe pasar:** en este orden: la portada, "Así funciona", cinco funciones, cada una en su hoja de color, "¿Con quién compartes gastos?", lo que cuidamos, diez preguntas, "Empieza por el nombre" y el nombre de la app a todo lo ancho. Nada se corta ni se encima.
- [ ] **16.2** Fíjate en las pantallas dentro de los celulares. **Debe pasar:** son de la app real, con personas inventadas (Ana, Luis, Sofía y Diego).
- [ ] **16.3** Cambia tu celular entre tema claro y oscuro y recarga. **Debe pasar:** la página y las pantallas dentro de los celulares cambian juntas.
- [ ] **16.4** En el ticket "Viaje a la playa" toca **Ya pagó** en los tres renglones. **Debe pasar:** el ticket se va poniendo contento, el monto de abajo baja de $3,500.00 hasta cero y al final dice "¡Ya quedaron!" y "Nadie le debe nada a nadie."
- [ ] **16.5** Toca otra vez uno de esos botones. **Debe pasar:** el pago regresa y vuelve a decir "Falta 1 pago".
- [ ] **16.6** En "El pago lo confirma quien lo recibe" mira el video. **Debe pasar:** se repite solo, sin sonido, y su botón lo pausa y lo sigue.
- [ ] **16.7** En "¿Con quién compartes gastos?" toca **Viajes**, **Roomies**, **Parejas** y **Fiestas**. **Debe pasar:** cambian el texto y la pantalla.
- [ ] **16.8** Abajo, toca **Código en GitHub**. **Debe pasar:** abre el repositorio del proyecto.
- [ ] **16.9** Lee la página con calma, como si no conocieras la app. **Debe pasar:** todo lo que promete es verdad y suena a ti. Si una frase no te gusta, anótala y la cambio.

**Del nombre al primer Plan**

- [ ] **16.10** Con la sesión cerrada, escribe un nombre en "Nombre del Plan" y toca **Crear mi primer Plan**. **Debe pasar:** te pide crear tu cuenta o entrar y, al entrar, "Nuevo Plan" ya tiene ese nombre escrito.
- [ ] **16.11** Con tu sesión abierta, toca **Entrar** arriba a la derecha. **Debe pasar:** abre tus Planes sin pedirte nada.

**Privacidad y términos**

- [ ] **16.12** Abre **Aviso de privacidad** al final de la página. **Debe pasar:** arriba un resumen "En corto" y luego el aviso completo. Mientras falten tus datos (16.15), una nota dice que la app todavía está en pruebas.
- [ ] **16.13** Abre **Términos**. **Debe pasar:** dicen que la app no es un banco, que la inteligencia artificial se puede equivocar y qué te toca a ti.
- [ ] **16.14** Busca los dos links en `/entrar` y en **Ajustes → Acerca de Ya Quedamos**. **Debe pasar:** están y abren las mismas páginas.

**Tus datos de contacto (una sola vez, antes de abrir la app al público).** La ley pide que el aviso diga a dónde escribirte y tu domicilio. Los dos quedan **a la vista de cualquiera**: conviene un correo solo para esto y un domicilio que no te moleste publicar. No hace falta para seguir probando.

- [ ] **16.15** Entra a https://github.com/Rurbis/ya-quedamos/settings/environments, abre **dev** y, en **Environment variables**, toca **Add environment variable** para crear dos: `NEXT_PUBLIC_CONTACT_EMAIL`, con el correo, y `NEXT_PUBLIC_LEGAL_ADDRESS`, con el domicilio. **Debe pasar:** salen en la lista. Para publicarlas toca **Actions → Deploy → Run workflow**, con `main` y `dev`: entonces la nota de "en pruebas" desaparece y el aviso los muestra.
- [ ] **16.16** Pide a alguien con conocimiento legal que lea `/privacidad` y `/terminos`. **Debe pasar:** te dice qué cambiar, o que están bien.

**Compartir el link**

- [ ] **16.17** Mándate la dirección por WhatsApp. **Debe pasar:** sale una imagen violeta con el ticket y "Cuentas claras, amistades largas", y abajo el título y una descripción. La primera vez puede tardar unos segundos.
- [ ] **16.18** Manda el link de invitación de un Plan. **Debe pasar:** dice "Te invitaron a un Plan · Ya Quedamos", con la misma imagen y sin el nombre del Plan ni montos.

**Instalar en Android** (con Chrome)

- [ ] **16.19** Abre la página, úsala medio minuto y baja al final. **Debe pasar:** abajo del formulario sale **Instalar la app**. También está en **Ajustes → Acerca de Ya Quedamos**.
- [ ] **16.20** Tócalo y acepta. **Debe pasar:** aparece el ícono violeta con el ticket en tu pantalla de inicio, sin orillas blancas, y el botón desaparece de la página.
- [ ] **16.21** Abre la app desde el ícono. **Debe pasar:** abre en tus Planes, a pantalla completa y sin la barra del navegador. Deja el dedo sobre el ícono: sale **Nuevo Plan**.

**Instalar en iPhone** (con Safari)

- [ ] **16.22** Baja al final de la página y toca **Instalar la app**. **Debe pasar:** se abre una hoja con tres pasos: "Toca Compartir", "Elige «Agregar a Inicio»" y "Toca «Agregar»". Síguelos. Si un nombre no es igual en tu iPhone, anótalo.
- [ ] **16.23** Abre la app desde el ícono. **Debe pasar:** a pantalla completa y sin la barra de Safari. La primera vez te pide entrar, aunque ya hubieras entrado en Safari: el iPhone guarda aparte la sesión de cada app.
- [ ] **16.24** Dentro de la app instalada, escanea un ticket. **Debe pasar:** la cámara abre y regresa con la foto.
- [ ] **16.25** En **Ajustes**, dentro de la app instalada. **Debe pasar:** ya no sale **Instalar la app**, y **Avisos en este dispositivo** se puede encender.

**En la computadora**

- [ ] **16.26** Abre la dirección en Chrome o Edge. **Debe pasar:** arriba están los links a cada sección y te llevan a su lugar; el celular queda a un lado del título. Al bajar por las funciones, cada hoja de color tapa a la anterior y deja ver su nombre.
- [ ] **16.27** Con la ventana angosta y luego muy ancha. **Debe pasar:** todo se acomoda sin cortarse.

## 17. Respaldos, topes y abrir la app a todos

Tiene tres partes. Las dos primeras se hacen ya. La tercera espera a que tengas un dominio.

**Encender el respaldo semanal (una sola vez, unos 10 minutos).** El plan gratis de Supabase no guarda copias: sin esto, si algo se borra, no hay forma de recuperarlo. Cada domingo se hace una copia cifrada, se guarda 90 días en un repositorio privado tuyo y se recupera en una base vacía para comprobar que sirve. Todo está listo; faltan dos secretos que solo puedes poner tú. Nunca los pegues en el chat.

- [ ] **17.1** Entra a https://supabase.com/dashboard/account/tokens y toca **Generate new token**. Llénalo así:
  - **Name:** `ya-quedamos-dev-respaldo`.
  - **Expires in:** **Never**. Si vence, los respaldos se detienen.
  - **Resource access:** **Project**; elige tu organización y el proyecto `ya-quedamos-dev`. Solo ese.
  - **Permissions:** **Project → Project settings** en **Read only**; **Database → Database** en **Read and write**; **Database → Connection pooling** en **Read only**. Todo lo demás, sin permiso.

  Toca **Review access** y confirma. **Debe pasar:** te muestra el token una sola vez. Guárdalo en tu bloc de notas. En la lista ya hay otro que empieza con `cli_`: es el de esta computadora, no lo borres. Si algún día crees que alguien vio el tuyo, bórralo en esa misma lista y haz otro.
- [ ] **17.2** Inventa una frase de 20 caracteres o más, que no uses en ningún otro lado, y guárdala en tu gestor de contraseñas **y** en otro lugar seguro. **Sin esa frase nadie puede abrir los respaldos, ni yo.**
- [ ] **17.3** Entra a https://github.com/Rurbis/ya-quedamos-respaldos/settings/secrets/actions y toca **New repository secret** dos veces: `BACKUP_PASSPHRASE`, con la frase, y `SUPABASE_ACCESS_TOKEN`, con el token. **Debe pasar:** salen los dos en la lista, sin mostrar su valor.
- [ ] **17.4** En el mismo repositorio abre **Actions → Respaldo semanal → Run workflow** y toca el botón verde. **Debe pasar:** en unos cuatro minutos queda en verde. Ábrelo: abajo, en **Artifacts**, hay un archivo `respaldo-` con la fecha, y ya no dice "El respaldo todavía no está encendido".
- [ ] **17.5** El lunes siguiente entra otra vez a **Actions**. **Debe pasar:** hay una corrida nueva del domingo, en verde. Si un domingo falla, GitHub te manda un correo.

**Que los cambios de la base de datos se apliquen solos** (opcional). Hoy los aplico yo desde esta computadora.

- [ ] **17.6** Entra a https://github.com/Rurbis/ya-quedamos/settings/environments, abre **dev** y, en **Environment secrets**, toca **Add environment secret**: `SUPABASE_ACCESS_TOKEN`, con el mismo token de 17.1. **Debe pasar:** sale en la lista. En la siguiente publicación (**Actions → Deploy**) ya no aparece el aviso "Without SUPABASE_ACCESS_TOKEN…".

**Los topes contra abusos.** Necesitas a la otra persona y un link de invitación de un Plan donde no esté.

- [ ] **17.7** La otra persona abre el link, toca **Solicitar unirme** y cancela su solicitud. Que lo haga tres veces, y luego lo pida una cuarta. **Debe pasar:** la cuarta no se manda: "Pediste entrar y cancelaste varias veces hoy. Vuelve a pedirlo mañana, o dile a quien te invitó." En tu campanita hay como mucho tres avisos de ella.
- [ ] **17.8** Usa la app normal durante tus pruebas. **Debe pasar:** nunca te topas con "Hiciste muchos cambios hoy en este Plan" (son 500 al día) ni con "Hoy ya leíste muchos tickets" (son 20 al día). Si te salen sin buscarlos, anótalo.

### Abrir la app a todos (cuando tengas un dominio)

Mientras no haya dominio no hay nada que hacer aquí. El día que lo compres, avísame antes de empezar: lo que dice **(yo)** lo hago yo, y te acompaño en lo que dice **(tú)**. Lo único que cuesta es el dominio; lo demás sigue en planes gratis. Los detalles de cada ajuste están en [produccion.md](produccion.md).

- [ ] **17.9 (tú)** Compra el dominio en https://dash.cloudflare.com, en **Domain Registration → Register Domains**, con la misma cuenta donde está el Worker. Uno `.com` cuesta alrededor de 10 USD al año. **Debe pasar:** sale en tu lista de dominios como **Active**.
- [ ] **17.10 (yo)** Creo el segundo proyecto de Supabase, `ya-quedamos`, para que los datos de verdad no se mezclen con los de prueba. **(tú)** pones su contraseña cuando la pida y la guardas. **Debe pasar:** hay dos proyectos en tu organización, que es el máximo del plan gratis.
- [ ] **17.11 (yo)** Creo en Cloudflare el Turnstile del dominio nuevo. **(tú)** copias su **Secret Key** en Supabase, en **Authentication → Attack Protection**, como la primera vez.
- [ ] **17.12 (yo)** Doy de alta el dominio en https://resend.com/domains y pongo sus registros en Cloudflare. **(tú)** creas una llave con permiso **Sending access** y la pegas en Supabase, en **Authentication → Emails → SMTP Settings**. **Debe pasar:** el dominio sale como **Verified**.
- [ ] **17.13 (yo)** En Google Cloud agrego la dirección del proyecto nuevo al cliente de acceso. **(tú)** pones el ID y el secreto del cliente en Supabase, en **Authentication → Providers → Google**.
- [ ] **17.14 (yo)** Pongo en Supabase los ajustes de acceso y las plantillas de correo, iguales a los de hoy.
- [ ] **17.15 (tú)** Genera otras llaves para las notificaciones con `npm.cmd run vapid`, como en 14.17. Las de desarrollo no se reutilizan.
- [ ] **17.16 (tú)** Haz otro token de Supabase como en 17.1, pero del proyecto `ya-quedamos`. Ponlo en https://github.com/Rurbis/ya-quedamos/settings/environments, dentro de **production**, en **Environment secrets**, con el nombre `SUPABASE_ACCESS_TOKEN`.
- [ ] **17.17 (yo)** Pongo ahí mismo, en **Environment variables**, las direcciones y llaves públicas. **(tú)** me dices qué correo y qué domicilio van en el aviso de privacidad (16.15): sin ellos la app se niega a publicarse.
- [ ] **17.18 (tú)** En https://dash.cloudflare.com/profile/api-tokens abre el token que usa GitHub, toca **Edit** y agrégale **Zone → Workers Routes → Edit**, solo para el dominio nuevo. **Debe pasar:** se guarda sin cambiar el token.
- [ ] **17.19 (yo)** Publico con **Actions → Deploy → Run workflow**, eligiendo **production**. **Debe pasar:** termina en verde y tu dominio abre la página principal.
- [ ] **17.20 (tú)** En Cloudflare abre **Workers → ya-quedamos → Settings → Variables and Secrets** y agrega tres de tipo **Secret**: `SUPABASE_SECRET_KEY` (la del proyecto nuevo), `VAPID_PRIVATE_KEY` (la de 17.15) y `RESEND_API_KEY`. Toca **Deploy**. **Debe pasar:** salen las tres, con su valor oculto.
- [ ] **17.21 (yo)** Pongo el tope de visitas: en Cloudflare, dentro del dominio, **Security → Security rules → Create rule → Rate limiting rules**, con la expresión `not starts_with(http.request.uri.path, "/_next/static/")`, 100 peticiones cada 10 segundos por IP y **Block** durante 10 segundos. Así nadie puede gastarse solo las visitas gratis del día.
- [ ] **17.22 (tú)** Entra a la app nueva y date de alta como autor con el paso 15.1, ahora en el proyecto `ya-quedamos`. **Debe pasar:** **Ajustes** muestra **Panel de la plataforma**.
- [ ] **17.23 (yo)** Cambio el respaldo semanal al proyecto nuevo. **(tú)** pones en el repositorio privado el token de 17.16 en lugar del anterior, y repites 17.4.
- [ ] **17.24 (tú)** Antes de invitar a nadie, repite en el dominio nuevo, con otra persona que nunca haya entrado: las secciones 1 a 5, 7 a 11 y 14, y los pasos 16.17 a 16.25. **Debe pasar:** todo igual que en la versión de prueba. Fíjate en los correos: llegan desde tu dominio, a cualquier dirección y no a spam.
- [ ] **17.25 (tú)** Con todo eso bien, y con la revisión legal de 16.16, publica la pantalla de Google: en https://console.cloud.google.com/auth/audience toca **Publish app**. **Debe pasar:** el estado dice **In production**. Desde ese momento cualquiera puede crear su cuenta.

## 18. Amigos

"Tú" y "la otra persona" usan cada quien su cuenta, en su celular. Para empezar, que compartan un Plan (como en la sección 8). Aquí le decimos Luis a la otra persona.

**Agregarse**

- [ ] **18.1** Toca **Amigos** en la barra de abajo. **Debe pasar:** se abre "Amigos" y, si todavía no tienes, dice "Aquí van tus amigos".
- [ ] **18.2** Abre el Plan que comparten y sus ajustes, y en "Miembros" toca a Luis. **Debe pasar:** se abre su perfil con su foto, los Planes que comparten y **Agregar a mis amigos**. No ves su correo ni cuánto debe. Si eres admin, ahí siguen **Hacer admin** y **Sacar del Plan**.
- [ ] **18.3** Toca **Agregar a mis amigos**. **Debe pasar:** dice "Solicitud enviada" y el botón cambia a **Cancelar solicitud**.
- [ ] **18.4** Mira el celular de Luis. **Debe pasar:** en **Avisos** salió "(tu nombre) te mandó una solicitud de amistad". Al tocarlo llega a **Amigos**, y ahí estás tú con **Aceptar** e **Ignorar**.
- [ ] **18.5** Que toque **Aceptar**. **Debe pasar:** en los dos celulares, sin recargar, aparecen en "Tus amigos" con "Son amigos desde hoy", y a ti te llega un aviso.
- [ ] **18.6** Toca a Luis en tu lista de amigos. **Debe pasar:** sale su perfil. En "Planes que comparten", toca uno: te lleva a ese Plan.

**Desde tus Planes**

- [ ] **18.25** Abre un Plan con alguien que todavía no sea tu amigo y toca su círculo, debajo del saldo. **Debe pasar:** se abre su perfil con **Agregar a mis amigos**. También funciona en un Plan de **Ya quedaron** y en uno **Archivado**. Tu propio círculo no se toca.
- [ ] **18.26** Toca el círculo punteado de alguien sin cuenta. **Debe pasar:** dice que está en el Plan sin cuenta y cómo puede entrar. Si eres admin, ahí mismo le cambias el nombre o le sacas del Plan.
- [ ] **18.27** En **Amigos** toca **Agregar**. **Debe pasar:** arriba, en "Personas de tus Planes", sale la gente de tus Planes que todavía no es tu amiga, con el Plan de donde la conoces. Si son más de cuatro, **Ver a las (cuántas) personas** enseña a todas (hasta 50) en una lista que se desliza por dentro: tu código QR y tu link siguen justo debajo.
- [ ] **18.28** Toca **Agregar** junto a alguien. **Debe pasar:** dice "Solicitud enviada" con **Cancelar**, y a esa persona, en **Amigos** de la barra de abajo, le sale un 1.

**Tu link y tu código QR**

- [ ] **18.7** Primero quita a Luis: en su perfil, **Quitar de mis amigos** y confirma. **Debe pasar:** desaparece de los dos celulares, y a él no le llega ningún aviso. Los Planes que comparten siguen igual.
- [ ] **18.8** En **Amigos** toca **Agregar amigos**. **Debe pasar:** arriba salen personas de tus Planes y, debajo, tu código QR, tu nombre y tu link, con **Mandar por WhatsApp**, **Copiar** y **Compartir**.
- [ ] **18.9** Que Luis lea el código con la **cámara** de su celular. **Debe pasar:** se abre Ya Quedamos con "Agrega a (tu nombre)". Al tocar **Agregar a mis amigos** dice "Solicitud enviada".
- [ ] **18.10** Acéptalo en tu celular. **Debe pasar:** su pantalla cambia sola a "Ya son amigos".
- [ ] **18.11** Abre tú tu propio link. **Debe pasar:** dice "Este es tu link".
- [ ] **18.12** En **Amigos** toca **Agregar** y **Cambiar mi link**, y confirma. **Debe pasar:** el link y el código cambian. El de antes ahora dice "Este link no sirve", y Luis sigue siendo tu amigo.
- [ ] **18.13** Manda tu link nuevo a alguien sin cuenta y que lo abra. **Debe pasar:** ve "Te mandaron un link de amistad". Al crear su cuenta regresa sola a "Agrega a (tu nombre)".

**Invitar a un Plan sin mandar link**

- [ ] **18.14** Crea un Plan nuevo y toca **Invitar**. **Debe pasar:** hay tres caminos: **Invitar a tus amigos**, **Crear un link** y **Agregar a alguien sin cuenta**. En cualquiera, **Otras formas de invitar** te regresa.
- [ ] **18.15** Toca **Invitar a tus amigos** y luego **Invitar** junto a Luis. **Debe pasar:** dice "Invitación enviada", con **Cancelar**. Si compartes otros Planes con gente que no es tu amiga, sale abajo, en "De tus otros Planes".
- [ ] **18.16** Mira el celular de Luis, en **Planes**. **Debe pasar:** arriba, sin recargar, dice "(tu nombre) te invitó a (tu Plan)". Que lo toque: ve quién lo invita, qué Plan es, **Unirme** y **No, gracias**. También le llegó en **Avisos**.
- [ ] **18.17** Que toque **Unirme**. **Debe pasar:** entra directo al Plan, sin esperar a que lo aceptes. A ti te llega el aviso, y en **Actividad** dice quién lo invitó.
- [ ] **18.18** Crea otro Plan, agrega a "Tío Juan" sin cuenta e invita a Luis. **Debe pasar:** antes de mandarla te pregunta "¿Luis es alguien que ya agregaste?". Elige **Sí, es Tío Juan** y manda la invitación.
- [ ] **18.19** Que Luis la abra. **Debe pasar:** le dice que se queda con el lugar de Tío Juan. Al unirse, en "Miembros" ya no está Tío Juan, sino él, y el número de miembros no cambió.
- [ ] **18.20** Invítalo a un tercer Plan y que toque **No, gracias**. **Debe pasar:** la invitación se va y a ti no te llega aviso. En **Invitar a tus amigos** dice "Dijo que no hace poco", sin botón: se le puede volver a invitar en 7 días.
- [ ] **18.21** Invítalo a otro Plan y, antes de que conteste, toca **Cancelar**. **Debe pasar:** la invitación desaparece también de su celular.
- [ ] **18.22** En un Plan donde Luis **no** sea admin, que abra el Plan y sus ajustes. **Debe pasar:** no ve **Invitar**, pero sí puede tocar a los demás y ver su perfil.

**No recibir nada**

- [ ] **18.23** En **Amigos**, apaga **Recibir solicitudes de amistad**. **Debe pasar:** tu link dice "Este link no sirve" a quien lo abra. Enciéndelo otra vez: el mismo link vuelve a servir.
- [ ] **18.24** En el perfil de Luis toca **Bloquear** y confirma. **Debe pasar:** deja de ser tu amigo y sale abajo, en "Personas que bloqueaste". Si te manda una solicitud o una invitación, no te llega, y a él no se le dice. El Plan que comparten sigue igual. Al final, toca **Desbloquear**.

## A. Cómo se ve

- [ ] **A.1** Repite un vistazo de Entrar, Ajustes, el Plan de ejemplo y el Panel de la plataforma en tema **Claro** y en **Oscuro**. **Debe pasar:** nada se encima, nada se corta y todo se lee.
- [ ] **A.2** En los ajustes de tu celular pon la letra al máximo y abre las mismas pantallas. **Debe pasar:** la letra crece y nada queda cortado.
- [ ] **A.3** Gira el celular. **Debe pasar:** la pantalla se acomoda.
- [ ] **A.4** Escribe en un campo. **Debe pasar:** el teclado no tapa lo que escribes.

## B. En la computadora

- [ ] **B.1** Abre `/entrar`. **Debe pasar:** la tarjeta queda al centro de la ventana.
- [ ] **B.2** Entra y mira Ajustes. **Debe pasar:** la barra de abajo ahora está a la izquierda y el contenido al centro.
- [ ] **B.3** Recorre la pantalla solo con la tecla **Tab**. **Debe pasar:** siempre se nota en qué botón estás, y **Enter** lo activa.
- [ ] **B.4** Abre `/diseno`. **Debe pasar:** el catálogo con todas las piezas. Toca las que quieras; en "Capas" y "Celebración" se abren hojas y avisos.

## C. Planes de ejemplo

Son datos inventados para ver cómo se sentirá la app. No se guardan: al recargar vuelven a empezar. Abre `/diseno/planes`.

- [ ] **C.1** Al abrir. **Debe pasar:** la entrada violeta con el ticket, que se quita sola o al tocarla.
- [ ] **C.2** Toca el botón **+** y luego **Escanear ticket**. **Debe pasar:** un aviso de que ahí se abrirá la cámara.
- [ ] **C.3** Toca **+**, **Agregar gasto** y **Guardar gasto** sin escribir nada. **Debe pasar:** te pide el monto.
- [ ] **C.4** Escribe 60.50, elige una categoría y guarda. **Debe pasar:** se abre el Plan "Viaje a la playa" con tu gasto en la lista.
- [ ] **C.5** Regresa y toca la tarjeta **Viaje a la playa**. **Debe pasar:** la tarjeta de color se convierte en el ticket del Plan.
- [ ] **C.6** Dentro del Plan toca **Escanear**, **Invitar**, **Gráficas**, **Actividad** y los tres puntos de arriba. **Debe pasar:** cada uno explica qué hará.
- [ ] **C.7** Toca la pestaña **Saldos** y regresa a **Gastos**. **Debe pasar:** cambia la lista sin saltos.
- [ ] **C.8** Toca **Agregar gasto**, escribe 180 y guarda. **Debe pasar:** el saldo de arriba gira hasta el número nuevo.
- [ ] **C.9** Toca **Confirmar** en el pago de Luis, luego **Registrar pago** y elige a Sofía. Si falta alguien más, repite. **Debe pasar:** cuando nadie debe nada sale la fiesta "¡Ya quedaron!" con confeti. **Listo** la cierra.
- [ ] **C.10** Toca **Empezar de nuevo**. **Debe pasar:** el Plan vuelve al principio.

## D. Contra reloj y en la vida real

Son las metas del proyecto. Para las dos primeras usa un cronómetro.

- [ ] **D.1** Pide a alguien que nunca haya visto la app que entre con Google, cree un Plan, te mande la invitación por WhatsApp, te acepte y anote un gasto. No le ayudes. **Debe pasar:** lo logra en menos de 2 minutos. Anota dónde se detuvo a pensar: ahí es donde hay que mejorar.
- [ ] **D.2** Toma el tiempo desde que tocas **Agregar gasto** hasta que se guarda, con monto, concepto y todos por partes iguales. **Debe pasar:** menos de 30 segundos en el celular.
- [ ] **D.3** Usa la app en una salida o una compra de verdad con dos o tres personas. **Debe pasar:** al final todos están de acuerdo con lo que dice **Saldos**. Haz la cuenta aparte una vez: debe dar lo mismo, al centavo.
- [ ] **D.4** Deja la app abierta en tu Plan toda la noche, sin cerrarla. Al día siguiente vuelve a ella y toca **Agregar gasto**. **Debe pasar:** la fecha es la de hoy, no la de ayer. Ciérralo sin guardar.
- [ ] **D.5** Esta es para cuando me pidas algún cambio. Antes de que yo lo publique, deja la app abierta en tu Plan. Cuando te diga que ya está publicado, regresa a la app y, sin recargar, toca **Gráficas**, **Actividad** y **Ajustes**. **Debe pasar:** todas se abren. Si alguna parpadea y se recarga sola, está bien: así toma la versión nueva.

## Z. Eliminar la cuenta (al final)

Antes de borrarla, deja al menos un Plan creado.

- [ ] **Z.1** En Ajustes toca **Eliminar mi cuenta**. **Debe pasar:** si entraste hace más de 15 minutos, primero te pide **Volver a entrar** y después te regresa a Ajustes.
- [ ] **Z.2** Con una entrada reciente, toca **Eliminar mi cuenta** sin escribir nada. **Debe pasar:** te pide escribir ELIMINAR y no borra nada.
- [ ] **Z.3** Escribe `ELIMINAR` y confirma. **Debe pasar:** vuelves a la pantalla de entrar y sale "Tu cuenta se eliminó".
- [ ] **Z.4** Crea la cuenta otra vez, ahora con tu correo: toca **Crear cuenta**, escríbelo y usa el código que te llega. Solo funciona con el correo de tu cuenta de Resend, porque sin dominio Resend no le manda a nadie más; si no llega, entra con Google. **Debe pasar:** eres una persona nueva: sale la bienvenida, sin tu nombre anterior ni tu foto. Si te faltaba la sección 3, pruébala aquí. Para volver a ver tu panel de autor, repite 15.1.
- [ ] **Z.5** Toca **Planes**. **Debe pasar:** no hay ninguno: los Planes donde solo tú tenías cuenta se borraron con ella.

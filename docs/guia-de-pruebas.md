# Guía de pruebas

Todo lo que hay que probar a mano en Ya Quedamos, paso a paso. No hace falta saber programar: sigue cada paso, compara con **Debe pasar** y marca la casilla.

- **Dónde:** https://ya-quedamos-dev.rurbis.workers.dev, en tu celular. Al final hay una parte para la computadora.
- **Cuánto toma:** unos 40 minutos. Puedes hacerla por partes; cada sección se prueba sola.
- **Última actualización:** 19 de diciembre de 2026, módulo `identity`.

**Si algo no sale como dice aquí**, anota el número del punto (por ejemplo, "3.4"), qué viste y en qué celular, y toma una captura. Con eso basta.

## Antes de empezar

- La versión de desarrollo está **cerrada**: solo entran los correos agregados a la lista de prueba.
- Ten a la mano una foto cualquiera en el celular.
- Para la sección 5 necesitas dos dispositivos, por ejemplo tu celular y tu computadora.
- La sección 7 borra tu cuenta. Déjala para el final: después puedes volver a crearla.

## 1. Página principal

- [ ] **1.1** Abre la dirección. **Debe pasar:** fondo violeta, el ticket animado, el nombre "Ya Quedamos" con mayúsculas y "En construcción.".

## 2. Entrar con Google

- [ ] **2.1** Escribe la dirección y agrega `/ajustes` al final. **Debe pasar:** como no has entrado, te manda a "Entra o crea tu cuenta".
- [ ] **2.2** Toca **Continuar con Google** y, cuando Google pregunte qué cuenta usar, cancela o regresa. **Debe pasar:** vuelves a la app y puedes intentarlo otra vez. Si Google te regresa con un aviso, dice "No pudiste entrar con Google" y el botón **Volver a intentar** te lleva a la pantalla de entrar.
- [ ] **2.3** Toca **Continuar con Google** y elige tu cuenta. **Debe pasar:** ves "Entrando…" un momento y luego "¿Cómo te dicen tus amigos?", con tu nombre de Google ya escrito. (Google menciona "supabase.co" en su pantalla: es normal hasta tener dominio.)

## 3. Bienvenida

Solo sale la primera vez.

- [ ] **3.1** Borra el nombre y toca **Listo**. **Debe pasar:** te pide "Escribe tu nombre o tu apodo" y no avanza.
- [ ] **3.2** Escribe tu apodo. **Debe pasar:** el círculo cambia a tus iniciales mientras escribes.
- [ ] **3.3** Toca **Agregar foto** y elige una. **Debe pasar:** se ve en el círculo, centrada y sin deformarse. El botón ahora dice **Cambiar foto** y aparece **Quitar foto**.
- [ ] **3.4** Toca **Quitar foto**. **Debe pasar:** regresan tus iniciales. Vuelve a agregarla si la quieres.
- [ ] **3.5** Toca **Listo**. **Debe pasar:** llegas a Ajustes, que es la pantalla que pediste en 2.1, con tu nombre y tu foto.

## 4. Ajustes

- [ ] **4.1** Mira la tarjeta de arriba. **Debe pasar:** tu foto o iniciales, tu nombre y tu correo.
- [ ] **4.2** Toca el **lápiz**. **Debe pasar:** sube una hoja con tu nombre y tu foto.
- [ ] **4.3** Cambia el nombre y cierra la hoja **sin** guardar: con la **X**, tocando fuera o arrastrándola hacia abajo. **Debe pasar:** tu nombre no cambió.
- [ ] **4.4** Abre el lápiz otra vez, cambia el nombre y la foto y toca **Guardar**. **Debe pasar:** la hoja se cierra, sale "Perfil guardado" y la tarjeta muestra lo nuevo.
- [ ] **4.5** En Tema, toca **Oscuro**, **Claro** y **Automático**. **Debe pasar:** toda la app cambia al instante y se lee bien en los tres. Automático usa el tema de tu celular.
- [ ] **4.6** Elige el que más te guste, cierra la página y vuelve a abrirla. **Debe pasar:** abre con ese tema, sin un destello del otro.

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

## 6. Navegación

- [ ] **6.1** Toca **Planes**, **Avisos** y **Ajustes** en la barra de abajo. **Debe pasar:** la burbuja se desliza a la sección que tocas y cada una abre su pantalla.
- [ ] **6.2** Pon el celular en modo avión y toca **Cerrar sesión** y **En todos mis dispositivos**. **Debe pasar:** dice que no hay conexión y no te saca. Quita el modo avión.

## 7. Eliminar la cuenta

- [ ] **7.1** En Ajustes toca **Eliminar mi cuenta**. **Debe pasar:** si entraste hace más de 15 minutos, primero te pide **Volver a entrar** y después te regresa a Ajustes.
- [ ] **7.2** Con una entrada reciente, toca **Eliminar mi cuenta** sin escribir nada. **Debe pasar:** te pide escribir ELIMINAR y no borra nada.
- [ ] **7.3** Escribe `ELIMINAR` y confirma. **Debe pasar:** vuelves a la pantalla de entrar y sale "Tu cuenta se eliminó".
- [ ] **7.4** Entra otra vez con Google. **Debe pasar:** eres una persona nueva: sale la bienvenida, sin tu nombre anterior ni tu foto.

## 8. Planes de ejemplo

Son datos inventados para ver cómo se sentirá la app. No se guardan: al recargar vuelven a empezar. Abre `/diseno/planes`.

- [ ] **8.1** Al abrir. **Debe pasar:** la entrada violeta con el ticket, que se quita sola o al tocarla.
- [ ] **8.2** Toca el botón **+** y luego **Escanear ticket**. **Debe pasar:** un aviso de que ahí se abrirá la cámara.
- [ ] **8.3** Toca **+**, **Agregar gasto** y **Guardar gasto** sin escribir nada. **Debe pasar:** te pide el monto.
- [ ] **8.4** Escribe 60.50, elige una categoría y guarda. **Debe pasar:** se abre el Plan "Viaje a la playa" con tu gasto en la lista.
- [ ] **8.5** Regresa y toca la tarjeta **Viaje a la playa**. **Debe pasar:** el ticket viaja de una pantalla a la otra.
- [ ] **8.6** Dentro del Plan toca **Escanear**, **Invitar**, **Gráficas**, **Actividad** y los tres puntos de arriba. **Debe pasar:** cada uno explica qué hará.
- [ ] **8.7** Toca la pestaña **Saldos** y regresa a **Gastos**. **Debe pasar:** cambia la lista sin saltos.
- [ ] **8.8** Toca **Agregar gasto**, escribe 180 y guarda. **Debe pasar:** el saldo de arriba gira hasta el número nuevo.
- [ ] **8.9** Toca **Confirmar** en el pago de Luis, luego **Registrar pago** y elige a Sofía. Si falta alguien más, repite. **Debe pasar:** cuando nadie debe nada sale la fiesta "¡Ya quedaron!" con confeti. **Listo** la cierra.
- [ ] **8.10** Toca **Empezar de nuevo**. **Debe pasar:** el Plan vuelve al principio.

## 9. Cómo se ve

- [ ] **9.1** Repite un vistazo de Entrar, Ajustes y el Plan de ejemplo en tema **Claro** y en **Oscuro**. **Debe pasar:** nada se encima, nada se corta y todo se lee.
- [ ] **9.2** En los ajustes de tu celular pon la letra al máximo y abre las mismas pantallas. **Debe pasar:** la letra crece y nada queda cortado.
- [ ] **9.3** Gira el celular. **Debe pasar:** la pantalla se acomoda.
- [ ] **9.4** Escribe en un campo. **Debe pasar:** el teclado no tapa lo que escribes.

## 10. En la computadora

- [ ] **10.1** Abre `/entrar`. **Debe pasar:** la tarjeta queda al centro de la ventana.
- [ ] **10.2** Entra y mira Ajustes. **Debe pasar:** la barra de abajo ahora está a la izquierda y el contenido al centro.
- [ ] **10.3** Recorre la pantalla solo con la tecla **Tab**. **Debe pasar:** siempre se nota en qué botón estás, y **Enter** lo activa.
- [ ] **10.4** Abre `/diseno`. **Debe pasar:** el catálogo con todas las piezas. Toca las que quieras; en "Capas" y "Celebración" se abren hojas y avisos.

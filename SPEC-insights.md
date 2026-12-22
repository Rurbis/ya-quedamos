# SPEC-insights: gráficas y exportar

> **Estado:** escrita el 21 de diciembre de 2026. Las decisiones marcadas con ◆ las tomó Claude y se pueden cambiar · **Plan:** [tasks/plan.md](tasks/plan.md) · **Módulo:** 9 de 14 (`insights`) · **Depende de:** `ledger` y `balances`
> Especificación general: [SPEC.md](SPEC.md) §4.7 · Decisiones que aplica: [ADR-0001](docs/adr/0001-hosting-cloudflare-supabase.md), [ADR-0002](docs/adr/0002-money-in-integer-centavos.md) y [ADR-0003](docs/adr/0003-rls-as-security-boundary.md) · Estilo: [DESIGN.md](DESIGN.md)

## 1. Objetivo

Que cualquiera del Plan vea en un minuto en qué se fue el dinero, y que se pueda llevar las cuentas completas en un archivo: un Excel para hacer sus propias cuentas o un PDF para guardarlo o mandarlo.

## 2. Alcance

**Incluye:**
- La pantalla "Gráficas" del Plan: el total, por categoría, por persona y a lo largo del tiempo.
- Elegir el periodo que se mira.
- Descargar el Plan en Excel (.xlsx) y en PDF, con gastos, división, saldos y pagos.

**No incluye:**
- Gráficas que junten varios Planes.
- Presupuestos o metas de gasto.
- Mandar el archivo por correo desde la app: se comparte con lo que tenga el teléfono.
- Las fotos de los tickets dentro del archivo.

## 3. Decisiones del módulo

| Tema | Decisión |
|---|---|
| Dónde | La pantalla `/planes/<id>/graficas`, desde el acceso "Gráficas" del Plan |
| Qué cuenta | Los gastos que no están en la papelera, en el día del gasto. Los pagos entre miembros no son gastos y no entran en las gráficas ◆ |
| Periodo | Todo el Plan, los últimos 7 días, este mes o el mes pasado ◆. Cambia todo lo de la pantalla a la vez |
| Total | Lo que se gastó en el periodo, en cuántos gastos y cuánto te toca a ti |
| Por categoría | Barras ordenadas de mayor a menor, de un solo color, con el monto escrito y el porcentaje del total ◆ |
| Por persona | Lo que le toca a cada quien, de mayor a menor, y debajo lo que pagó ◆ |
| En el tiempo | Columnas por día si lo que se mira dura hasta 31 días, por semana (de lunes a domingo) hasta 26 semanas, y por mes después ◆. Los días sin gastos cuentan como cero |
| Leer cada valor | Todo monto está escrito en la pantalla. Los de la gráfica del tiempo también están en "Ver como tabla"; tocar o pasar por una columna solo los repite |
| Porcentajes | Enteros que suman 100, con el mismo reparto del residuo mayor que el dinero ◆ |
| Librería de gráficas | Ninguna ◆: son barras, y con HTML y los colores del sistema pesan casi nada. Una librería pesaría más que toda la pantalla |
| Exportar | Excel y PDF, siempre con todo el Plan: el periodo solo cambia las gráficas |
| Quién exporta | Cualquier miembro, también de un Plan archivado: el archivo lleva lo mismo que ya puede ver |
| Excel | Hojas "Resumen", "Gastos", "División" y "Pagos". Los montos van como números con el formato de la moneda y las fechas como fechas, para poder sumar, filtrar y hacer tablas dinámicas |
| PDF | Tamaño carta ◆: el resumen, cómo va cada quien, quién le paga a quién, los gastos y los pagos, con el número de página |
| Nombres en el archivo | Los nombres reales, también el tuyo, porque el archivo se comparte ◆ |
| Cómo se arma | En el navegador ◆: jsPDF y jsPDF-AutoTable para el PDF, y un escritor propio de .xlsx sobre fflate. Las librerías de Excel pesan varias veces más o publican una versión por día. Las dos partes se descargan solo al tocar el botón, y la tarjeta "Descargar las cuentas" se arma solo en el navegador, para que nada de esto entre al Worker |
| Letras del PDF | Las estándar del PDF ◆, sin descargar una fuente. Llevan los acentos, la ñ, ¿ y ¡. Lo que no tienen (emoji, otros alfabetos) se quita o se cambia por la letra más cercana; el Excel lo lleva tal cual |
| En el celular | El archivo se descarga y, si el teléfono sabe compartir archivos, aparece "Compartir" para mandarlo por WhatsApp o guardarlo |
| Nombre del archivo | "Ya Quedamos - <Plan> - <fecha>.xlsx", sin caracteres que los sistemas no aceptan |

## 4. Pantallas

| Dónde | Qué tiene |
|---|---|
| `/planes/<id>` | El acceso "Gráficas", entre "Invitar" y "Actividad" |
| `/planes/<id>/graficas` | El periodo, el total, "Por categoría", "Por persona", "En el tiempo" con "Ver como tabla", y "Descargar las cuentas" con los botones Excel y PDF |
| `/planes/<id>/ajustes` | "Descargar las cuentas", que lleva a la misma parte de la pantalla de gráficas |

Sin gastos en el periodo, la pantalla lo dice y ofrece ver todo el Plan. Sin ningún gasto, invita a agregar el primero.

## 5. Datos

Sin tablas ni funciones nuevas en la base de datos. La pantalla lee los gastos y los pagos con los mismos permisos de siempre, de mil en mil hasta tenerlos todos, y hace las cuentas en el navegador. Las gráficas y los archivos usan la misma lectura, así que dicen lo mismo.

Los saldos del archivo son los de la base de datos (`my_plans`), y lo que pagó y lo que le toca a cada quien sale de sumar los gastos. Una prueba revisa que las dos cosas cuadren.

## 6. Seguridad

- Nadie lee un Plan ajeno: las lecturas pasan por las reglas de la base de datos (ADR-0003).
- El archivo se arma en el teléfono. No pasa por el servidor ni se guarda en ningún lado.
- En el Excel el texto se guarda como texto: un concepto que empieza con "=" no se vuelve fórmula.
- Los caracteres que no caben en un XML (de control) se quitan antes de escribir.

## 7. Cómo se prueba

| Qué | Cómo |
|---|---|
| Cuentas de las gráficas y periodos | Vitest, con propiedades (fast-check): por categoría, por persona y en el tiempo suman el total al centavo |
| Escritor de .xlsx | Vitest abre el zip y revisa cada hoja. A mano, el archivo se abre en Microsoft Excel sin reparaciones |
| PDF | Vitest revisa el texto, las páginas y las letras cambiadas; se mira como imagen |
| De punta a punta | Playwright: gráficas con gastos conocidos, cambiar el periodo, la tabla, y descargar los dos archivos y leerlos |
| Accesibilidad | axe en claro y oscuro, texto al 200 % y 360 px |
| En el celular | [Guía de pruebas](docs/guia-de-pruebas.md), sección 12 |

## 8. Criterios de aceptación

1. Por categoría, por persona y en el tiempo suman el total del periodo al centavo.
2. Todo monto se puede leer sin pasar el dedo por encima.
3. El Excel abre en Excel sin reparar nada, con montos que se pueden sumar y fechas que se pueden filtrar.
4. El PDF lleva todos los gastos y pagos del Plan, en las páginas que hagan falta.
5. Los saldos de los dos archivos son los mismos que muestra la pestaña "Saldos".
6. Los archivos solo llevan lo que la persona ya puede ver en la app.
7. 0 violaciones de axe en claro y oscuro, y la pantalla se lee con texto al 200 % en 360 px.
8. CI en verde, y el código del PDF y del Excel se descarga solo al pedir un archivo.

## 9. Fuentes

Consultadas el 21 de diciembre de 2026.

- jsPDF 4.2: https://github.com/parallax/jsPDF y su código instalado (`/Encoding /WinAnsiEncoding` en las letras estándar; con un carácter fuera de Latin-1 escribe la línea en UTF-16 y se ve mal)
- jsPDF-AutoTable 5: https://github.com/simonbengtsson/jsPDF-AutoTable
- Formato .xlsx (Office Open XML, ECMA-376): https://ecma-international.org/publications-and-standards/standards/ecma-376/
- fflate: https://github.com/101arrowz/fflate
- Compartir archivos: https://developer.mozilla.org/en-US/docs/Web/API/Navigator/canShare
- El método de la skill `dataviz` para elegir la forma, los colores y la accesibilidad de cada gráfica.

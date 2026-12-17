# ADR-0002: El dinero se maneja en enteros de centavos

- **Estado:** Aceptado.
- **Fecha:** 17 de diciembre de 2026
- **Módulo:** `foundation` (`src/lib/money/allocate.ts`)

## Contexto

Ya Quedamos divide gastos entre personas. Si un monto se redondea mal, alguien paga de más o los saldos de un Plan no cuadran, y la app pierde su razón de ser.

Los números de punto flotante no representan bien los decimales: en JavaScript, `0.1 + 0.2` da `0.30000000000000004`. Si una cuenta de $100 entre 3 se calcula con decimales, los $0.01 sobrantes aparecen o desaparecen según cómo se redondee.

## Decisión

1. **Todo monto es un entero en la unidad mínima de la moneda** (centavos para MXN y USD). $123.45 se guarda como `12345`.
   - En Postgres, columnas `bigint` con el sufijo `_minor`: `amount_minor`, `unit_price_minor` (SPEC §9).
   - En TypeScript, `number` que debe ser un entero seguro (`Number.isSafeInteger`). Eso alcanza hasta unos 90 billones de pesos, muy por encima de cualquier gasto real.
2. **Ningún cálculo de dinero pasa por decimales.** Las divisiones usan solo multiplicación, división entera y residuo.
3. **Dividir usa el método del mayor residuo** (`allocate`): cada persona recibe la parte entera de su proporción y los centavos que sobran van, uno por uno, a quien tiene el residuo más grande. Si hay empate, gana el índice menor, así el mismo gasto siempre se divide igual.
   - Ejemplo: `allocate(10000, [1, 1, 1])` da `[3334, 3333, 3333]`. Suma exactamente 10,000.
4. **El formato es solo para mostrar.** El paso a "$123.45" se hace al final, con `Intl.NumberFormat` y la moneda del Plan (código ISO 4217).
5. **La base de datos también lo revisa.** Las funciones de Postgres que guardan un gasto verifican que la suma de las partes sea igual al total (SPEC §5).

## Alternativas descartadas

- **Decimales de punto flotante.** Descartado por los errores de redondeo descritos arriba.
- **`numeric` en Postgres con una librería de decimales en el navegador.** Funciona, pero agrega una dependencia y obliga a convertir en cada frontera. Los enteros cubren todo lo que la app necesita y son más fáciles de probar.

## Consecuencias

- Las pruebas de propiedades (fast-check) comprueban en cada CI que las partes siempre suman el total, con miles de combinaciones aleatorias.
- `src/lib/money` exige al menos 95 % de cobertura (CONSTRAINTS.md).
- Las monedas sin centavos, como el yen, necesitan saber cuántos decimales tiene la moneda. Se resuelve en el módulo `plans`, cuando se elige la moneda del Plan.
- Cualquier valor que llegue de la IA o de un formulario se convierte a centavos antes de guardarse, nunca después.

## Fuentes

- `Number.isSafeInteger` y el límite de enteros seguros: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/isSafeInteger
- Formato de monedas con `Intl.NumberFormat`: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat

# ADR-0004: Cada página lleva la lista de los scripts que puede ejecutar

- **Estado:** Aceptado.
- **Fecha:** 22 de diciembre de 2026
- **Módulo:** `launch`
- **Relacionado:** [ADR-0001](0001-hosting-cloudflare-supabase.md) (las pantallas se prerenderizan), [ADR-0003](0003-rls-as-security-boundary.md) (las sesiones viven en cookies que JavaScript puede leer)

## Contexto

Si alguien lograra meter un script en una página, podría leer la sesión de quien la abre y actuar en su nombre. La base de datos no lo evitaría: para ella sería esa persona. La defensa es una política de seguridad de contenido (CSP) que solo deje ejecutar los scripts de la app.

Next.js escribe scripts dentro del HTML de cada página: entre 9 y 41, distintos en cada una. La guía de Next.js propone permitirlos con un número al azar por visita (*nonce*), pero eso obliga a renderizar cada página en el servidor. ADR-0001 lo descartó: pasa de los 10 ms de CPU del plan gratis.

## Decisión

1. **Al construir, cada página recibe la lista de sus propios scripts.** Después de `next build`, [`scripts/strict-scripts.ts`](../../scripts/strict-scripts.ts) calcula la huella SHA-256 de cada script escrito en la página y la agrega en una etiqueta `<meta http-equiv="Content-Security-Policy">`, antes de cualquier script. Enseguida escribe el primero de todos, que avisa si los archivos de la página no llegan ([`late-page.ts`](../../src/lib/errors/late-page.ts)).
2. **El encabezado HTTP pone lo demás:** de dónde se cargan archivos, a dónde se conecta la app, quién la puede mostrar en un marco. Ahí los scripts escritos en la página se permiten, porque un encabezado común a todas no puede conocer la lista de cada una. El navegador aplica las dos políticas, así que manda la más estricta.
3. **Los archivos `.js` se permiten si vienen de la app o de Turnstile** (`https://challenges.cloudflare.com`).
4. **Si una página no puede llevar su lista, la construcción falla.** Y antes de publicar, `npm run check:pages` revisa las páginas que OpenNext preparó para Cloudflare: si a una le falta su lista, no se publica nada.

## Alternativas descartadas

- **Un *nonce* por visita.** Necesita renderizar en el servidor, o un Worker que reescriba cada página, y gasta CPU en cada visita.
- **La integridad de archivos de Next.js (`experimental.sri`).** Protege los archivos `.js`, pero no los scripts escritos en la página.
- **Una lista por ruta en el encabezado.** Son 41 huellas en la página más larga, y habría que relacionar cada dirección con la suya, incluidas las que cambian (`/planes/…`). La etiqueta viaja con la página y no se puede desfasar.
- **Dejar `'unsafe-inline'`.** Es lo que había. No detiene nada de lo que importa.

## Consecuencias

- Un script ajeno no corre, aunque alguien lograra escribirlo en la página: ni como `<script>`, ni en un atributo como `onerror`, ni desde otro dominio. Lo comprueba [`e2e/security.spec.ts`](../../e2e/security.spec.ts) en los tres navegadores.
- Todas las pruebas de Playwright fallan si el navegador bloquea algo nuestro. Así se nota si una versión de Next.js cambia cómo escribe las páginas.
- El HTML de cada página crece unos 700 bytes, y hasta 2 KB en la más larga.
- El script lee la carpeta `.next`, que no es una interfaz pública de Next.js. Si cambia de lugar, la construcción falla en vez de publicar páginas sin protección.
- En desarrollo (`npm run dev`) no hay lista: las páginas se arman al vuelo. Solo aplica el encabezado.

## Fuentes

- Cómo se combinan varias políticas: https://www.w3.org/TR/CSP3/#multiple-policies
- La etiqueta `<meta>` y lo que no puede llevar (`frame-ancestors`): https://html.spec.whatwg.org/multipage/semantics.html#attr-meta-http-equiv-content-security-policy
- Next.js y la CSP: `node_modules/next/dist/docs/app/guides/content-security-policy.md`
- Turnstile y la CSP: https://developers.cloudflare.com/turnstile/reference/content-security-policy/

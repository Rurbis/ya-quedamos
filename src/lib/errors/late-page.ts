import { RELOAD_AGAIN_AFTER_MS, RELOADED_AT_KEY } from "./old-version.ts";

/*
 * While the styles of a page are on their way the browser draws nothing: if they get stuck, the screen
 * stays white for as long as the connection does. And until its scripts arrive, the page only says
 * "Cargando…". This script goes before everything else in the page, inside its HTML, so it needs no
 * other file: scripts/strict-scripts.ts writes it into every page after `next build`.
 *
 *   - After WAIT_MS it stops the browser from waiting for the styles, and says that the page is loading.
 *   - After LATE_MS it says that it is taking too long, with a button to try again.
 *   - If a file is gone, because there is a new version, it reloads once by itself. Then it says so.
 *
 * As soon as everything is here it goes away. What fails later is for src/app/error.tsx.
 */

export const WAIT_MS = 2500;
export const LATE_MS = 8000;

export const LATE_PAGE_TEXT = {
  loading: "Cargando…",
  late: "Esto está tardando más de lo normal. Revisa tu internet.",
  failed: "No pudimos cargar la página completa. Revisa tu internet.",
  retry: "Reintentar",
} as const;

/** What it paints with. */
const COLORS = ["canvas", "surface-raised", "ink", "brand", "on-brand"];

/** The styles are what is missing, so it takes with it the colors of a theme of tokens.css. */
function variables(tokens: string, theme: RegExp): string {
  const own = theme.exec(tokens)?.[1] ?? "";
  // What the dark theme does not change comes from the light one, which goes first.
  return COLORS.flatMap((name) => {
    const value = new RegExp(`--yq-${name}:\\s*(#[0-9a-f]{6});`, "i").exec(own)?.[1];
    return value ? [`--late-${name}:${value}`] : [];
  }).join(";");
}

function styles(tokens: string): string {
  const light = variables(tokens, /^:root \{([\s\S]*?)^\}/m);
  const dark = variables(tokens, /^:root\[data-theme="dark"\] \{([\s\S]*?)^\}/m);
  if (light.split(";").length < COLORS.length || !dark) {
    throw new Error("tokens.css does not have the colors of a page that is late");
  }
  return [
    `:root{${light}}`,
    `@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){${dark}}}`,
    `:root[data-theme="dark"]{${dark}}`,
    // Without its styles the page is not worth seeing.
    `:root[data-yq-late="styles"]{background:var(--late-canvas)}`,
    `:root[data-yq-late="styles"] body>:not(#yq-late){display:none!important}`,
    `#yq-late{position:fixed;inset:auto 0 0;z-index:2147483647;box-sizing:border-box;max-height:100%;overflow:auto;`,
    `display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:.75rem 1rem;`,
    `padding:1rem 1rem calc(1rem + env(safe-area-inset-bottom));background:var(--late-surface-raised);`,
    `color:var(--late-ink);font:1rem/1.5 system-ui,sans-serif;text-align:center}`,
    `:root[data-yq-late="styles"] #yq-late{inset:0;flex-direction:column;flex-wrap:nowrap;background:var(--late-canvas)}`,
    `#yq-late p{margin:0;max-width:20rem;text-wrap:balance}`,
    `#yq-late button{min-height:2.75rem;padding:.5rem 1.25rem;border:0;border-radius:1rem;background:var(--late-brand);`,
    `color:var(--late-on-brand);font:600 1rem/1.5 system-ui,sans-serif;cursor:pointer}`,
    `#yq-late button:focus-visible{outline:3px solid var(--late-ink);outline-offset:3px}`,
  ].join("");
}

/**
 * Plain ES5 with no dependencies: it runs before any bundle loads. It takes the text of tokens.css.
 * It listens on the document because the "load" of an element never reaches the window:
 * https://dom.spec.whatwg.org/#interface-document (get the parent)
 */
export function latePageScript(tokens: string): string {
  const text = JSON.stringify(LATE_PAGE_TEXT);
  const css = JSON.stringify(styles(tokens));
  return `(function(){
var d=document,root=d.documentElement,text=${text},here={},box=null,late=false,failed=false,leaving=false,over=false;
var STYLES='link[rel="stylesheet"][href^="/_next/static/"]',SCRIPTS='script[async][src^="/_next/static/"]';
function missing(what){return [].filter.call(d.querySelectorAll(what),function(e){return !here[e.href||e.src]})}
function mayReload(){try{var k=${JSON.stringify(RELOADED_AT_KEY)},n=Date.now();if(n-Number(sessionStorage.getItem(k)||0)<${RELOAD_AGAIN_AFTER_MS})return false;sessionStorage.setItem(k,String(n));return true}catch(e){return false}}
function ours(e){return e&&e.matches&&e.matches(STYLES+","+SCRIPTS)}
function arrived(e){var t=e.target;if(!ours(t))return;here[t.href||t.src]=true;if(t.media==="print")t.media="all"}
function gone(e){if(leaving||!ours(e.target))return;if(mayReload()){leaving=true;return location.reload()}failed=true;look()}
function finish(){over=true;clearInterval(timer);d.removeEventListener("load",arrived,true);d.removeEventListener("error",gone,true);root.removeAttribute("data-yq-late");if(box)box.remove()}
function look(){
if(over)return;
var styles=missing(STYLES),scripts=missing(SCRIPTS);
if(!styles.length&&!scripts.length){if(d.readyState!=="loading")finish();return}
if(!styles.length&&!late&&!failed)return;
if(!d.getElementById("yq-late-styles")){var s=d.createElement("style");s.id="yq-late-styles";s.textContent=${css};d.head.appendChild(s)}
root.setAttribute("data-yq-late",styles.length?"styles":"scripts");
styles.forEach(function(e){if(e.media!=="print")e.media="print"});
if(!d.body)return;
if(!box){box=d.createElement("div");box.id="yq-late";box.setAttribute("role","status");box.appendChild(d.createElement("p"));d.body.appendChild(box)}
var says=failed?text.failed:late?text.late:text.loading,p=box.firstChild;
if(p.textContent!==says)p.textContent=says;
if((late||failed)&&!box.lastChild.onclick){var b=d.createElement("button");b.type="button";b.textContent=text.retry;b.onclick=function(){location.reload()};box.appendChild(b)}
}
var timer;
d.addEventListener("load",arrived,true);
d.addEventListener("error",gone,true);
setTimeout(function(){look();if(!over)timer=setInterval(look,250)},${WAIT_MS});
setTimeout(function(){late=true;look()},${LATE_MS});
})()`;
}

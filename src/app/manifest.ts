import type { MetadataRoute } from "next";
import { APP_NAME } from "@/components/brand/wordmark";

/** What a phone needs to put the app on its home screen (SPEC-landing §5). Icons: `npm run icons`. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: APP_NAME,
    short_name: APP_NAME,
    description: "Anota lo que gastan entre amigos y sabe quién le paga a quién. Gratis.",
    lang: "es-MX",
    dir: "ltr",
    start_url: "/planes",
    scope: "/",
    display: "standalone",
    // The screen while the app opens is the violet of its entrance.
    background_color: "#6f1ed7",
    theme_color: "#ece1f5",
    categories: ["finance", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    screenshots: [
      ["viaje", "Un Plan con lo que falta por pagar"],
      ["ticket", "La inteligencia artificial llena el gasto con la foto del ticket"],
      ["saldos", "Quién le paga a quién"],
    ].map(([name, label]) => ({
      src: `/landing/${name}-light.webp`,
      sizes: "780x1688",
      type: "image/webp",
      form_factor: "narrow",
      label,
    })),
    shortcuts: [{ name: "Nuevo Plan", url: "/planes/nuevo" }],
  };
}

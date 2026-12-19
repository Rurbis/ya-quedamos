/** What a Plan can be about. Each emoji has a name, for screen readers. */
export const PLAN_EMOJIS = [
  { emoji: "🏖️", name: "Playa" },
  { emoji: "✈️", name: "Viaje" },
  { emoji: "🚗", name: "Carretera" },
  { emoji: "🏕️", name: "Campamento" },
  { emoji: "🏔️", name: "Montaña" },
  { emoji: "🏠", name: "Casa" },
  { emoji: "🛒", name: "Súper" },
  { emoji: "🍕", name: "Comida" },
  { emoji: "🌮", name: "Tacos" },
  { emoji: "🍻", name: "Bebidas" },
  { emoji: "☕", name: "Café" },
  { emoji: "🎂", name: "Cumpleaños" },
  { emoji: "🎉", name: "Fiesta" },
  { emoji: "🎁", name: "Regalo" },
  { emoji: "💍", name: "Boda" },
  { emoji: "❤️", name: "Pareja" },
  { emoji: "🎵", name: "Concierto" },
  { emoji: "🎬", name: "Cine" },
  { emoji: "⚽", name: "Deporte" },
  { emoji: "🎮", name: "Videojuegos" },
  { emoji: "📚", name: "Escuela" },
  { emoji: "💼", name: "Trabajo" },
  { emoji: "🐶", name: "Mascota" },
  { emoji: "💸", name: "Otros gastos" },
] as const;

export const DEFAULT_EMOJI = PLAN_EMOJIS[0].emoji;

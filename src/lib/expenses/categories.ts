/** Mirrors the rule expenses_category_known of the database. In the order they are offered. */
export const CATEGORY_IDS = [
  "food",
  "groceries",
  "transport",
  "fuel",
  "lodging",
  "fun",
  "services",
  "rent",
  "shopping",
  "health",
  "other",
] as const;

export type CategoryId = (typeof CATEGORY_IDS)[number];

export const CATEGORY_NAMES: Readonly<Record<CategoryId, string>> = {
  food: "Comida",
  groceries: "Súper",
  transport: "Transporte",
  fuel: "Gasolina",
  lodging: "Hospedaje",
  fun: "Entretenimiento",
  services: "Servicios",
  rent: "Renta",
  shopping: "Compras",
  health: "Salud",
  other: "Otros",
};

export const isCategory = (value: string): value is CategoryId =>
  CATEGORY_IDS.some((id) => id === value);

/** Words that give a category away, without accents. The plural comes for free. */
const WORDS: Readonly<Partial<Record<CategoryId, string>>> = {
  food:
    "taco|torta|tamal|comida|cena|desayuno|almuerzo|lunch|brunch|botana|antojito|postre|helado|nieve|" +
    "cafe|cafecito|pan|pizza|hamburguesa|sushi|carne asada|marisco|carnita|barbacoa|birria|pozole|elote|" +
    "restaurante|restaurant|fonda|cafeteria|starbucks|propina|uber eats|rappi|didi food|mezcal|" +
    "cerveza|chela|vino|refresco|agua",
  groceries:
    "super|supermercado|despensa|mandado|mercado|walmart|soriana|chedraui|costco|sam's|sams|oxxo|" +
    "abarrotes|verdura|fruta|carne|carbon|hielo",
  transport:
    "uber|didi|cabify|taxi|camion|autobus|bus|metro|metrobus|tren|vuelo|avion|boletos? de avion|" +
    "boletos? de camion|caseta|peaje|estacionamiento|pension|ferry|lancha|bici|renta de coche|" +
    "renta de carro|renta de auto|renta del coche|renta del carro|renta del auto|transporte",
  fuel: "gasolina|gas del coche|gas del carro|diesel|tanque lleno|gasolinera",
  lodging: "hotel|hostal|airbnb|cabana|hospedaje|posada|camping|campamento|motel|resort",
  fun:
    "cine|concierto|boleto|entrada|antro|bar|fiesta|museo|parque|teatro|partido|boliche|karaoke|" +
    "tour|excursion|netflix|spotify|disney|videojuego|juego|buceo|snorkel",
  services:
    "luz|internet|agua potable|gas|telefono|celular|wifi|cfe|telmex|izzi|totalplay|megacable|" +
    "recibo|limpieza|mantenimiento|plomero|lavanderia",
  rent: "renta|alquiler|deposito|fianza",
  shopping:
    "regalo|ropa|zapato|tenis|amazon|mercado libre|liverpool|coppel|mueble|traje de bano|recuerdo|" +
    "souvenir|playera|shein|compras",
  health:
    "farmacia|medicina|medicamento|doctor|doctora|dentista|hospital|consulta|analisis|curita|" +
    "bloqueador|protector solar|repelente",
};

const PATTERNS = CATEGORY_IDS.flatMap((category) => {
  const words = WORDS[category];
  return words ? [{ category, pattern: new RegExp(`\\b(?:${words})(?:s|es)?\\b`) }] : [];
});

const withoutAccents = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * The category that a description suggests: the one of the first word it knows, and the longest match
 * when two start there ("Mercado Libre" is not the market). Null when no word says anything.
 */
export function guessCategory(description: string): CategoryId | null {
  const text = withoutAccents(description);
  const [best] = PATTERNS.flatMap(({ category, pattern }) => {
    const match = pattern.exec(text);
    return match ? [{ category, at: match.index, length: match[0].length }] : [];
  }).sort((a, b) => a.at - b.at || b.length - a.length);
  return best?.category ?? null;
}

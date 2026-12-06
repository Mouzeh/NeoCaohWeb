// Ediciones y formatos que tiene el juego (espejo de core/ClassicSets.gd y
// scripts/GameFormats.gd del cliente). Si se agrega una expansión o formato,
// actualizar aquí: lo usan el inicio, /en, el JSON-LD y llms.txt.

export type Edition = { name: string; es?: string; year: number; era: "Base" | "Gym" | "Neo" | "Otras" };

export const EDITIONS: Edition[] = [
  { name: "Base Set", year: 1999, era: "Base" },
  { name: "Jungle", es: "Jungla", year: 1999, era: "Base" },
  { name: "Fossil", es: "Fósil", year: 1999, era: "Base" },
  { name: "Team Rocket", year: 2000, era: "Base" },
  { name: "Gym Heroes", year: 2000, era: "Gym" },
  { name: "Gym Challenge", year: 2000, era: "Gym" },
  { name: "Neo Genesis", year: 2000, era: "Neo" },
  { name: "Neo Discovery", year: 2001, era: "Neo" },
  { name: "Southern Islands", es: "Islas del Sur", year: 2001, era: "Neo" },
  { name: "Neo Revelation", year: 2001, era: "Neo" },
  { name: "Neo Destiny", year: 2002, era: "Neo" },
  { name: "Legendary Collection", year: 2002, era: "Otras" },
  { name: "Wizards Black Star Promos", es: "Promos Wizards", year: 1999, era: "Otras" },
];

export type Format = {
  id: string; name: string; en: string; pool: string; poolEn: string; note: string; noteEn: string; color: string;
  logo?: string;          // ruta en /public (los logos de formatos van en /formatos)
  flag?: "AR" | "CL";     // bandera junto al nombre (formatos nacionales)
  soon?: boolean;         // reglas todavía por publicar
};

export const FORMATS: Format[] = [
  {
    id: "base_neo",
    name: "Base-Neo",
    en: "Base-Neo",
    pool: "Las ediciones clásicas, de Base Set a Neo Destiny",
    poolEn: "The classic sets, from Base Set to Neo Destiny",
    note: "El formato principal del juego, con los rulings oficiales de WotC.",
    noteEn: "The game's main format, with the official WotC rulings.",
    color: "#2EE6C8",
    logo: "/formatos/base-neo.webp",
  },
  {
    id: "base_neo_cl",
    name: "Base-Neo Chileno",
    en: "Base-Neo Chile",
    pool: "Base Set a Neo Destiny",
    poolEn: "Base Set to Neo Destiny",
    note: "Reglas de la guía Old School Santiago, la liga de Pokémon TCG clásico de Chile.",
    noteEn: "Rules from the Old School Santiago guide, Chile's classic Pokémon TCG league.",
    color: "#4D99FF",
    flag: "CL",
    logo: "/formatos/base-neo-cl.webp",
  },
  {
    id: "base_neo_arg",
    name: "Base-Neo Argentina",
    en: "Base-Neo Argentina",
    pool: "Base a Neo + las promos argentinas",
    poolEn: "Base to Neo plus the Argentine promos",
    note: "Reglamento Old School TCG ARG: sin baneos, 1 retirada por turno y Envenenado no apaga poderes.",
    noteEn: "Old School TCG ARG rules: no bans, one retreat per turn, Poison doesn't shut off powers.",
    color: "#73C7FF",
    flag: "AR",
    logo: "/formatos/base-neo-arg.webp",
  },
  {
    id: "hall_of_fame",
    name: "Hall of Fame",
    en: "Hall of Fame",
    pool: "Reglas próximamente",
    poolEn: "Rules coming soon",
    note: "Un formato nuevo para los clásicos de siempre. Muy pronto publicamos qué cartas valen.",
    noteEn: "A new format for the all-time classics. We'll publish the card pool very soon.",
    color: "#F2C94C",
    logo: "/formatos/hall-of-fame.webp",
    soon: true,
  },
  {
    id: "rocket_on",
    name: "Rocket On",
    en: "Rocket-On",
    pool: "De Team Rocket a Neo Destiny (sin Base, Jungla ni Fósil)",
    poolEn: "Team Rocket to Neo Destiny (no Base, Jungle or Fossil)",
    note: "El Modified de 2001-02: Pokémon Oscuros, gimnasios de Kanto y toda la era Neo.",
    noteEn: "The 2001-02 Modified format: Dark Pokémon, Kanto gyms and the whole Neo era.",
    color: "#E0303A",
    logo: "/formatos/rocket-on.webp",
  },
  {
    id: "rombo_circulo",
    name: "Rombo Círculo",
    en: "Diamond-Circle",
    pool: "Solo cartas comunes (●) y poco comunes (◆) de Base a Neo",
    poolEn: "Only commons (●) and uncommons (◆) from Base to Neo",
    note: "Sin raras ni holos: mazos baratos, creativos y llenos de sorpresas.",
    noteEn: "No rares or holos: cheap, creative decks full of surprises.",
    color: "#F2A03D",
    logo: "/formatos/rombo-circulo.webp",
  },
];

export const ERA_LABEL: Record<Edition["era"], string> = { Base: "Era Base", Gym: "Era Gym", Neo: "Era Neo", Otras: "Colecciones y promos" };

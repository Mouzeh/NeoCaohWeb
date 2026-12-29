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

// `set` sólo cuando la carta tiene versiones de otras ediciones que no suman.
export type StarRow = { stars: number; cards: { name: string; set?: string; setEn?: string }[] };

// Espejo de HOF_STARS (game/formats.js del servidor): lista original de 2001.
const HOF_STARS: StarRow[] = [
  {
    stars: 3,
    cards: [
      { name: "Blastoise", set: "Base Set" },
      { name: "Wigglytuff", set: "Jungla", setEn: "Jungle" },
      { name: "Erika's Jigglypuff" },
      { name: "Sneasel", set: "Neo Genesis" },
    ],
  },
  {
    stars: 2,
    cards: [
      { name: "Electabuzz", set: "Base Set" },
      { name: "Hitmonchan", set: "Base Set" },
      { name: "Chansey", set: "Base Set" },
      { name: "Clefable", set: "Jungla", setEn: "Jungle" },
      { name: "Scyther", set: "Jungla", setEn: "Jungle" },
      { name: "Magmar", set: "Fósil", setEn: "Fossil" },
      { name: "Muk", set: "Fósil", setEn: "Fossil" },
      { name: "Rocket's Zapdos" },
      { name: "Super Energy Removal" },
      { name: "Item Finder" },
      { name: "Double Colorless Energy" },
      { name: "Imposter Oak's Revenge" },
      { name: "The Rocket's Trap" },
      { name: "Chaos Gym" },
    ],
  },
  {
    stars: 1,
    cards: [
      { name: "Aerodactyl", set: "Fósil", setEn: "Fossil" },
      { name: "Cleffa" },
      { name: "Energy Removal" },
      { name: "Lass" },
      { name: "Gold Berry" },
      { name: "Darkness Energy" },
      { name: "Metal Energy" },
    ],
  },
];

export type Format = {
  id: string; name: string; en: string; pool: string; poolEn: string; note: string; noteEn: string; color: string;
  logo?: string;          // ruta en /public (los logos de formatos van en /formatos)
  flag?: "AR" | "CL";     // bandera junto al nombre (formatos nacionales)
  soon?: boolean;         // reglas todavía por publicar
  stars?: StarRow[];      // cartas con estrellas (Hall of Fame)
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
    pool: "Todas las ediciones, con 8 estrellas por mazo como máximo",
    poolEn: "Every set, with up to 8 stars per deck",
    note: "Las cartas más fuertes valen de 1 a 3 estrellas y cada copia suma. Se juega con las erratas japonesas.",
    noteEn: "The strongest cards are worth 1 to 3 stars and every copy counts. Played with the Japanese errata.",
    color: "#F2C94C",
    logo: "/formatos/hall-of-fame.webp",
    stars: HOF_STARS,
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

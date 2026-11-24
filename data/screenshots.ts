// Capturas del juego para la galería del inicio y /en.
// Archivos en public/imagenes del juego/capturas/<file>.webp (convertir con scripts/capturas.sh).
export const SCREENSHOTS = [
  { file: "inicio", es: "Menú principal", en: "Main menu", alt: "Menú principal de NEOTCG con mesas, misiones, ranking, gimnasios, GTS y perfil" },
  { file: "mazos", es: "Constructor de mazos", en: "Deck builder", alt: "Constructor de mazos de NEOTCG con cartas clásicas de Pokémon TCG" },
  { file: "coleccion", es: "Colección por edición", en: "Collection by set", alt: "Colección de cartas de NEOTCG ordenada por edición: Base Set, Jungle, Gym, Legendary Collection y Neo" },
  { file: "mesas", es: "Mesas activas", en: "Online tables", alt: "Lista de mesas activas para jugar online: casual, ranking y apuestas" },
  { file: "pase", es: "Pase de temporada", en: "Season pass", alt: "Pase de temporada de NEOTCG con recompensas por nivel" },
  { file: "perfil", es: "Perfil y estadísticas", en: "Profile & stats", alt: "Perfil de jugador con estadísticas ranked y casual" },
] as const;

export const shotUrl = (file: string) => `/imagenes del juego/capturas/${file}.webp`;

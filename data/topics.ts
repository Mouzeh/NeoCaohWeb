// Temas del blog. Las notas viejas sin `topic` cuentan como "neotcg".
export const TOPICS = [
  { key: "tcg", color: "#FF8FA3", es: "TCG Standard", en: "TCG Standard" },
  { key: "juegos", color: "#8FD0FF", es: "Juegos y cine", en: "Games & film" },
  { key: "top", color: "#FFD166", es: "Tops y curiosidades", en: "Top lists" },
  { key: "guias", color: "#B9AEFF", es: "Guías retro", en: "Retro guides" },
  { key: "neotcg", color: "#5FE3D2", es: "NEOTCG", en: "NEOTCG" },
  { key: "comunidad", color: "#8FE8A8", es: "Comunidad", en: "Community" },
] as const;
export type Topic = (typeof TOPICS)[number]["key"];
export type Lang = "es" | "en";
export const topicLabel = (key: string | undefined, lang: Lang) =>
  (TOPICS.find((t) => t.key === key) ?? TOPICS.find((t) => t.key === "neotcg")!)[lang];
export const topicColor = (key: string | undefined) =>
  (TOPICS.find((t) => t.key === key) ?? TOPICS.find((t) => t.key === "neotcg")!).color;

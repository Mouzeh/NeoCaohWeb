import type { Lang } from "~/data/topics";

// "YYYY-MM-DD" a mediodía UTC: mismo día en el servidor y en cualquier navegador
export const formatNewsDate = (d: string, lang: Lang, long = false) =>
  new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString(lang === "en" ? "en-US" : "es-CL", {
    day: "numeric", month: long ? "long" : "short", year: "numeric", timeZone: "UTC",
  });

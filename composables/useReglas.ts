// Guía de reglas (/reglas y /en/rules). Los datos los genera scripts/guia-reglas/construir.py.
export type Lang = "es" | "en";
export type Regla = { x: string; d: string[]; m: string[]; f: string[] };
export type Tema = { a: string; s: string; t: string; c: string[]; r: Regla[] };
export type Duda = { id: string; slug: string; alt: string; n: string; s: string | null; q: number };
export type CartaRegla = { n: string; id: string; k: "P" | "T" | "E"; set: string; v?: string; q: number };
export type Edicion = { id: string; n: string };
export type GuiaDatos = { ediciones: Edicion[]; dudas: Duda[]; secciones: Record<string, string>; cartas: Record<string, CartaRegla>; temas: Tema[] };

/** Cartas de una edición, en orden alfabético. La misma carta en otra edición es otra entrada. */
export const cartasDe = (d: GuiaDatos, set: string) => Object.entries(d.cartas).filter(([, c]) => c.set === set);
export const logoEdicion = (id: string) => `/ediciones/${id}.webp`;

/** Un tema con las reglas que responden al filtro (`si`) y las demás (`no`). */
export type Resultado = { tema: Tema; si: Regla[]; no: Regla[]; peso: number };

export const REGLAS_BASE: Record<Lang, string> = { es: "/reglas", en: "/en/rules" };

export const plano = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’']/g, "");

// Cómo se dicen en español algunas cartas y ataques que en el juego van en inglés
const SINONIMOS: Record<string, string> = {
  metronomo: "metronome", superpocion: "super potion", pocion: "potion", arcoiris: "rainbow",
  bebe: "beb", bebes: "beb", baby: "bab", babies: "bab", noqueado: "ko", muerto: "ko",
};
export const palabras = (q: string) =>
  plano(q).split(/[^a-z0-9#-]+/).filter(Boolean).map((w) => SINONIMOS[w] ?? (w.length > 4 ? w.replace(/s$/, "") : w));

export function filtrarReglas(d: GuiaDatos, f: { q: string; carta?: string; duda?: Duda }): Resultado[] {
  const ws = palabras(f.q);
  const out: Resultado[] = [];
  for (const tema of d.temas) {
    const propia = !f.carta || tema.c.includes(f.carta);
    const cabeza = plano(`${tema.t} ${tema.c.map((c) => d.cartas[c]?.n ?? "").join(" ")}`);
    const enCabeza = ws.filter((w) => cabeza.includes(w));
    const resto = ws.filter((w) => !cabeza.includes(w));
    const si: Regla[] = [];
    const no: Regla[] = [];
    for (const r of tema.r) {
      const texto = resto.length ? plano(r.x) : "";
      const ok =
        (propia || r.m.includes(f.carta!)) &&
        (!f.duda || f.duda.s === tema.s || r.d.includes(f.duda.id)) &&
        resto.every((w) => texto.includes(w));
      (ok ? si : no).push(r);
    }
    if (!si.length) continue;
    const titulo = plano(tema.t);
    const exacto = ws.length > 0 && titulo === ws.join(" ");
    out.push({ tema, si, no, peso: (exacto ? 8 : 0) + (ws.length && ws.every((w) => titulo.includes(w)) ? 4 : 0) + enCabeza.length + (f.carta && propia ? 4 : 0) - (tema.s === "chile" ? 0.5 : 0) });
  }
  if (ws.length || f.carta) return out.sort((a, b) => b.peso - a.peso);
  // Sólo por tipo de duda: primero las reglas generales, empezando por la que más habla del asunto
  const general = (r: Resultado) => (r.tema.s === "generales" ? r.si.length + r.si.length / r.tema.r.length : 0);
  return f.duda ? out.sort((a, b) => general(b) - general(a)) : out;
}

/** Parte el texto en trozos para resaltar lo buscado sin usar v-html. */
export function trozos(texto: string, q: string): { t: string; m: boolean }[] {
  const ws = palabras(q).filter((w) => w.length > 1);
  if (!ws.length) return [{ t: texto, m: false }];
  // plano() quita apóstrofos: se arma un mapa de posiciones hacia el original
  let p = "";
  const pos: number[] = [];
  [...texto].reduce((i, ch) => {
    for (const c of plano(ch)) { p += c; pos.push(i); }
    return i + ch.length;
  }, 0);
  const marca = new Uint8Array(texto.length);
  for (const w of ws)
    for (let i = p.indexOf(w); i >= 0; i = p.indexOf(w, i + w.length))
      marca.fill(1, pos[i], (pos[i + w.length] ?? texto.length));
  const out: { t: string; m: boolean }[] = [];
  for (let i = 0; i < texto.length; ) {
    let j = i;
    while (j < texto.length && marca[j] === marca[i]) j++;
    out.push({ t: texto.slice(i, j), m: !!marca[i] });
    i = j;
  }
  return out;
}

export const imagenCarta = (id: string) => `https://play.neotcg.cl/cards/${encodeURIComponent(id)}.webp`;

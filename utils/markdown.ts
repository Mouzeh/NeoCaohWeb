/**
 * Markdown → HTML para las noticias de los Reporteros.
 * Todo el texto se escapa ANTES de aplicar formato, así que lo que escriba un
 * jugador nunca llega como HTML: solo salen las etiquetas que se arman aquí.
 * Soporta: ## y ### títulos, **negrita**, *cursiva*, `código`, [enlaces](https://…),
 * ![imágenes](https://…), listas, > citas, --- y párrafos.
 */
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

// Sobre texto ya escapado: sitio propio (/algo) o https
const safeUrl = (u: string) => /^\/(?!\/)[^\s\\]*$/.test(u) || /^https:\/\/[^\s\\]+$/i.test(u);

// Marca de los trozos ya armados (así un * o _ dentro de una URL no se toma como cursiva)
const MARK = "\uE000";

function inline(src: string): string {
  const kept: string[] = [];
  const keep = (html: string) => `${MARK}${kept.push(html) - 1}${MARK}`;
  const out = esc(src.split(MARK).join(""))
    .replace(/`([^`]+)`/g, (_, c) => keep(`<code>${c}</code>`))
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, alt, url) =>
      safeUrl(url) && !alt.includes(MARK) && !url.includes(MARK)
        ? keep(`<img src="${url}" alt="${alt}" loading="lazy" decoding="async" referrerpolicy="no-referrer">`)
        : m)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, label, url) => {
      if (!safeUrl(url) || url.includes(MARK)) return m;
      const open = url.startsWith("/") ? `<a href="${url}">` : `<a href="${url}" target="_blank" rel="noopener ugc">`;
      return keep(open) + label + keep("</a>");
    })
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>");
  return out.replace(new RegExp(`${MARK}(\\d+)${MARK}`, "g"), (_, i) => kept[Number(i)] ?? "");
}

export type TocLink = { id: string; text: string };

export const headingId = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "seccion";

export function renderMarkdown(src: string): { html: string; toc: TocLink[] } {
  const toc: TocLink[] = [];
  const used = new Set<string>();
  const html: string[] = [];
  const lines = String(src ?? "").replace(/\r\n?/g, "\n").split("\n");
  const isBlock = (l: string) => /^(#{1,3}\s+\S|[-*]\s|\d+[.)]\s|>|---+$)/.test(l);

  for (let i = 0; i < lines.length; ) {
    const line = lines[i].trim();
    if (!line) {
      i++;
      continue;
    }
    const h = line.match(/^(#{1,3})\s+(.+)$/);
    if (h) {
      const text = h[2].replace(/[*`]/g, "");
      let id = headingId(text);
      while (used.has(id)) id += "-2";
      used.add(id);
      const tag = h[1].length === 3 ? "h3" : "h2"; // el h1 es el título de la nota
      if (tag === "h2") toc.push({ id, text });
      html.push(`<${tag} id="${id}">${inline(h[2])}</${tag}>`);
      i++;
    } else if (/^---+$/.test(line)) {
      html.push("<hr>");
      i++;
    } else if (line.startsWith(">")) {
      const q: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) q.push(lines[i++].replace(/^\s*>\s?/, ""));
      html.push(`<blockquote><p>${q.map(inline).join("<br>")}</p></blockquote>`);
    } else if (/^([-*]|\d+[.)])\s/.test(line)) {
      const ordered = /^\d/.test(line);
      const item = ordered ? /^\s*\d+[.)]\s+/ : /^\s*[-*]\s+/;
      const li: string[] = [];
      while (i < lines.length && item.test(lines[i])) li.push(`<li>${inline(lines[i++].replace(item, ""))}</li>`);
      // Línea que parece lista pero no calza (p. ej. "- " sin texto): no quedarse pegado
      if (!li.length) li.push(`<li>${inline(lines[i++])}</li>`);
      html.push(ordered ? `<ol>${li.join("")}</ol>` : `<ul>${li.join("")}</ul>`);
    } else {
      const p = [lines[i++].trim()];
      while (i < lines.length && lines[i].trim() && !isBlock(lines[i].trim())) p.push(lines[i++].trim());
      html.push(`<p>${p.map(inline).join("<br>")}</p>`);
    }
  }
  return { html: html.join("\n"), toc };
}

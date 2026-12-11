// @ts-nocheck
// KOPIE tools/text.mjs z repozitáře webu NEKOPU – při změně upravit oba soubory stejně.
// Převod textu článku (jednoduchý Markdown) na HTML webu NEKOPU.
// STEJNÝ soubor používá THOWT editor pro náhled (lib/nekopu/text.ts) – při změně upravit oba.
//
// Podporované bloky (oddělené prázdným řádkem):
//   ## Nadpis                      → <h2>
//   ### Podnadpis                  → <h3>
//   - položka / 1. položka         → odrážkový / číslovaný seznam
//   ![popis fotky](/assets/blog/x.jpg "popisek pod fotkou")
//                                  → fotka (dvě fotky pod sebou bez prázdného řádku = dvojice vedle sebe)
//   Tabulka: Nadpis tabulky        → srovnávací tabulka, další řádky: | A | B |, oddělovač |---|---|
//   ostatní                        → odstavec
// V textu: **tučně**, *kurzíva*, [odkaz](/rizene-protlaky/) – adresy začínající "/" vedou v rámci webu.

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escAttr = (s) => esc(s).replace(/"/g, "&quot;");

/** Adresa v rámci webu ("/x/") → relativní k umístění stránky (prefix např. "../../"). */
export function odkaz(url, prefix) {
  if (url.startsWith("/") && !url.startsWith("//")) return prefix + url.slice(1);
  if (/^(https?:\/\/|mailto:|tel:|#)/i.test(url)) return url;
  return "#"; // jiné adresy (např. javascript:) nepouštíme
}

export function inline(text, prefix) {
  let out = "";
  let i = 0;
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*/g;
  let m;
  while ((m = re.exec(text))) {
    out += esc(text.slice(i, m.index));
    if (m[1] !== undefined) out += `<a href="${escAttr(odkaz(m[2], prefix))}">${inline(m[1], prefix)}</a>`;
    else if (m[3] !== undefined) out += `<strong>${inline(m[3], prefix)}</strong>`;
    else out += `<em>${inline(m[4], prefix)}</em>`;
    i = m.index + m[0].length;
  }
  return out + esc(text.slice(i));
}

const OBR = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/;

/** Rozdělí text na bloky; vrátí i seznam použitých obrázků. */
export function bloky(md) {
  const radky = String(md).replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  let buf = [];
  const flush = () => {
    if (buf.length) out.push(buf);
    buf = [];
  };
  for (const r of radky) {
    if (r.trim() === "") flush();
    else buf.push(r.trimEnd());
  }
  flush();
  return out;
}

export function obrazkyVTextu(md) {
  const res = [];
  for (const b of bloky(md)) for (const r of b) {
    const m = r.trim().match(OBR);
    if (m) res.push({ alt: m[1], src: m[2], popisek: m[3] || "" });
  }
  return res;
}

/**
 * @param {string} md
 * @param {{prefix: string, rozmer?: (src: string) => [number, number] | null}} o
 */
export function textNaHtml(md, o) {
  const { prefix, rozmer = () => null } = o;
  const img = (m) => {
    const [, alt, src, popisek] = m;
    const wh = rozmer(src);
    const size = wh ? ` width="${wh[0]}" height="${wh[1]}"` : "";
    return { tag: `<img src="${escAttr(odkaz(src, prefix))}"${size} alt="${escAttr(alt)}" loading="lazy">`, popisek };
  };
  const html = [];
  for (const b of bloky(md)) {
    const prvni = b[0].trim();
    let m;
    if ((m = prvni.match(/^(#{2,3})\s+(.*)$/)) && b.length === 1) {
      const h = m[1].length;
      html.push(`<h${h}>${inline(m[2], prefix)}</h${h}>`);
    } else if (b.every((r) => OBR.test(r.trim()))) {
      const obr = b.map((r) => img(r.trim().match(OBR)));
      if (obr.length === 1) {
        const { tag, popisek } = obr[0];
        html.push(`<figure class="photo-slot">\n  ${tag}${popisek ? `\n  <figcaption>${inline(popisek, prefix)}</figcaption>` : ""}\n</figure>`);
      } else {
        html.push(
          `<div class="photo-pair">\n` +
            obr
              .map(({ tag, popisek }) => `<figure class="photo-slot">${tag}${popisek ? `<figcaption>${inline(popisek, prefix)}</figcaption>` : ""}</figure>`)
              .join("\n") +
            `\n</div>`,
        );
      }
    } else if (b.every((r) => /^\s*[-*]\s+/.test(r))) {
      html.push(`<ul>\n${b.map((r) => `<li>${inline(r.replace(/^\s*[-*]\s+/, ""), prefix)}</li>`).join("\n")}\n</ul>`);
    } else if (b.every((r) => /^\s*\d+[.)]\s+/.test(r))) {
      html.push(`<ol>\n${b.map((r) => `<li>${inline(r.replace(/^\s*\d+[.)]\s+/, ""), prefix)}</li>`).join("\n")}\n</ol>`);
    } else if (/^Tabulka:/i.test(prvni) || b.every((r) => r.trim().startsWith("|"))) {
      let caption = "";
      let rows = b;
      if (/^Tabulka:/i.test(prvni)) {
        caption = prvni.replace(/^Tabulka:\s*/i, "");
        rows = b.slice(1);
      }
      const cells = (r) => r.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
      const data = rows.filter((r) => !/^\s*\|?\s*:?-{2,}/.test(r)).map(cells);
      const [head, ...body] = data;
      html.push(
        `<div class="table-wrap">\n<table class="compare">\n` +
          (caption ? `<caption>${inline(caption, prefix)}</caption>\n` : "") +
          (head ? `<thead><tr>${head.map((c) => `<th scope="col">${inline(c, prefix)}</th>`).join("")}</tr></thead>\n` : "") +
          `<tbody>\n${body.map((r) => `<tr>${r.map((c) => `<td>${inline(c, prefix)}</td>`).join("")}</tr>`).join("\n")}\n</tbody>\n` +
          `</table>\n</div>`,
      );
    } else {
      html.push(`<p>${inline(b.map((r) => r.trim()).join(" "), prefix)}</p>`);
    }
  }
  return html.join("\n");
}

/** Odhad doby čtení (min) – ~180 slov za minutu, aspoň 1. */
export function dobaCteni(...texty) {
  const slova = texty.join(" ").replace(/!\[[^\]]*\]\([^)]*\)/g, " ").split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w)).length;
  return Math.max(1, Math.round(slova / 180));
}

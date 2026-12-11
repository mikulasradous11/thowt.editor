import "server-only";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { commitniSoubory, nactiSoubor, seznamSlozky } from "../github";
import { obrazkyVTextu } from "../nekopu/text";
import type { ModulBlog, Web } from "../weby";

/**
 * Blog webu se generátorem (NEKOPU): článek = content/blog/<adresa>.md s hlavičkou a textem.
 * Formát musí odpovídat generátoru webu (tools/build.mjs → nactiClanky).
 */

export type Clanek = {
  slug: string;
  titulek: string;
  seo_titulek: string;
  popis: string;
  perex: string;
  upoutavka: string;
  datum: string;
  upraveno: string;
  cteni: string;
  obrazek: string;
  obrazek_alt: string;
  stav: "zverejneno" | "koncept";
  vytvoreno: string;
  upravil: string;
  telo: string;
};

export const PORADI_POLI = [
  "titulek", "seo_titulek", "popis", "perex", "upoutavka", "datum", "upraveno", "cteni",
  "obrazek", "obrazek_alt", "stav", "vytvoreno", "upravil",
] as const;

export const LIMITY = { titulek: 140, seo_titulek: 70, popis: 170, perex: 700, upoutavka: 240, obrazek_alt: 200, telo: 60000 };

export class BlogChyba extends Error {}

export function rozeber(slug: string, raw: string): Clanek {
  const t = raw.replace(/\r\n?/g, "\n");
  const m = t.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  const a: Record<string, string> = {};
  if (m) {
    for (const r of m[1].split("\n")) {
      const i = r.indexOf(":");
      if (i > 0) a[r.slice(0, i).trim()] = r.slice(i + 1).trim();
    }
  }
  return {
    slug,
    titulek: a.titulek ?? "",
    seo_titulek: a.seo_titulek ?? "",
    popis: a.popis ?? "",
    perex: a.perex ?? "",
    upoutavka: a.upoutavka ?? "",
    datum: a.datum ?? "",
    upraveno: a.upraveno ?? "",
    cteni: a.cteni ?? "",
    obrazek: a.obrazek ?? "",
    obrazek_alt: a.obrazek_alt ?? "",
    stav: a.stav === "zverejneno" ? "zverejneno" : "koncept",
    vytvoreno: a.vytvoreno ?? "",
    upravil: a.upravil ?? "",
    telo: (m ? m[2] : t).trim(),
  };
}

export function sestav(c: Clanek): string {
  const radek = (v: string) => v.replace(/[\r\n]+/g, " ").trim();
  const hlava = PORADI_POLI.filter((k) => radek(c[k] ?? "") !== "").map((k) => `${k}: ${radek(c[k])}`);
  return `---\n${hlava.join("\n")}\n---\n\n${c.telo.replace(/\r\n?/g, "\n").trim()}\n`;
}

/** Adresa článku z titulku: malá písmena bez diakritiky, pomlčky. */
export function adresaZTitulku(titulek: string): string {
  return (
    titulek
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 70)
      .replace(/-+$/g, "") || "clanek"
  );
}

const DATUM = /^\d{4}-\d{2}-\d{2}$/;

/** Kontrola před uložením – stejná pravidla jako generátor webu (zveřejněný článek musí být úplný). */
export function zkontroluj(c: Clanek) {
  for (const [k, max] of Object.entries(LIMITY)) {
    const v = (c as any)[k] as string;
    if (v && v.length > max) throw new BlogChyba(`Pole „${k}“ je moc dlouhé (max. ${max} znaků).`);
  }
  if (!c.titulek.trim()) throw new BlogChyba("Vyplňte titulek článku.");
  if (c.datum && !DATUM.test(c.datum)) throw new BlogChyba("Datum musí být ve tvaru RRRR-MM-DD.");
  if (c.cteni && !/^\d{1,2}$/.test(c.cteni)) throw new BlogChyba("Doba čtení je počet minut.");
  if (c.obrazek && !c.obrazek.startsWith("/")) throw new BlogChyba("Neplatná úvodní fotka.");
  for (const o of obrazkyVTextu(c.telo)) {
    if (!o.src.startsWith("/")) throw new BlogChyba(`Fotka ${o.src}: vložte ji přes tlačítko Fotka.`);
    if (!o.alt.trim()) throw new BlogChyba(`Fotka ${o.src} nemá popis. Doplňte ho do hranatých závorek ![popis](…).`);
  }
  if (c.stav === "zverejneno") {
    const chybi = [
      !c.perex.trim() && "perex",
      !DATUM.test(c.datum) && "datum",
      !c.obrazek && "úvodní fotka",
      !c.obrazek_alt.trim() && "popis úvodní fotky",
      !c.telo.trim() && "text článku",
    ].filter(Boolean);
    if (chybi.length) throw new BlogChyba(`Ke zveřejnění chybí: ${chybi.join(", ")}. Jinak uložte jako koncept.`);
  }
}

export async function seznamClanku(w: Web, m: ModulBlog): Promise<Clanek[]> {
  const soubory = (await seznamSlozky(w.owner, w.repo, w.vetev(), m.slozka)).filter((f) => f.type === "file" && f.name.endsWith(".md"));
  const clanky = await Promise.all(
    soubory.map(async (f) => {
      const raw = await nactiSoubor(w.owner, w.repo, w.vetev(), f.path);
      return raw ? rozeber(f.name.slice(0, -3), raw.toString("utf8")) : null;
    }),
  );
  return clanky
    .filter((c): c is Clanek => !!c)
    .sort((x, y) => (y.datum + y.vytvoreno).localeCompare(x.datum + x.vytvoreno));
}

export async function nactiClanek(w: Web, m: ModulBlog, slug: string): Promise<Clanek | null> {
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  const raw = await nactiSoubor(w.owner, w.repo, w.vetev(), `${m.slozka}/${slug}.md`);
  return raw ? rozeber(slug, raw.toString("utf8")) : null;
}

export async function ulozClanek(opts: { w: Web; m: ModulBlog; c: Clanek; autor: string; zprava: string }) {
  return commitniSoubory({
    owner: opts.w.owner,
    repo: opts.w.repo,
    vetev: opts.w.vetev(),
    soubory: [{ cesta: `${opts.m.slozka}/${opts.c.slug}.md`, obsah: Buffer.from(sestav(opts.c), "utf8") }],
    zprava: opts.zprava,
    autor: { name: `${opts.autor} přes THOWT editor`, email: "editor@thowt.cz" },
  });
}

export async function smazClanek(opts: { w: Web; m: ModulBlog; slug: string; autor: string; zprava: string }) {
  return commitniSoubory({
    owner: opts.w.owner,
    repo: opts.w.repo,
    vetev: opts.w.vetev(),
    soubory: [],
    smazat: [`${opts.m.slozka}/${opts.slug}.md`],
    zprava: opts.zprava,
    autor: { name: `${opts.autor} přes THOWT editor`, email: "editor@thowt.cz" },
  });
}

// ------------------------------------------------------------------ fotky
export const MAX_FOTKA_VSTUP = 4 * 1024 * 1024;

/** Fotka do článku: otočit podle EXIF, zmenšit na max. 1600 px, JPEG ~ 200–500 kB. */
export async function pripravFotku(vstup: Buffer): Promise<{ jpg: Buffer; sirka: number; vyska: number }> {
  if (!vstup.length) throw new BlogChyba("Soubor je prázdný.");
  if (vstup.length > MAX_FOTKA_VSTUP) throw new BlogChyba("Fotka je moc velká (max. 4 MB).");
  let meta;
  try {
    meta = await sharp(vstup, { limitInputPixels: 60_000_000 }).metadata();
  } catch {
    throw new BlogChyba("Soubor není fotka, kterou umíme přečíst (použijte JPG nebo PNG).");
  }
  if (!meta.format || !["jpeg", "png", "webp", "heif"].includes(meta.format)) throw new BlogChyba("Nepodporovaný formát fotky.");
  const { data, info } = await sharp(vstup, { limitInputPixels: 60_000_000 })
    .rotate()
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer({ resolveWithObject: true });
  if (info.width < 300 || info.height < 200) throw new BlogChyba("Fotka je moc malá.");
  return { jpg: data, sirka: info.width, vyska: info.height };
}

export async function nahrajFotku(opts: { w: Web; m: ModulBlog; vstup: Buffer; nazev: string; autor: string }) {
  const { jpg, sirka, vyska } = await pripravFotku(opts.vstup);
  const zaklad = adresaZTitulku(opts.nazev.replace(/\.[a-z0-9]+$/i, "")).slice(0, 40) || "fotka";
  const soubor = `${zaklad}-${randomBytes(3).toString("hex")}.jpg`;
  const commit = await commitniSoubory({
    owner: opts.w.owner,
    repo: opts.w.repo,
    vetev: opts.w.vetev(),
    soubory: [{ cesta: `${opts.m.fotky}/${soubor}`, obsah: jpg }],
    zprava: `Fotka do blogu: ${soubor} (${opts.autor} přes THOWT editor)`,
    autor: { name: `${opts.autor} přes THOWT editor`, email: "editor@thowt.cz" },
  });
  return { web: `${opts.m.fotkyWeb}${soubor}`, sirka, vyska, commit };
}

export type Fotka = { web: string; repo: string; nazev: string };

/** Fotky, ze kterých jde vybírat (úvodní fotka, vložení do textu). */
export async function galerie(w: Web, m: ModulBlog): Promise<Fotka[]> {
  const sady = await Promise.all(
    m.galerie.map(async (g) => {
      const re = new RegExp(g.vzor ?? "\\.(jpe?g|png|webp)$", "i");
      return (await seznamSlozky(w.owner, w.repo, w.vetev(), g.cesta))
        .filter((f) => f.type === "file" && re.test(f.name))
        .map((f) => ({ web: g.web + f.name, repo: f.path, nazev: f.name }));
    }),
  );
  return sady.flat();
}

/** Převod webové cesty fotky (/assets/blog/x.jpg) na cestu v repozitáři – jen pro povolené složky. */
export function repoCestaFotky(m: ModulBlog, web: string): string | null {
  if (!/^\/[\w./-]+\.(jpe?g|png|webp)$/i.test(web) || web.includes("..")) return null;
  for (const g of m.galerie) if (web.startsWith(g.web) && !web.slice(g.web.length).includes("/")) return g.cesta + "/" + web.slice(g.web.length);
  return null;
}

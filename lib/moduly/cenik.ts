import "server-only";
import { commitniSoubory, nactiSoubor } from "../github";
import type { ModulCenik, Web } from "../weby";

/** Ceník webu se generátorem (NEKOPU): content/cenik.json – stejná pravidla jako tools/build.mjs (nactiCenik). */

export type Radek = { nazev: string; ceny: (number | null)[] };
export type Tabulka = {
  id: string;
  nazev: string;
  popis: string;
  prvni_sloupec: string;
  sloupce: string[];
  radky: Radek[];
  doprava: number | null;
  minimum: number | null;
  poznamka: string;
};
export type Cenik = { _popis?: string; rok: number; tabulky: Tabulka[]; [k: string]: unknown };

export class CenikChyba extends Error {}

export async function nactiCenik(w: Web, m: ModulCenik): Promise<Cenik> {
  const raw = await nactiSoubor(w.owner, w.repo, w.vetev(), m.cesta);
  if (!raw) throw new CenikChyba(`V repozitáři chybí ${m.cesta}.`);
  try {
    return JSON.parse(raw.toString("utf8"));
  } catch {
    throw new CenikChyba(`${m.cesta} není platný JSON.`);
  }
}

const cena = (x: unknown) => x === null || (Number.isInteger(x) && (x as number) > 0 && (x as number) < 1_000_000);

/** Úklid a kontrola ceníku z formuláře. id tabulek a jejich pořadí se nemění (na id odkazují stránky webu). */
export function zkontroluj(novy: Cenik, puvodni: Cenik): Cenik {
  if (!Number.isInteger(novy.rok) || novy.rok < 2020 || novy.rok > 2100) throw new CenikChyba("Neplatný rok ceníku.");
  const ids = puvodni.tabulky.map((t) => t.id);
  if (novy.tabulky.length !== ids.length || novy.tabulky.some((t, i) => t.id !== ids[i])) throw new CenikChyba("Tabulky ceníku nejde přidávat ani odebírat.");
  const tabulky = novy.tabulky.map((t, i) => {
    const p = puvodni.tabulky[i];
    const txt = (s: unknown, max: number, co: string) => {
      const v = String(s ?? "").replace(/\s+/g, " ").trim();
      if (v.length > max) throw new CenikChyba(`${p.nazev}: ${co} je moc dlouhé.`);
      return v;
    };
    const nazev = txt(t.nazev, 80, "název");
    if (!nazev) throw new CenikChyba(`Tabulka ${p.nazev} musí mít název.`);
    const sloupce = (t.sloupce ?? []).map((s) => txt(s, 40, "záhlaví sloupce"));
    if (!sloupce.length || sloupce.some((s) => !s)) throw new CenikChyba(`${nazev}: vyplňte záhlaví všech sloupců.`);
    if (!t.radky?.length) throw new CenikChyba(`${nazev}: tabulka musí mít aspoň jeden řádek.`);
    const radky = t.radky.map((r) => {
      const n = txt(r.nazev, 60, "název řádku");
      if (!n) throw new CenikChyba(`${nazev}: vyplňte název každého řádku.`);
      if (r.ceny.length !== sloupce.length) throw new CenikChyba(`${nazev}, ${n}: počet cen nesedí se sloupci.`);
      if (!r.ceny.every(cena)) throw new CenikChyba(`${nazev}, ${n}: ceny musí být celá kladná čísla (nebo prázdné = „—“).`);
      return { nazev: n, ceny: r.ceny };
    });
    if (!radky.some((r) => r.ceny.some((x) => x !== null))) throw new CenikChyba(`${nazev}: tabulka nemá žádnou cenu.`);
    const cislo = (x: unknown, co: string) => {
      if (p[co as "doprava"] === null) return null; // pole se u téhle tabulky nepoužívá
      if (!Number.isInteger(x) || (x as number) < 0) throw new CenikChyba(`${nazev}: ${co === "doprava" ? "doprava" : "minimální cena"} musí být celé číslo.`);
      return x as number;
    };
    return {
      id: p.id,
      nazev,
      popis: txt(t.popis, 80, "popis"),
      prvni_sloupec: txt(t.prvni_sloupec, 40, "záhlaví prvního sloupce") || p.prvni_sloupec,
      sloupce,
      radky,
      doprava: cislo(t.doprava, "doprava"),
      minimum: cislo(t.minimum, "minimum"),
      poznamka: txt(t.poznamka, 400, "poznámka"),
    };
  });
  return { ...puvodni, rok: novy.rok, tabulky };
}

export async function ulozCenik(opts: { w: Web; m: ModulCenik; cenik: Cenik; autor: string; zprava: string }) {
  return commitniSoubory({
    owner: opts.w.owner,
    repo: opts.w.repo,
    vetev: opts.w.vetev(),
    soubory: [{ cesta: opts.m.cesta, obsah: Buffer.from(JSON.stringify(opts.cenik, null, 2) + "\n", "utf8") }],
    zprava: opts.zprava,
    autor: { name: `${opts.autor} přes THOWT editor`, email: "editor@thowt.cz" },
  });
}

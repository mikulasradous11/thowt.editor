import "server-only";
import { commitniSoubory, nactiSoubor } from "../github";
import type { ModulOznameni, Web } from "../weby";

/**
 * Lišty s oznámením. Zdrojem pravdy je JSON v repozitáři webu (např. src/content/oznameni.json);
 * web z něj při sestavení udělá lišty a podle data návštěvníka ukáže tu aktuální.
 * Formát musí odpovídat kontrole v build.py webu (load_notices).
 */

export type Texty = Record<string, string>;

export type Lista = {
  id: string;
  zapnuto: boolean;
  od: string; // RRRR-MM-DD
  do: string; // RRRR-MM-DD, včetně
  nadpis: Texty;
  text: Texty;
  upraveno?: string;
  upravil?: string;
};

export const MAX_NADPIS = 120;
export const MAX_TEXT = 600;

export class ListaChyba extends Error {}

type Soubor = { _popis?: string; oznameni: Lista[]; [k: string]: unknown };

const POPIS =
  "Lišty s oznámením na webu. Spravuje je THOWT editor (Oznámení). Zobrazí se jen zapnutá lišta, a jen od data 'od' do data 'do' včetně (podle data návštěvníka). Když se termíny překrývají, ukáže se ta s dřívějším 'od'. Prázdný překlad = použije se čeština.";

/** Dnešní datum v Česku (RRRR-MM-DD). */
export function dnes(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague" }).format(new Date());
}

export type Stav = "aktivni" | "naplanovano" | "skoncilo" | "vypnuto";

export function stavListy(l: Lista, d = dnes()): Stav {
  if (!l.zapnuto) return "vypnuto";
  if (l.do < d) return "skoncilo";
  if (l.od > d) return "naplanovano";
  return "aktivni";
}

/** Která lišta je na webu dnes opravdu vidět (stejné pravidlo jako app.js webu). */
export function zobrazenaDnes(listy: Lista[], d = dnes()): string | null {
  const akt = listy.filter((l) => stavListy(l, d) === "aktivni").sort((a, b) => (a.od + a.id).localeCompare(b.od + b.id));
  return akt[0]?.id ?? null;
}

export async function nactiListy(w: Web, m: ModulOznameni): Promise<{ soubor: Soubor; listy: Lista[] }> {
  const raw = await nactiSoubor(w.owner, w.repo, w.vetev(), m.cesta);
  if (!raw) return { soubor: { _popis: POPIS, oznameni: [] }, listy: [] };
  let soubor: Soubor;
  try {
    soubor = JSON.parse(raw.toString("utf8"));
  } catch {
    throw new ListaChyba(`Soubor ${m.cesta} v repozitáři není platný JSON.`);
  }
  if (!Array.isArray(soubor.oznameni)) soubor.oznameni = [];
  return { soubor, listy: soubor.oznameni };
}

const DATUM = /^\d{4}-\d{2}-\d{2}$/;
const platneDatum = (s: string) => DATUM.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z")) && new Date(s + "T00:00:00Z").toISOString().startsWith(s);

/** Úklid a kontrola vstupu z formuláře. Vrací lištu bez id (to doplní uložení). */
export function zkontroluj(vstup: Omit<Lista, "id">, m: ModulOznameni): Omit<Lista, "id"> {
  const jazyky = m.jazyky.map((j) => j.kod);
  const cisti = (s: unknown) => String(s ?? "").replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").trim();
  const nadpis: Texty = {};
  const text: Texty = {};
  for (const j of jazyky) {
    nadpis[j] = cisti(vstup.nadpis?.[j]).replace(/\n+/g, " ");
    text[j] = cisti(vstup.text?.[j]).replace(/\n{3,}/g, "\n\n");
    if (nadpis[j].length > MAX_NADPIS) throw new ListaChyba(`Nadpis (${j}) je moc dlouhý, max. ${MAX_NADPIS} znaků.`);
    if (text[j].length > MAX_TEXT) throw new ListaChyba(`Text (${j}) je moc dlouhý, max. ${MAX_TEXT} znaků.`);
  }
  if (!nadpis[jazyky[0]] && !text[jazyky[0]]) throw new ListaChyba("Vyplňte aspoň český nadpis nebo text.");
  if (!platneDatum(vstup.od)) throw new ListaChyba("Vyberte datum, od kdy se má lišta zobrazovat.");
  if (!platneDatum(vstup.do)) throw new ListaChyba("Vyberte datum, do kdy se má lišta zobrazovat.");
  if (vstup.od > vstup.do) throw new ListaChyba("Datum „od“ je až po datu „do“.");
  return { zapnuto: !!vstup.zapnuto, od: vstup.od, do: vstup.do, nadpis, text };
}

/** Čitelné id z nadpisu a data (např. „svatky-2026-12-24“), unikátní v rámci souboru. */
export function noveId(nadpis: string, od: string, existujici: string[]): string {
  const zaklad =
    nadpis
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40)
      .replace(/-+$/g, "") || "lista";
  let id = `${zaklad}-${od}`.slice(0, 60);
  for (let i = 2; existujici.includes(id); i++) id = `${zaklad}-${od}-${i}`.slice(0, 60);
  return id;
}

export async function ulozListy(opts: {
  w: Web;
  m: ModulOznameni;
  soubor: Soubor;
  listy: Lista[];
  zprava: string;
  autor: string;
}): Promise<{ sha: string; url: string }> {
  const serazene = [...opts.listy].sort((a, b) => (a.od + a.id).localeCompare(b.od + b.id));
  const obsah = { ...opts.soubor, _popis: opts.soubor._popis ?? POPIS, oznameni: serazene };
  return commitniSoubory({
    owner: opts.w.owner,
    repo: opts.w.repo,
    vetev: opts.w.vetev(),
    soubory: [{ cesta: opts.m.cesta, obsah: Buffer.from(JSON.stringify(obsah, null, 2) + "\n", "utf8") }],
    zprava: opts.zprava,
    autor: { name: `${opts.autor} přes THOWT editor`, email: "editor@thowt.cz" },
  });
}

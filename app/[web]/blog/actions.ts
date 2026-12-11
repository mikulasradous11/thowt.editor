"use server";

import { vyzadujWeb } from "@/lib/auth";
import { q } from "@/lib/db";
import { GitHubChyba } from "@/lib/github";
import {
  adresaZTitulku, BlogChyba, nactiClanek, nahrajFotku, seznamClanku, smazClanek, ulozClanek, zkontroluj, type Clanek,
} from "@/lib/moduly/blog";
import { modulBlog } from "@/lib/weby";

export type Stav = { chyba?: string; ok?: boolean; slug?: string };
export type Data = Omit<Clanek, "slug" | "upravil" | "vytvoreno" | "upraveno">;

function chyba(e: unknown, kde: string): Stav {
  if (e instanceof BlogChyba) return { chyba: e.message };
  console.error(kde, e);
  if (e instanceof GitHubChyba) return { chyba: "Nepodařilo se uložit na GitHub. Zkuste to za chvíli znovu." };
  return { chyba: "Něco se pokazilo. Zkuste to znovu." };
}

const dnes = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague" }).format(new Date());

/** Nový článek (puvodni = null) nebo úprava. Adresa (slug) se po vytvoření nemění – kvůli odkazům a vyhledávačům. */
export async function ulozitClanek(web: string, puvodni: string | null, data: Data): Promise<Stav> {
  const { u, w } = await vyzadujWeb(web);
  const m = modulBlog(w);
  if (!m) return { chyba: "Tento web nemá blog." };
  try {
    let c: Clanek;
    if (puvodni) {
      const stary = await nactiClanek(w, m, puvodni);
      if (!stary) return { chyba: "Článek mezitím zmizel (možná ho někdo smazal)." };
      c = { ...stary, ...data, slug: puvodni, upravil: u.name };
      if (c.stav === "zverejneno") c.upraveno = stary.stav === "zverejneno" ? dnes() : stary.upraveno || c.datum;
    } else {
      const existujici = (await seznamClanku(w, m)).map((x) => x.slug);
      const zaklad = adresaZTitulku(data.titulek);
      let slug = zaklad;
      for (let i = 2; existujici.includes(slug); i++) slug = `${zaklad}-${i}`;
      c = { ...data, slug, upravil: u.name, vytvoreno: new Date().toISOString().replace(/\.\d+Z$/, "Z"), upraveno: "" };
    }
    if (c.stav === "zverejneno" && !c.datum) c.datum = dnes();
    zkontroluj(c);
    const akce = !puvodni ? "Nový článek" : c.stav === "zverejneno" ? "Úprava článku" : "Koncept článku";
    const commit = await ulozClanek({ w, m, c, autor: u.name, zprava: `${akce}: ${c.titulek} (${u.name} přes THOWT editor)` });
    await q(
      "INSERT INTO changes (site, module, user_id, user_name, summary, commit_sha, commit_url) VALUES ($1, 'blog', $2, $3, $4, $5, $6)",
      [w.slug, u.id, u.name, `${akce}${c.stav === "koncept" ? " (koncept)" : ""}: ${c.titulek}`, commit.sha, commit.url],
    );
    return { ok: true, slug: c.slug };
  } catch (e) {
    return chyba(e, "ulozitClanek");
  }
}

export async function smazatClanek(web: string, slug: string): Promise<Stav> {
  const { u, w } = await vyzadujWeb(web);
  const m = modulBlog(w);
  if (!m) return { chyba: "Tento web nemá blog." };
  try {
    const c = await nactiClanek(w, m, slug);
    if (!c) return { ok: true };
    const commit = await smazClanek({ w, m, slug, autor: u.name, zprava: `Smazaný článek: ${c.titulek} (${u.name} přes THOWT editor)` });
    await q(
      "INSERT INTO changes (site, module, user_id, user_name, summary, commit_sha, commit_url) VALUES ($1, 'blog', $2, $3, $4, $5, $6)",
      [w.slug, u.id, u.name, `Smazaný článek: ${c.titulek}`, commit.sha, commit.url],
    );
    return { ok: true };
  } catch (e) {
    return chyba(e, "smazatClanek");
  }
}

export type StavFotky = { chyba?: string; web?: string };

export async function nahratFotku(web: string, fd: FormData): Promise<StavFotky> {
  const { u, w } = await vyzadujWeb(web);
  const m = modulBlog(w);
  if (!m) return { chyba: "Tento web nemá blog." };
  const f = fd.get("fotka");
  if (!(f instanceof File) || !f.size) return { chyba: "Vyberte fotku." };
  try {
    const r = await nahrajFotku({ w, m, vstup: Buffer.from(await f.arrayBuffer()), nazev: f.name, autor: u.name });
    return { web: r.web };
  } catch (e) {
    const s = chyba(e, "nahratFotku");
    return { chyba: s.chyba };
  }
}

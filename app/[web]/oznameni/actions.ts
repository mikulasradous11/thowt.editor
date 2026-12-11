"use server";

import { vyzadujWeb } from "@/lib/auth";
import { q } from "@/lib/db";
import { GitHubChyba } from "@/lib/github";
import { ListaChyba, nactiListy, noveId, ulozListy, zkontroluj, type Lista } from "@/lib/moduly/oznameni";
import { modulOznameni } from "@/lib/weby";

export type Stav = { chyba?: string; ok?: boolean };

const kdy = () => new Date().toISOString();

async function zapisZmenu(site: string, userId: number, name: string, summary: string, commit: { sha: string; url: string }) {
  await q(
    "INSERT INTO changes (site, module, user_id, user_name, summary, commit_sha, commit_url) VALUES ($1, 'oznameni', $2, $3, $4, $5, $6)",
    [site, userId, name, summary, commit.sha, commit.url],
  );
}

function chyba(e: unknown, kde: string): Stav {
  if (e instanceof ListaChyba) return { chyba: e.message };
  console.error(kde, e);
  if (e instanceof GitHubChyba) return { chyba: "Nepodařilo se uložit na GitHub. Zkuste to za chvíli znovu, případně dejte vědět správci." };
  return { chyba: "Něco se pokazilo. Zkuste to znovu, případně dejte vědět správci." };
}

/** Nová lišta (id = null) nebo úprava existující. Data posílá formulář jako JSON. */
export async function ulozitListu(slug: string, id: string | null, data: Omit<Lista, "id">): Promise<Stav> {
  const { u, w } = await vyzadujWeb(slug);
  const m = modulOznameni(w);
  if (!m) return { chyba: "Tento web nemá oznámení." };
  try {
    const cista = zkontroluj(data, m);
    const { soubor, listy } = await nactiListy(w, m);
    const nadpis = cista.nadpis[m.jazyky[0].kod] || cista.text[m.jazyky[0].kod].slice(0, 40);
    let nove: Lista[];
    if (id) {
      const puvodni = listy.find((l) => l.id === id);
      if (!puvodni) return { chyba: "Lišta mezitím zmizela (možná ji někdo smazal). Obnovte přehled." };
      nove = listy.map((l) => (l.id === id ? { ...l, ...cista, upraveno: kdy(), upravil: u.name } : l));
    } else {
      const nid = noveId(nadpis, cista.od, listy.map((l) => l.id));
      nove = [...listy, { id: nid, ...cista, upraveno: kdy(), upravil: u.name }];
    }
    const commit = await ulozListy({
      w, m, soubor, listy: nove, autor: u.name,
      zprava: `${id ? "Úprava lišty" : "Nová lišta"}: ${nadpis} (${u.name} přes THOWT editor)`,
    });
    await zapisZmenu(w.slug, u.id, u.name, `${id ? "Upravená" : "Nová"} lišta: ${nadpis}`, commit);
    return { ok: true };
  } catch (e) {
    return chyba(e, "ulozitListu");
  }
}

export async function prepnoutListu(slug: string, id: string): Promise<Stav> {
  const { u, w } = await vyzadujWeb(slug);
  const m = modulOznameni(w);
  if (!m) return { chyba: "Tento web nemá oznámení." };
  try {
    const { soubor, listy } = await nactiListy(w, m);
    const l = listy.find((x) => x.id === id);
    if (!l) return { chyba: "Lišta mezitím zmizela. Obnovte přehled." };
    const zapnout = !l.zapnuto;
    const nadpis = l.nadpis?.[m.jazyky[0].kod] || id;
    const commit = await ulozListy({
      w, m, soubor, autor: u.name,
      listy: listy.map((x) => (x.id === id ? { ...x, zapnuto: zapnout, upraveno: kdy(), upravil: u.name } : x)),
      zprava: `Lišta ${zapnout ? "zapnuta" : "vypnuta"}: ${nadpis} (${u.name} přes THOWT editor)`,
    });
    await zapisZmenu(w.slug, u.id, u.name, `Lišta ${zapnout ? "zapnuta" : "vypnuta"}: ${nadpis}`, commit);
    return { ok: true };
  } catch (e) {
    return chyba(e, "prepnoutListu");
  }
}

export async function smazatListu(slug: string, id: string): Promise<Stav> {
  const { u, w } = await vyzadujWeb(slug);
  const m = modulOznameni(w);
  if (!m) return { chyba: "Tento web nemá oznámení." };
  try {
    const { soubor, listy } = await nactiListy(w, m);
    const l = listy.find((x) => x.id === id);
    if (!l) return { ok: true };
    const nadpis = l.nadpis?.[m.jazyky[0].kod] || id;
    const commit = await ulozListy({
      w, m, soubor, autor: u.name,
      listy: listy.filter((x) => x.id !== id),
      zprava: `Smazaná lišta: ${nadpis} (${u.name} přes THOWT editor)`,
    });
    await zapisZmenu(w.slug, u.id, u.name, `Smazaná lišta: ${nadpis}`, commit);
    return { ok: true };
  } catch (e) {
    return chyba(e, "smazatListu");
  }
}

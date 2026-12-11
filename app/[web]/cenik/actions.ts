"use server";

import { vyzadujWeb } from "@/lib/auth";
import { q } from "@/lib/db";
import { GitHubChyba } from "@/lib/github";
import { CenikChyba, nactiCenik, ulozCenik, zkontroluj, type Cenik } from "@/lib/moduly/cenik";
import { modulCenik } from "@/lib/weby";

export type Stav = { chyba?: string; ok?: boolean };

export async function ulozitCenik(web: string, data: Cenik): Promise<Stav> {
  const { u, w } = await vyzadujWeb(web);
  const m = modulCenik(w);
  if (!m) return { chyba: "Tento web nemá ceník." };
  try {
    const puvodni = await nactiCenik(w, m);
    const cenik = zkontroluj(data, puvodni);
    if (JSON.stringify(cenik) === JSON.stringify(puvodni)) return { ok: true };
    const commit = await ulozCenik({ w, m, cenik, autor: u.name, zprava: `Úprava ceníku ${cenik.rok} (${u.name} přes THOWT editor)` });
    await q(
      "INSERT INTO changes (site, module, user_id, user_name, summary, commit_sha, commit_url) VALUES ($1, 'cenik', $2, $3, $4, $5, $6)",
      [w.slug, u.id, u.name, `Úprava ceníku ${cenik.rok}`, commit.sha, commit.url],
    );
    return { ok: true };
  } catch (e) {
    if (e instanceof CenikChyba) return { chyba: e.message };
    console.error("ulozitCenik", e);
    if (e instanceof GitHubChyba) return { chyba: "Nepodařilo se uložit na GitHub. Zkuste to za chvíli znovu." };
    return { chyba: "Něco se pokazilo. Zkuste to znovu." };
  }
}

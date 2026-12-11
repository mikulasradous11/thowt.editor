"use server";

import { vyzadujWeb } from "@/lib/auth";
import { q } from "@/lib/db";
import { commitniSoubory, GitHubChyba } from "@/lib/github";
import { MenuChyba, upravMenu } from "@/lib/moduly/menu";
import { modulMenu } from "@/lib/weby";

export type Stav = { chyba?: string; ok?: string; cas?: number };

export async function zverejnitMenu(slug: string, _: Stav, fd: FormData): Promise<Stav> {
  const { u, w } = await vyzadujWeb(slug);
  const m = modulMenu(w);
  if (!m) return { chyba: "Tento web nemá týdenní menu." };

  const soubor = fd.get("menu");
  if (!(soubor instanceof File) || soubor.size === 0) return { chyba: "Vyberte obrázek s menu." };

  try {
    const t0 = Date.now();
    const vstup = Buffer.from(await soubor.arrayBuffer());
    const { png, okraje } = await upravMenu(vstup, m);
    const t1 = Date.now();
    const autor = `${u.name} přes THOWT editor`;
    const commit = await commitniSoubory({
      owner: w.owner,
      repo: w.repo,
      vetev: w.vetev(),
      soubory: [m.cesta, ...m.kopie].map((cesta) => ({ cesta, obsah: png })),
      zprava: `Týdenní menu (${u.name} přes THOWT editor)`,
      autor: { name: autor, email: "editor@thowt.cz" },
    });
    console.log(
      `menu ${w.slug}: vstup ${Math.round(vstup.length / 1024)} kB, PNG ${Math.round(png.length / 1024)} kB, úprava ${t1 - t0} ms, GitHub ${Date.now() - t1} ms`,
    );
    await q(
      "INSERT INTO changes (site, module, user_id, user_name, summary, commit_sha, commit_url) VALUES ($1, $2, $3, $4, $5, $6, $7)",
      [w.slug, "tydenni-menu", u.id, u.name, "Nové týdenní menu", commit.sha, commit.url],
    );
    return {
      ok: okraje
        ? `Menu je odeslané. Obrázek měl jiný poměr stran, proto jsme doplnili bílé okraje. Na webu bude ${w.zpozdeni}.`
        : `Menu je odeslané. Na webu bude ${w.zpozdeni}.`,
      cas: Date.now(),
    };
  } catch (e) {
    if (e instanceof MenuChyba) return { chyba: e.message };
    console.error("zverejnitMenu", e);
    if (e instanceof GitHubChyba) return { chyba: "Nepodařilo se uložit menu na GitHub. Zkuste to za chvíli znovu, případně dejte vědět správci." };
    return { chyba: "Něco se pokazilo. Zkuste to znovu, případně dejte vědět správci." };
  }
}

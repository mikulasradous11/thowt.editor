import "server-only";
import { q } from "@/lib/db";
import { WEBY } from "@/lib/weby";

/**
 * Přehled pro správce (Můj účet → Přehled změn, /ucet/zmeny).
 * Čte jen z vlastní databáze (tabulka changes), na GitHub se neptá –
 * pár malých dotazů nad indexem, server to nezatíží.
 */

export type Zmena = {
  id: number;
  site: string;
  module: string;
  user_name: string;
  summary: string;
  commit_url: string | null;
  created_at: Date;
};

const MODULY: Record<string, string> = {
  "tydenni-menu": "Týdenní menu",
  oznameni: "Oznámení",
  blog: "Blog",
  cenik: "Ceník",
  ucty: "Účty",
};

export const nazevWebu = (s: string) => (s === "_ucty" ? "Správa účtů" : WEBY.find((w) => w.slug === s)?.nazev ?? s);
export const nazevModulu = (m: string) => MODULY[m] ?? m;
export const MODULY_FILTR = Object.entries(MODULY).map(([slug, nazev]) => ({ slug, nazev }));

export async function souhrn() {
  const [cisla, weby, lide, posledni] = await Promise.all([
    q<{ d7: number; d30: number; lide30: number }>(
      `SELECT count(*) FILTER (WHERE created_at > now() - interval '7 days')::int AS d7,
              count(*)::int AS d30,
              count(DISTINCT user_id)::int AS lide30
         FROM changes WHERE created_at > now() - interval '30 days' AND site <> '_ucty'`,
    ),
    q<{ site: string; d30: number; posledni: Date | null; kdo: string | null }>(
      `SELECT DISTINCT ON (site) site,
              count(*) FILTER (WHERE created_at > now() - interval '30 days') OVER (PARTITION BY site)::int AS d30,
              created_at AS posledni, user_name AS kdo
         FROM changes WHERE site <> '_ucty'
        ORDER BY site, created_at DESC`,
    ),
    q<{ id: number; name: string; is_admin: boolean; disabled: boolean; last_login_at: Date | null; d30: number; posledni: Date | null }>(
      `SELECT u.id, u.name, u.is_admin, u.disabled, u.last_login_at,
              count(c.id) FILTER (WHERE c.created_at > now() - interval '30 days' AND c.site <> '_ucty')::int AS d30,
              max(c.created_at) FILTER (WHERE c.site <> '_ucty') AS posledni
         FROM users u LEFT JOIN changes c ON c.user_id = u.id
        GROUP BY u.id
        ORDER BY u.disabled, u.last_login_at DESC NULLS LAST, u.name`,
    ),
    q<Zmena>(
      "SELECT id, site, module, user_name, summary, commit_url, created_at FROM changes ORDER BY created_at DESC LIMIT 12",
    ),
  ]);
  const podleWebu = new Map(weby.map((r) => [r.site, r]));
  return {
    cisla: cisla[0] ?? { d7: 0, d30: 0, lide30: 0 },
    weby: WEBY.filter((w) => w.moduly.length > 0).map((w) => ({
      slug: w.slug,
      nazev: w.nazev,
      d30: podleWebu.get(w.slug)?.d30 ?? 0,
      posledni: podleWebu.get(w.slug)?.posledni ?? null,
      kdo: podleWebu.get(w.slug)?.kdo ?? null,
    })),
    lide,
    posledni,
  };
}

export const NA_STRANKU = 50;

export type Filtr = { web?: string; kdo?: number; modul?: string; strana: number };

export async function seznamZmen(f: Filtr) {
  const kde: string[] = [];
  const par: unknown[] = [];
  if (f.web) { par.push(f.web); kde.push(`site = $${par.length}`); }
  if (f.kdo) { par.push(f.kdo); kde.push(`user_id = $${par.length}`); }
  if (f.modul) { par.push(f.modul); kde.push(`module = $${par.length}`); }
  const where = kde.length ? `WHERE ${kde.join(" AND ")}` : "";
  par.push(NA_STRANKU + 1, (f.strana - 1) * NA_STRANKU);
  const radky = await q<Zmena>(
    `SELECT id, site, module, user_name, summary, commit_url, created_at FROM changes ${where}
      ORDER BY created_at DESC LIMIT $${par.length - 1} OFFSET $${par.length}`,
    par,
  );
  return { radky: radky.slice(0, NA_STRANKU), dalsi: radky.length > NA_STRANKU };
}

/** "před 5 min", "včera" … pro rychlou orientaci; přesný čas je v title. */
export function relativne(d: Date | string | null): string {
  if (!d) return "–";
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 60) return "právě teď";
  if (s < 3600) return `před ${Math.floor(s / 60)} min`;
  if (s < 86400) return `před ${Math.floor(s / 3600)} h`;
  const dny = Math.floor(s / 86400);
  if (dny === 1) return "včera";
  if (dny < 30) return `před ${dny} dny`;
  const mes = Math.floor(dny / 30);
  return mes < 12 ? `před ${mes} měs.` : `před ${Math.floor(mes / 12)} r.`;
}

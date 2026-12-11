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

export async function posledniZmeny(n: number) {
  return q<Zmena>(
    "SELECT id, site, module, user_name, summary, commit_url, created_at FROM changes ORDER BY created_at DESC LIMIT $1",
    [n],
  );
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

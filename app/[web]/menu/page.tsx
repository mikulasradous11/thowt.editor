import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { vyzadujWeb } from "@/lib/auth";
import { q } from "@/lib/db";
import { kdy } from "@/lib/cas";
import { modulMenu } from "@/lib/weby";
import { zverejnitMenu } from "./actions";
import NahratMenu from "./NahratMenu";
import Zpet from "@/components/Zpet";

export const metadata: Metadata = { title: "Týdenní menu" };
/** Úprava obrázku + zápis na GitHub (víc volání API) potřebuje rezervu. */
export const maxDuration = 60;

export default async function MenuPage({ params }: { params: Promise<{ web: string }> }) {
  const { web: slug } = await params;
  const { u, w } = await vyzadujWeb(slug);
  const m = modulMenu(w);
  if (!m) notFound();
  const historie = await q<{ id: number; user_name: string; created_at: Date; commit_url: string | null }>(
    "SELECT id, user_name, created_at, commit_url FROM changes WHERE site = $1 AND module = 'tydenni-menu' ORDER BY created_at DESC LIMIT 8",
    [w.slug],
  );
  const vetev = w.vetev();
  return (
    <>
      <Zpet href={`/${w.slug}`} kam={w.nazev} />
      <p className="crumbs"><Link href="/">Moje weby</Link> / <Link href={`/${w.slug}`}>{w.nazev}</Link></p>
      <h1>Týdenní menu</h1>
      {vetev !== "main" && (
        <p className="msg info small">Zkušební režim: změny se ukládají do větve <code>{vetev}</code> a na ostrý web se nedostanou.</p>
      )}
      <NahratMenu
        akce={zverejnitMenu.bind(null, w.slug)}
        sirka={m.sirka}
        vyska={m.vyska}
        aktualniUrl={`/api/${w.slug}/menu`}
        webUrl={w.adresa}
        zpozdeni={w.zpozdeni}
      />
      <div className="panel">
        <h2>Historie</h2>
        {historie.length === 0 ? (
          <p className="muted small">Zatím žádné menu nahrané přes editor.</p>
        ) : (
          <table>
            <tbody>
              {historie.map((h) => (
                <tr key={h.id}>
                  <td>{kdy(h.created_at)}</td>
                  <td>{h.user_name}</td>
                  <td className="small">
                    {u.is_admin && h.commit_url && <a href={h.commit_url} target="_blank" rel="noreferrer">commit ↗</a>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

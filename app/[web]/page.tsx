import Link from "next/link";
import { vyzadujWeb } from "@/lib/auth";
import { q } from "@/lib/db";
import { kdy } from "@/lib/cas";
import Zpet from "@/components/Zpet";

export default async function WebPage({ params }: { params: Promise<{ web: string }> }) {
  const { web: slug } = await params;
  const { u, w } = await vyzadujWeb(slug);
  const zmeny = await q<{ id: number; summary: string; user_name: string; created_at: Date; commit_url: string | null }>(
    "SELECT id, summary, user_name, created_at, commit_url FROM changes WHERE site = $1 ORDER BY created_at DESC LIMIT 10",
    [w.slug],
  );
  return (
    <>
      {(u.is_admin || u.weby.length > 1) && <Zpet href="/" kam="Moje weby" />}
      <p className="crumbs"><Link href="/">Moje weby</Link></p>
      <h1>{w.nazev}</h1>
      <p className="muted small" style={{ marginTop: -6 }}>
        <a href={w.adresa} target="_blank" rel="noreferrer">{new URL(w.adresa).host} ↗</a>
      </p>
      {w.moduly.length === 0 && (
        <p className="msg info">Editor pro tento web připravujeme. Takhle bude vypadat – jednotlivé části se zpřístupní postupně.</p>
      )}
      <div className="grid">
        {w.moduly.some((m) => m.typ === "tydenni-menu") && (
          <Link href={`/${w.slug}/menu`} className="panel card">
            <h2>Týdenní menu</h2>
            <p className="muted small">Nahrát nové menu na web</p>
          </Link>
        )}
        {w.moduly.some((m) => m.typ === "oznameni") && (
          <Link href={`/${w.slug}/oznameni`} className="panel card">
            <h2>Oznámení</h2>
            <p className="muted small">Lišta na webu, např. „Přes svátky máme zavřeno“</p>
          </Link>
        )}
        {w.moduly.some((m) => m.typ === "blog") && (
          <Link href={`/${w.slug}/blog`} className="panel card">
            <h2>Blog</h2>
            <p className="muted small">Články, novinky a případové studie</p>
          </Link>
        )}
        {w.moduly.some((m) => m.typ === "cenik") && (
          <Link href={`/${w.slug}/cenik`} className="panel card">
            <h2>Ceník</h2>
            <p className="muted small">Ceny služeb – propíší se na celý web</p>
          </Link>
        )}
        {w.pripravujeme?.map((m) => (
          <div key={m.nazev} className="panel card neaktivni" aria-disabled="true">
            <h2>{m.nazev}</h2>
            <p className="muted small">{m.popis}</p>
            <span className="tag plan">Připravujeme</span>
          </div>
        ))}
      </div>
      <div className="panel">
        <h2>Poslední změny</h2>
        {zmeny.length === 0 ? (
          <p className="muted small">Zatím žádné změny přes editor.</p>
        ) : (
          <table>
            <tbody>
              {zmeny.map((z) => (
                <tr key={z.id}>
                  <td>{z.summary}</td>
                  <td className="muted small">{z.user_name}</td>
                  <td className="muted small">{kdy(z.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

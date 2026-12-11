import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { vyzadujWeb } from "@/lib/auth";
import { seznamClanku, type Clanek } from "@/lib/moduly/blog";
import { modulBlog } from "@/lib/weby";
import Zpet from "@/components/Zpet";
import ChybaHlaska from "@/components/ChybaHlaska";
import { smazatClanek } from "./actions";
import SmazatClanek from "./SmazatClanek";

export const metadata: Metadata = { title: "Blog" };
export const maxDuration = 60;

const datum = (iso: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "—";
  const [y, m, d] = iso.split("-").map(Number);
  return `${d}. ${m}. ${y}`;
};

export default async function BlogPage({ params, searchParams }: { params: Promise<{ web: string }>; searchParams: Promise<{ smazano?: string }> }) {
  const { web: slug } = await params;
  const { smazano } = await searchParams;
  const { w } = await vyzadujWeb(slug);
  const m = modulBlog(w);
  if (!m) notFound();
  let clanky: Clanek[] = [];
  let chyba: string | null = null;
  try {
    clanky = await seznamClanku(w, m);
  } catch (e) {
    console.error("blog", e);
    chyba = "Články se nepodařilo načíst z GitHubu. Zkuste stránku obnovit.";
  }
  return (
    <>
      <Zpet href={`/${w.slug}`} kam={w.nazev} />
      <p className="crumbs"><Link href="/">Moje weby</Link> / <Link href={`/${w.slug}`}>{w.nazev}</Link></p>
      <div className="hlavicka">
        <h1>Blog</h1>
        <Link className="btn accent" href={`/${w.slug}/blog/novy`}>+ Nový článek</Link>
      </div>
      <p className="muted">Novinky, případové studie a články o technologii. Zveřejněný článek se na webu objeví {w.zpozdeni}.</p>
      {smazano && <p className="msg ok" role="status">Článek je smazaný.</p>}
      {chyba && <ChybaHlaska text={chyba} />}
      {!chyba && clanky.length === 0 && <div className="panel prazdne"><p className="muted">Zatím tu není žádný článek. Nový napíšete tlačítkem Nový článek.</p></div>}
      {clanky.length > 0 && (
        <div className="panel" style={{ overflowX: "auto" }}>
          <table className="listy">
            <thead><tr><th>Článek</th><th>Datum</th><th>Stav</th><th>Akce</th></tr></thead>
            <tbody>
              {clanky.map((c) => (
                <tr key={c.slug}>
                  <td>
                    <strong>{c.titulek || c.slug}</strong>
                    <div className="muted small orez">/blog/{c.slug}/</div>
                    {c.upravil && <div className="muted small">upravil(a) {c.upravil}</div>}
                  </td>
                  <td className="nowrap">{datum(c.datum)}</td>
                  <td>{c.stav === "zverejneno" ? <span className="tag ok">Na webu</span> : <span className="tag">Koncept</span>}</td>
                  <td>
                    <div className="actions">
                      <Link className="btn ghost small" href={`/${w.slug}/blog/${c.slug}`}>Upravit</Link>
                      {c.stav === "zverejneno" && (
                        <a className="btn ghost small" href={`${w.adresa.replace(/\/$/, "")}/blog/${c.slug}/`} target="_blank" rel="noreferrer">Na webu ↗</a>
                      )}
                      <SmazatClanek titulek={c.titulek} smazat={smazatClanek.bind(null, w.slug, c.slug)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

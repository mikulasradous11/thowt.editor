import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { vyzadujWeb } from "@/lib/auth";
import { dnes, nactiListy, stavListy, zobrazenaDnes, type Lista, type Stav as StavListy } from "@/lib/moduly/oznameni";
import { modulOznameni } from "@/lib/weby";
import { prepnoutListu, smazatListu } from "./actions";
import AkceListy from "./AkceListy";
import ChybaHlaska from "@/components/ChybaHlaska";
import Zpet from "@/components/Zpet";

export const metadata: Metadata = { title: "Oznámení" };
export const maxDuration = 60;

const STAV: Record<StavListy, { text: string; tag: string }> = {
  aktivni: { text: "Na webu", tag: "tag ok" },
  naplanovano: { text: "Naplánováno", tag: "tag plan" },
  skoncilo: { text: "Skončilo", tag: "tag" },
  vypnuto: { text: "Vypnuto", tag: "tag off" },
};

const datum = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d}. ${m}. ${y}`;
};

export default async function OznameniPage({
  params,
  searchParams,
}: {
  params: Promise<{ web: string }>;
  searchParams: Promise<{ ulozeno?: string }>;
}) {
  const { web: slug } = await params;
  const { ulozeno } = await searchParams;
  const { w } = await vyzadujWeb(slug);
  const m = modulOznameni(w);
  if (!m) notFound();

  let listy: Lista[] = [];
  let chyba: string | null = null;
  try {
    listy = (await nactiListy(w, m)).listy;
  } catch (e) {
    console.error("oznameni", e);
    chyba = "Lišty se nepodařilo načíst z GitHubu. Zkuste stránku obnovit.";
  }
  const d = dnes();
  const naWebu = zobrazenaDnes(listy, d);
  const poradi: StavListy[] = ["aktivni", "naplanovano", "vypnuto", "skoncilo"];
  const serazene = [...listy].sort(
    (a, b) => poradi.indexOf(stavListy(a, d)) - poradi.indexOf(stavListy(b, d)) || a.od.localeCompare(b.od),
  );
  const cs = m.jazyky[0].kod;
  const vetev = w.vetev();

  return (
    <>
      <Zpet href={`/${w.slug}`} kam={w.nazev} />
      <p className="crumbs"><Link href="/">Moje weby</Link> / <Link href={`/${w.slug}`}>{w.nazev}</Link></p>
      <div className="hlavicka">
        <h1>Oznámení na webu</h1>
        <Link className="btn accent" href={`/${w.slug}/oznameni/nova`}>+ Nová lišta</Link>
      </div>
      <p className="muted">Lišta se ukáže dole na webu v nastaveném termínu. Návštěvník ji může zavřít křížkem.</p>
      {vetev !== "main" && (
        <p className="msg info small">Zkušební režim: změny se ukládají do větve <code>{vetev}</code> a na ostrý web se nedostanou.</p>
      )}
      {ulozeno && <p className="msg ok" role="status">Uloženo. Na webu se změna projeví {w.zpozdeni}.</p>}
      {chyba && <ChybaHlaska text={chyba} />}

      {!chyba && listy.length === 0 && (
        <div className="panel prazdne"><p className="muted">Zatím tu není žádná lišta. Novou přidáte tlačítkem Nová lišta.</p></div>
      )}

      {serazene.length > 0 && (
        <div className="panel" style={{ overflowX: "auto" }}>
          <table className="listy">
            <thead>
              <tr><th>Lišta</th><th>Termín</th><th>Stav</th><th>Akce</th></tr>
            </thead>
            <tbody>
              {serazene.map((l) => {
                const s = stavListy(l, d);
                const nadpis = l.nadpis?.[cs] || l.text?.[cs]?.slice(0, 60) || l.id;
                return (
                  <tr key={l.id} className={s === "skoncilo" ? "slabe" : undefined}>
                    <td>
                      <strong>{nadpis}</strong>
                      {l.text?.[cs] && l.nadpis?.[cs] && <div className="muted small orez">{l.text[cs]}</div>}
                      {l.upravil && <div className="muted small">upravil(a) {l.upravil}</div>}
                    </td>
                    <td className="nowrap">{datum(l.od)} – {datum(l.do)}</td>
                    <td>
                      <span className={STAV[s].tag}>{STAV[s].text}</span>
                      {s === "aktivni" && naWebu !== l.id && (
                        <div className="muted small">překrývá se s jinou lištou, teď se ukazuje ta dřívější</div>
                      )}
                    </td>
                    <td>
                      <AkceListy
                        upravitUrl={`/${w.slug}/oznameni/${encodeURIComponent(l.id)}`}
                        zapnuto={l.zapnuto}
                        nadpis={nadpis}
                        prepnout={prepnoutListu.bind(null, w.slug, l.id)}
                        smazat={smazatListu.bind(null, w.slug, l.id)}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { q } from "@/lib/db";
import { vyzadujAdmina } from "@/lib/auth";
import { WEBY } from "@/lib/weby";
import { MODULY_FILTR, seznamZmen } from "@/lib/prehled";
import ZmenyTabulka from "@/components/ZmenyTabulka";
import Zpet from "@/components/Zpet";

export const metadata: Metadata = { title: "Všechny změny" };

type SP = Promise<{ web?: string; kdo?: string; modul?: string; strana?: string }>;

export default async function ZmenyPage({ searchParams }: { searchParams: SP }) {
  await vyzadujAdmina();
  const sp = await searchParams;
  const web = WEBY.some((w) => w.slug === sp.web) || sp.web === "_ucty" ? sp.web : undefined;
  const modul = MODULY_FILTR.some((m) => m.slug === sp.modul) ? sp.modul : undefined;
  const kdo = Number(sp.kdo) > 0 ? Number(sp.kdo) : undefined;
  const strana = Math.max(1, Math.min(1000, Number(sp.strana) || 1));

  const [lide, { radky, dalsi }] = await Promise.all([
    q<{ id: number; name: string }>("SELECT id, name FROM users ORDER BY name"),
    seznamZmen({ web, kdo, modul, strana }),
  ]);

  const odkaz = (s: number) => {
    const p = new URLSearchParams();
    if (web) p.set("web", web);
    if (kdo) p.set("kdo", String(kdo));
    if (modul) p.set("modul", modul);
    if (s > 1) p.set("strana", String(s));
    const t = p.toString();
    return `/ucet/zmeny${t ? `?${t}` : ""}`;
  };

  return (
    <>
      <Zpet href="/ucet" kam="Můj účet" />
      <h1>Všechny změny</h1>
      <form className="panel filtr" method="get">
        <label>
          Web
          <select name="web" defaultValue={web ?? ""}>
            <option value="">Všechny</option>
            {WEBY.filter((w) => w.moduly.length > 0).map((w) => <option key={w.slug} value={w.slug}>{w.nazev}</option>)}
            <option value="_ucty">Správa účtů</option>
          </select>
        </label>
        <label>
          Kdo
          <select name="kdo" defaultValue={kdo ? String(kdo) : ""}>
            <option value="">Kdokoli</option>
            {lide.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </label>
        <label>
          Část
          <select name="modul" defaultValue={modul ?? ""}>
            <option value="">Cokoli</option>
            {MODULY_FILTR.map((m) => <option key={m.slug} value={m.slug}>{m.nazev}</option>)}
          </select>
        </label>
        <div className="filtr-tlacitka">
          <button className="btn small" type="submit">Filtrovat</button>
          {(web || kdo || modul) && <Link href="/ucet/zmeny" className="btn small ghost">Zrušit filtr</Link>}
        </div>
      </form>

      <div className="panel">
        <ZmenyTabulka zmeny={radky} prazdne="Pro tento filtr nejsou žádné změny." />
        {(strana > 1 || dalsi) && (
          <p className="strankovani">
            {strana > 1 ? <Link href={odkaz(strana - 1)}>← Novější</Link> : <span />}
            <span className="muted small">Strana {strana}</span>
            {dalsi ? <Link href={odkaz(strana + 1)}>Starší →</Link> : <span />}
          </p>
        )}
      </div>
    </>
  );
}

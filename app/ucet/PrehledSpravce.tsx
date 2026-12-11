import Link from "next/link";
import { kdy } from "@/lib/cas";
import { relativne, souhrn } from "@/lib/prehled";
import ZmenyTabulka from "@/components/ZmenyTabulka";

/** Panel jen pro správce: kdo co kdy změnil na kterém webu. */
export default async function PrehledSpravce() {
  const s = await souhrn();
  return (
    <div className="panel prehled">
      <div className="panel-hlava">
        <h2>Přehled změn</h2>
        <Link href="/ucet/zmeny" className="btn small ghost">Všechny změny →</Link>
      </div>

      <div className="kpi">
        <div><strong>{s.cisla.d7}</strong><span>změn za 7 dní</span></div>
        <div><strong>{s.cisla.d30}</strong><span>změn za 30 dní</span></div>
        <div><strong>{s.cisla.lide30}</strong><span>{s.cisla.lide30 === 1 ? "člověk upravoval" : "lidí upravovalo"} (30 dní)</span></div>
      </div>

      <h3>Weby</h3>
      <div className="tab-scroll">
        <table>
          <thead><tr><th>Web</th><th>Změn (30 dní)</th><th>Poslední změna</th></tr></thead>
          <tbody>
            {s.weby.map((w) => (
              <tr key={w.slug}>
                <td><Link href={`/ucet/zmeny?web=${w.slug}`}>{w.nazev}</Link></td>
                <td>{w.d30}</td>
                <td className="small" title={w.posledni ? kdy(w.posledni) : undefined}>
                  {w.posledni ? <>{relativne(w.posledni)} <span className="muted">· {w.kdo}</span></> : <span className="muted">zatím nic</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Lidé</h3>
      <div className="tab-scroll">
        <table className="lide">
          <thead><tr><th>Kdo</th><th>Naposledy přihlášen</th><th>Změn (30 dní)</th><th>Poslední změna</th></tr></thead>
          <tbody>
            {s.lide.map((l) => (
              <tr key={l.id} className={l.disabled ? "ztlumene" : undefined}>
                <td>
                  <Link href={`/ucet/zmeny?kdo=${l.id}`}>{l.name}</Link>{" "}
                  {l.is_admin && <span className="tag admin">Správce</span>}
                  {l.disabled && <span className="tag off">Zablokovaný</span>}
                </td>
                <td className="small" title={l.last_login_at ? kdy(l.last_login_at) : undefined}>
                  {l.last_login_at ? relativne(l.last_login_at) : <span className="muted">zatím ne</span>}
                </td>
                <td>{l.d30}</td>
                <td className="small" title={l.posledni ? kdy(l.posledni) : undefined}>{relativne(l.posledni)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Poslední změny</h3>
      <ZmenyTabulka zmeny={s.posledni} prazdne="Zatím žádné změny přes editor." />
    </div>
  );
}

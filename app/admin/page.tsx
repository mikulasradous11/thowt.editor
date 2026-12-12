import type { Metadata } from "next";
import { q } from "@/lib/db";
import { vyzadujAdmina } from "@/lib/auth";
import { WEBY } from "@/lib/weby";
import { NovyUzivatel, ResetHesla } from "./Formy";
import { prepnoutAktivni, ulozitStitky, ulozitWeby } from "./actions";
import { MAX_STITKU, stitkyKZobrazeni } from "@/lib/stitky";
import Zpet from "@/components/Zpet";

export const metadata: Metadata = { title: "Uživatelé" };

type Radek = { id: number; email: string; name: string; is_admin: boolean; disabled: boolean; must_change_password: boolean; weby: string[] | null; stitky: string[] };

export default async function AdminPage() {
  const ja = await vyzadujAdmina();
  const lide = await q<Radek>(
    `SELECT u.id, u.email, u.name, u.is_admin, u.disabled, u.must_change_password, u.labels AS stitky,
            array_remove(array_agg(s.site ORDER BY s.site), NULL) AS weby
       FROM users u LEFT JOIN user_sites s ON s.user_id = u.id
      GROUP BY u.id ORDER BY u.disabled, u.name`,
  );
  const weby = WEBY.map(({ slug, nazev }) => ({ slug, nazev }));
  const nazev = (s: string) => WEBY.find((w) => w.slug === s)?.nazev ?? s;

  return (
    <>
      <Zpet href="/" kam="Moje weby" />
      <h1>Uživatelé</h1>
      <div className="panel">
        <h2>Nový uživatel</h2>
        <p className="muted small">Editor vygeneruje dočasné heslo. Člověk si ho po prvním přihlášení změní.</p>
        <NovyUzivatel weby={weby} />
      </div>

      <div className="panel" style={{ overflowX: "auto" }}>
        <table>
          <thead>
            <tr><th>Kdo</th><th>Weby</th><th>Akce</th></tr>
          </thead>
          <tbody>
            {lide.map((u) => (
              <tr key={u.id}>
                <td>
                  <strong>{u.name}</strong>
                  <div className="muted small">{u.email}</div>
                  <div className="stitky">
                    {stitkyKZobrazeni(u).map((s) => <span key={s} className="tag admin">{s}</span>)}
                  </div>
                  {u.disabled && <span className="tag off">zablokovaný</span>}
                  {u.must_change_password && !u.disabled && <span className="tag">čeká na vlastní heslo</span>}
                  <details>
                    <summary>Upravit štítky</summary>
                    <form action={ulozitStitky} className="stitky-form">
                      <input type="hidden" name="id" value={u.id} />
                      <input name="stitky" type="text" defaultValue={u.stitky.join(", ")} placeholder={u.is_admin ? "Správce" : "Uživatel"} maxLength={120} aria-label={`Štítky pro ${u.name}`} />
                      <p className="muted small">Oddělte čárkou, nejvýš {MAX_STITKU}. Prázdné = {u.is_admin ? "Správce" : "Uživatel"}. Oprávnění to nemění.</p>
                      <button className="btn small">Uložit štítky</button>
                    </form>
                  </details>
                </td>
                <td>
                  {u.is_admin ? <span className="muted small">všechny</span> : (u.weby ?? []).map((s) => <span key={s} className="tag">{nazev(s)}</span>)}
                  {!u.is_admin && (
                    <details>
                      <summary>Upravit</summary>
                      <form action={ulozitWeby}>
                        <input type="hidden" name="id" value={u.id} />
                        {weby.map((w) => (
                          <label key={w.slug} className="check">
                            <input type="checkbox" name="weby" value={w.slug} defaultChecked={(u.weby ?? []).includes(w.slug)} /> {w.nazev}
                          </label>
                        ))}
                        <button className="btn small" style={{ marginTop: 8 }}>Uložit</button>
                      </form>
                    </details>
                  )}
                </td>
                <td>
                  <div className="actions">
                    <ResetHesla id={u.id} />
                    {u.id !== ja.id && (
                      <form action={prepnoutAktivni}>
                        <input type="hidden" name="id" value={u.id} />
                        <button className="btn ghost small">{u.disabled ? "Odblokovat" : "Zablokovat"}</button>
                      </form>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

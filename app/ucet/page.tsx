import type { Metadata } from "next";
import { vyzadujUzivatele } from "@/lib/auth";
import { WEBY } from "@/lib/weby";
import HesloForm from "./HesloForm";
import KontaktSpravce from "@/components/KontaktSpravce";
import Zpet from "@/components/Zpet";
import PrehledSpravce from "./PrehledSpravce";
import { stitkyKZobrazeni } from "@/lib/stitky";

export const metadata: Metadata = { title: "Můj účet" };

export default async function UcetPage() {
  const u = await vyzadujUzivatele({ povolitZmenuHesla: true });
  const spravce = u.is_admin && !u.must_change_password;
  const ucet = (
    <div className={spravce ? "ucet-hlavni" : undefined}>
      {!u.must_change_password && <Zpet href="/" kam="Moje weby" />}
      <h1>{u.must_change_password ? "Nastavte si vlastní heslo" : "Můj účet"}</h1>
      <p className="podnadpis">{u.email}</p>
      {u.must_change_password && (
        <p className="msg info">Přihlásili jste se dočasným heslem. Než budete pokračovat, zvolte si vlastní.</p>
      )}
      {!u.must_change_password && (
        <div className="panel">
          <h2>Typ účtu</h2>
          <p className="typ-uctu">
            {stitkyKZobrazeni(u).map((s) => <span key={s} className="tag admin">{s}</span>)}
          </p>
          {u.stitky.length > 0 && (
            <p className="small" style={{ margin: "0 0 6px" }}><strong>Oprávnění:</strong> {u.is_admin ? "správce" : "uživatel"}</p>
          )}
          <p className="muted small">
            {u.is_admin
              ? "Vidíte všechny weby, zakládáte účty, nastavujete přístupy a obnovujete hesla."
              : "Upravujete obsah webů, ke kterým vám správce dal přístup. Účty a přístupy spravuje správce."}
          </p>
          <p className="small" style={{ margin: 0 }}>
            <strong>Přístup k webům:</strong>{" "}
            {u.is_admin
              ? "všechny"
              : WEBY.filter((w) => u.weby.includes(w.slug)).map((w) => w.nazev).join(", ") || "zatím žádný"}
          </p>
        </div>
      )}
      <div className="panel">
        <h2>Změna hesla</h2>
        <HesloForm prvni={u.must_change_password} />
      </div>
      <div className="panel">
        <h2>Pomoc</h2>
        <KontaktSpravce uvod="V případě poruchy nebo dotazů kontaktujte správce editoru:" className="kontakt" />
      </div>
    </div>
  );
  if (!spravce) return <div className="narrow">{ucet}</div>;
  return (
    <div className="ucet-se-strankou">
      {ucet}
      <PrehledSpravce />
    </div>
  );
}

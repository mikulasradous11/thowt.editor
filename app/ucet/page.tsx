import type { Metadata } from "next";
import { vyzadujUzivatele } from "@/lib/auth";
import HesloForm from "./HesloForm";
import KontaktSpravce from "@/components/KontaktSpravce";
import Zpet from "@/components/Zpet";

export const metadata: Metadata = { title: "Můj účet" };

export default async function UcetPage() {
  const u = await vyzadujUzivatele({ povolitZmenuHesla: true });
  return (
    <div className="narrow">
      {!u.must_change_password && <Zpet href="/" kam="Moje weby" />}
      <h1>{u.must_change_password ? "Nastavte si vlastní heslo" : "Můj účet"}</h1>
      <p className="muted">{u.name} · {u.email}</p>
      {u.must_change_password && (
        <p className="msg info">Přihlásili jste se dočasným heslem. Než budete pokračovat, zvolte si vlastní.</p>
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
}

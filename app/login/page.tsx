import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { aktualniUzivatel } from "@/lib/auth";
import LoginForm from "./LoginForm";
import KontaktSpravce from "@/components/KontaktSpravce";

export const metadata: Metadata = { title: "Přihlášení" };

export default async function LoginPage() {
  if (await aktualniUzivatel()) redirect("/");
  return (
    <div className="narrow" style={{ margin: "6vh auto 0" }}>
      <div className="panel">
        <img className="login-logo" src="/logo-thowt.png" alt="THOWT Productions" width={120} height={59} />
        <h1>Přihlášení do <em>editoru</em></h1>
        <p className="muted small">Správa obsahu webů.</p>
        <LoginForm />
        <KontaktSpravce uvod="Zapomenuté heslo, porucha nebo dotazy: správce editoru" className="kontakt small muted" />
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { aktualniUzivatel } from "@/lib/auth";
import LoginForm from "./LoginForm";
import KontaktSpravce from "@/components/KontaktSpravce";
import { FIRMA } from "@/lib/kontakt";

export const metadata: Metadata = { title: "Přihlášení" };

export default async function LoginPage() {
  if (await aktualniUzivatel()) redirect("/");
  return (
    <div className="narrow" style={{ margin: "6vh auto 0" }}>
      <div className="panel">
        <img className="login-logo" src="/logo-thowt.png" alt="THOWT Productions" width={120} height={59} />
        <h1>Přihlášení do editoru</h1>
        <p className="muted small">Správa obsahu webů.</p>
        <LoginForm />
        <KontaktSpravce uvod="Zapomenuté heslo, porucha nebo dotazy: správce editoru" className="kontakt small muted" />
      </div>
      <div className="o-firme small">
        <p>
          THOWT editor je redakční systém pro weby našich klientů. Built by <strong>THOWT</strong>.
        </p>
        <p>
          <strong>{FIRMA.nazev}</strong> · {FIRMA.popis} ·{" "}
          <a href={FIRMA.web} target="_blank" rel="noreferrer">{FIRMA.webText} ↗</a>
        </p>
      </div>
    </div>
  );
}

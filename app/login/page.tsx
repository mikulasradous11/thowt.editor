import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { aktualniUzivatel } from "@/lib/auth";
import LoginForm from "./LoginForm";

export const metadata: Metadata = { title: "Přihlášení" };

export default async function LoginPage() {
  if (await aktualniUzivatel()) redirect("/");
  return (
    <div className="narrow" style={{ margin: "6vh auto 0" }}>
      <div className="panel">
        <h1>Přihlášení</h1>
        <p className="muted small">Správa obsahu webů. Zapomenuté heslo vám obnoví správce.</p>
        <LoginForm />
      </div>
    </div>
  );
}

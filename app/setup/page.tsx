import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { one } from "@/lib/db";
import SetupForm from "./SetupForm";

export const metadata: Metadata = { title: "První nastavení" };
export const dynamic = "force-dynamic";

export default async function SetupPage() {
  const pocet = await one<{ n: string }>("SELECT count(*) AS n FROM users");
  if (Number(pocet?.n) > 0) redirect("/login");
  return (
    <div className="narrow" style={{ margin: "6vh auto 0" }}>
      <div className="panel">
        <img className="login-logo" src="/logo-thowt.png" alt="THOWT Productions" width={120} height={59} />
        <h1>První <em>nastavení</em></h1>
        <p className="muted small">Založí prvního správce. Stránka funguje jen dokud v editoru není žádný uživatel.</p>
        <SetupForm />
      </div>
    </div>
  );
}

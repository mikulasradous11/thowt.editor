import Link from "next/link";
import { redirect } from "next/navigation";
import { vyzadujUzivatele } from "@/lib/auth";
import { WEBY } from "@/lib/weby";

export default async function Home() {
  const u = await vyzadujUzivatele();
  const moje = WEBY.filter((w) => u.is_admin || u.weby.includes(w.slug));
  if (!u.is_admin && moje.length === 1) redirect(`/${moje[0].slug}`);
  return (
    <>
      <h1>Moje weby</h1>
      {moje.length === 0 ? (
        <p className="msg info">Zatím nemáte přístup k žádnému webu. Ozvěte se správci.</p>
      ) : (
        <div className="grid">
          {moje.map((w) => (
            <Link key={w.slug} href={`/${w.slug}`} className="panel card">
              <h2>{w.nazev}</h2>
              <p className="muted small">{new URL(w.adresa).host}</p>
              {w.moduly.length === 0 && w.pripravujeme?.length ? (
                <span className="tag plan">Připravujeme</span>
              ) : (
                <p className="small karta-moduly">
                  {w.moduly.map((m) => (m.typ === "tydenni-menu" ? "Týdenní menu" : "Oznámení")).join(" · ")}
                </p>
              )}
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

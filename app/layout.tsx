import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { aktualniUzivatel } from "@/lib/auth";
import { odhlasit } from "./login/actions";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "THOWT editor", template: "%s · THOWT editor" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1d1d1b" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const u = await aktualniUzivatel().catch(() => null);
  return (
    <html lang="cs">
      <body>
        <header className="top">
          <div className="wrap">
            <Link className="logo" href="/">
              THOWT<span>·</span>EDITOR
            </Link>
            {u && (
              <nav aria-label="Hlavní">
                <Link href="/">Moje weby</Link>
                {u.is_admin && <Link href="/admin">Uživatelé</Link>}
                <Link href="/ucet">{u.name}</Link>
                <form action={odhlasit}>
                  <button className="linkbtn" type="submit">
                    Odhlásit
                  </button>
                </form>
              </nav>
            )}
          </div>
        </header>
        <main className="wrap">{children}</main>
      </body>
    </html>
  );
}

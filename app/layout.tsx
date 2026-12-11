import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { aktualniUzivatel } from "@/lib/auth";
import { odhlasit } from "./login/actions";
import Paticka from "@/components/Paticka";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "THOWT editor", template: "%s · THOWT editor" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const u = await aktualniUzivatel().catch(() => null);
  return (
    <html lang="cs">
      <head>
        {/* písmo jako na thowtproductions.com */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Anton&family=Source+Sans+3:wght@400;600;700&display=swap"
        />
      </head>
      <body>
        <header className="top">
          <div className="wrap">
            <Link className="logo" href="/" aria-label="THOWT editor – úvod">
              <img src="/logo-thowt.png" alt="THOWT Productions" width={68} height={34} />
              <span>editor</span>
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
        <Paticka />
      </body>
    </html>
  );
}

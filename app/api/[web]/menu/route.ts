import { aktualniUzivatel, smiNaWeb } from "@/lib/auth";
import { nactiSoubor } from "@/lib/github";
import { modulMenu, web } from "@/lib/weby";

/** Aktuální menu ve větvi, do které editor zapisuje (jen pro přihlášené s přístupem k webu). */
export async function GET(_: Request, { params }: { params: Promise<{ web: string }> }) {
  const { web: slug } = await params;
  const u = await aktualniUzivatel();
  const w = web(slug);
  if (!u || u.must_change_password || !w || !smiNaWeb(u, slug)) return new Response("Nepovoleno", { status: 403 });
  const m = modulMenu(w);
  if (!m) return new Response("Nenalezeno", { status: 404 });
  try {
    const png = await nactiSoubor(w.owner, w.repo, w.vetev(), m.cesta);
    if (!png) return new Response("Nenalezeno", { status: 404 });
    return new Response(new Uint8Array(png), {
      headers: { "Content-Type": "image/png", "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    console.error("menu GET", e);
    return new Response("Chyba GitHubu", { status: 502 });
  }
}

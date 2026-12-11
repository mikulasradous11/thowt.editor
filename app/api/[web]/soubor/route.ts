import sharp from "sharp";
import { aktualniUzivatel, smiNaWeb } from "@/lib/auth";
import { nactiSoubor } from "@/lib/github";
import { repoCestaFotky } from "@/lib/moduly/blog";
import { modulBlog, web } from "@/lib/weby";

/** Fotka z repozitáře webu pro náhled v editoru: /api/nekopu/soubor?f=/assets/blog/x.jpg[&nahled=1] */
export async function GET(req: Request, { params }: { params: Promise<{ web: string }> }) {
  const { web: slug } = await params;
  const u = await aktualniUzivatel();
  const w = web(slug);
  if (!u || u.must_change_password || !w || !smiNaWeb(u, slug)) return new Response("Nepovoleno", { status: 403 });
  const m = modulBlog(w);
  const url = new URL(req.url);
  const cesta = m && repoCestaFotky(m, url.searchParams.get("f") ?? "");
  if (!cesta) return new Response("Nenalezeno", { status: 404 });
  try {
    let data = await nactiSoubor(w.owner, w.repo, w.vetev(), cesta);
    if (!data) return new Response("Nenalezeno", { status: 404 });
    let typ = /\.png$/i.test(cesta) ? "image/png" : /\.webp$/i.test(cesta) ? "image/webp" : "image/jpeg";
    if (url.searchParams.get("nahled")) {
      data = await sharp(data).resize({ width: 480, height: 480, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 75 }).toBuffer();
      typ = "image/jpeg";
    }
    return new Response(new Uint8Array(data), { headers: { "Content-Type": typ, "Cache-Control": "private, max-age=3600" } });
  } catch (e) {
    console.error("soubor GET", e);
    return new Response("Chyba GitHubu", { status: 502 });
  }
}

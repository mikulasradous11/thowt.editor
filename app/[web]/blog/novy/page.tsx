import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { vyzadujWeb } from "@/lib/auth";
import { galerie, LIMITY } from "@/lib/moduly/blog";
import { modulBlog } from "@/lib/weby";
import Zpet from "@/components/Zpet";
import ClanekForm from "../ClanekForm";
import { nahratFotku, ulozitClanek } from "../actions";

export const metadata: Metadata = { title: "Nový článek" };
export const maxDuration = 60;

export default async function NovyClanek({ params }: { params: Promise<{ web: string }> }) {
  const { web: slug } = await params;
  const { w } = await vyzadujWeb(slug);
  const m = modulBlog(w);
  if (!m) notFound();
  const fotky = await galerie(w, m).catch(() => []);
  const dnes = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague" }).format(new Date());
  return (
    <>
      <Zpet href={`/${w.slug}/blog`} kam="Blog" />
      <p className="crumbs"><Link href="/">Moje weby</Link> / <Link href={`/${w.slug}`}>{w.nazev}</Link> / <Link href={`/${w.slug}/blog`}>Blog</Link></p>
      <h1>Nový článek</h1>
      <ClanekForm
        web={w.slug}
        webUrl={w.adresa}
        vychozi={{ titulek: "", seo_titulek: "", popis: "", perex: "", upoutavka: "", datum: dnes, cteni: "", obrazek: "", obrazek_alt: "", stav: "koncept", telo: "" }}
        existuje={false}
        zverejneny={false}
        galerie={fotky.map(({ web, nazev }) => ({ web, nazev }))}
        ulozit={ulozitClanek.bind(null, w.slug, null)}
        nahrat={nahratFotku.bind(null, w.slug)}
        zpetUrl={`/${w.slug}/blog`}
        limity={LIMITY}
      />
    </>
  );
}

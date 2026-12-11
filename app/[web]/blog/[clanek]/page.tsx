import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { vyzadujWeb } from "@/lib/auth";
import { galerie, LIMITY, nactiClanek } from "@/lib/moduly/blog";
import { modulBlog } from "@/lib/weby";
import Zpet from "@/components/Zpet";
import ClanekForm from "../ClanekForm";
import { nahratFotku, ulozitClanek } from "../actions";

export const metadata: Metadata = { title: "Upravit článek" };
export const maxDuration = 60;

export default async function UpravitClanek({
  params,
  searchParams,
}: {
  params: Promise<{ web: string; clanek: string }>;
  searchParams: Promise<{ ulozeno?: string }>;
}) {
  const { web: slug, clanek } = await params;
  const { ulozeno } = await searchParams;
  const { w } = await vyzadujWeb(slug);
  const m = modulBlog(w);
  if (!m) notFound();
  const [c, fotky] = await Promise.all([nactiClanek(w, m, clanek), galerie(w, m).catch(() => [])]);
  if (!c) notFound();
  const { slug: _s, upravil: _u, vytvoreno: _v, upraveno: _p, ...data } = c;
  return (
    <>
      <Zpet href={`/${w.slug}/blog`} kam="Blog" />
      <p className="crumbs"><Link href="/">Moje weby</Link> / <Link href={`/${w.slug}`}>{w.nazev}</Link> / <Link href={`/${w.slug}/blog`}>Blog</Link></p>
      <div className="hlavicka">
        <h1>Upravit článek</h1>
        {c.stav === "zverejneno" ? <span className="tag ok">Na webu</span> : <span className="tag">Koncept</span>}
      </div>
      <p className="muted small">Adresa: {w.adresa.replace(/\/$/, "")}/blog/{c.slug}/</p>
      {ulozeno === "zverejneno" && <p className="msg ok" role="status">Článek je zveřejněný. Na webu bude {w.zpozdeni}.</p>}
      {ulozeno === "koncept" && <p className="msg ok" role="status">Koncept je uložený. Na web zatím nejde.</p>}
      <ClanekForm
        web={w.slug}
        webUrl={w.adresa}
        vychozi={data}
        existuje
        zverejneny={c.stav === "zverejneno"}
        galerie={fotky.map(({ web, nazev }) => ({ web, nazev }))}
        ulozit={ulozitClanek.bind(null, w.slug, c.slug)}
        nahrat={nahratFotku.bind(null, w.slug)}
        zpetUrl={`/${w.slug}/blog`}
        limity={LIMITY}
      />
    </>
  );
}

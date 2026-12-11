import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { vyzadujWeb } from "@/lib/auth";
import { nactiCenik } from "@/lib/moduly/cenik";
import { modulCenik } from "@/lib/weby";
import Zpet from "@/components/Zpet";
import ChybaHlaska from "@/components/ChybaHlaska";
import CenikForm from "./CenikForm";
import { ulozitCenik } from "./actions";

export const metadata: Metadata = { title: "Ceník" };
export const maxDuration = 60;

export default async function CenikPage({ params }: { params: Promise<{ web: string }> }) {
  const { web: slug } = await params;
  const { w } = await vyzadujWeb(slug);
  const m = modulCenik(w);
  if (!m) notFound();
  let cenik = null;
  try {
    cenik = await nactiCenik(w, m);
  } catch (e) {
    console.error("cenik", e);
  }
  return (
    <>
      <Zpet href={`/${w.slug}`} kam={w.nazev} />
      <p className="crumbs"><Link href="/">Moje weby</Link> / <Link href={`/${w.slug}`}>{w.nazev}</Link></p>
      <h1>Ceník</h1>
      <p className="muted">
        Ceny v Kč za metr bez DPH. Z jednoho místa se propíší do ceníku, tabulek na stránkách služeb, cen „od …“ na úvodní stránce, odpovědí v častých
        dotazech i údajů pro vyhledávače. Prázdné políčko = „—“.
      </p>
      {cenik ? (
        <CenikForm vychozi={cenik} ulozit={ulozitCenik.bind(null, w.slug)} zpozdeni={w.zpozdeni} />
      ) : (
        <ChybaHlaska text="Ceník se nepodařilo načíst z GitHubu. Zkuste stránku obnovit." />
      )}
    </>
  );
}

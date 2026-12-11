import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { vyzadujWeb } from "@/lib/auth";
import { dnes, MAX_NADPIS, MAX_TEXT } from "@/lib/moduly/oznameni";
import { modulOznameni } from "@/lib/weby";
import { ulozitListu } from "../actions";
import ListaForm from "../ListaForm";
import Zpet from "@/components/Zpet";

export const metadata: Metadata = { title: "Nová lišta" };
export const maxDuration = 60;

export default async function NovaLista({ params }: { params: Promise<{ web: string }> }) {
  const { web: slug } = await params;
  const { w } = await vyzadujWeb(slug);
  const m = modulOznameni(w);
  if (!m) notFound();
  const prazdne = Object.fromEntries(m.jazyky.map((j) => [j.kod, ""]));
  const d = dnes();
  return (
    <>
      <Zpet href={`/${w.slug}/oznameni`} kam="Oznámení" />
      <p className="crumbs">
        <Link href="/">Moje weby</Link> / <Link href={`/${w.slug}`}>{w.nazev}</Link> / <Link href={`/${w.slug}/oznameni`}>Oznámení</Link>
      </p>
      <h1>Nová lišta</h1>
      <ListaForm
        akce={ulozitListu.bind(null, w.slug, null)}
        vychozi={{ zapnuto: true, od: d, do: d, nadpis: prazdne, text: { ...prazdne } }}
        jazyky={m.jazyky}
        zpetUrl={`/${w.slug}/oznameni`}
        zpozdeni={w.zpozdeni}
        maxNadpis={MAX_NADPIS}
        maxText={MAX_TEXT}
      />
    </>
  );
}

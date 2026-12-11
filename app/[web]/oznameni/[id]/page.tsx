import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { vyzadujWeb } from "@/lib/auth";
import { MAX_NADPIS, MAX_TEXT, nactiListy } from "@/lib/moduly/oznameni";
import { modulOznameni } from "@/lib/weby";
import { ulozitListu } from "../actions";
import ListaForm from "../ListaForm";
import Zpet from "@/components/Zpet";

export const metadata: Metadata = { title: "Upravit lištu" };
export const maxDuration = 60;

export default async function UpravitListu({ params }: { params: Promise<{ web: string; id: string }> }) {
  const { web: slug, id: rawId } = await params;
  const id = decodeURIComponent(rawId);
  const { w } = await vyzadujWeb(slug);
  const m = modulOznameni(w);
  if (!m) notFound();
  const { listy } = await nactiListy(w, m);
  const l = listy.find((x) => x.id === id);
  if (!l) notFound();
  const texty = (t: Record<string, string> | undefined) => Object.fromEntries(m.jazyky.map((j) => [j.kod, t?.[j.kod] ?? ""]));
  return (
    <>
      <Zpet href={`/${w.slug}/oznameni`} kam="Oznámení" />
      <p className="crumbs">
        <Link href="/">Moje weby</Link> / <Link href={`/${w.slug}`}>{w.nazev}</Link> / <Link href={`/${w.slug}/oznameni`}>Oznámení</Link>
      </p>
      <h1>Upravit lištu</h1>
      <ListaForm
        akce={ulozitListu.bind(null, w.slug, l.id)}
        vychozi={{ zapnuto: l.zapnuto, od: l.od, do: l.do, nadpis: texty(l.nadpis), text: texty(l.text) }}
        jazyky={m.jazyky}
        zpetUrl={`/${w.slug}/oznameni`}
        zpozdeni={w.zpozdeni}
        maxNadpis={MAX_NADPIS}
        maxText={MAX_TEXT}
      />
    </>
  );
}

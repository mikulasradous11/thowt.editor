"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Stav } from "./actions";
import ChybaHlaska from "@/components/ChybaHlaska";

type Texty = Record<string, string>;
type Data = { zapnuto: boolean; od: string; do: string; nadpis: Texty; text: Texty };

type Props = {
  akce: (data: Data) => Promise<Stav>;
  vychozi: Data;
  jazyky: { kod: string; nazev: string }[];
  zpetUrl: string;
  zpozdeni: string;
  maxNadpis: number;
  maxText: number;
};

const datumCz = (iso: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "…";
  const [y, m, d] = iso.split("-").map(Number);
  return `${d}. ${m}. ${y}`;
};

export default function ListaForm({ akce, vychozi, jazyky, zpetUrl, zpozdeni, maxNadpis, maxText }: Props) {
  const [data, setData] = useState<Data>(vychozi);
  const [chyba, setChyba] = useState<string | null>(null);
  const [ceka, startTransition] = useTransition();
  const [jazykNahledu, setJazykNahledu] = useState(jazyky[0].kod);
  const [mobil, setMobil] = useState(false);
  const router = useRouter();
  const hlavni = jazyky[0].kod;
  const preklady = jazyky.slice(1);
  const maPreklad = preklady.some((j) => data.nadpis[j.kod] || data.text[j.kod]);

  const set = (zmena: Partial<Data>) => setData((d) => ({ ...d, ...zmena }));
  const setText = (pole: "nadpis" | "text", kod: string, v: string) =>
    setData((d) => ({ ...d, [pole]: { ...d[pole], [kod]: v } }));

  function ulozit(e: React.FormEvent) {
    e.preventDefault();
    setChyba(null);
    if (!data.nadpis[hlavni]?.trim() && !data.text[hlavni]?.trim()) return setChyba("Vyplňte aspoň český nadpis nebo text.");
    if (!data.od || !data.do) return setChyba("Vyberte, od kdy do kdy se má lišta zobrazovat.");
    if (data.od > data.do) return setChyba("Datum „od“ je až po datu „do“.");
    startTransition(async () => {
      try {
        const r = await akce(data);
        if (r.ok) {
          router.push(`${zpetUrl}?ulozeno=1`);
          router.refresh();
        } else setChyba(r.chyba ?? "Uložení se nepovedlo.");
      } catch (err) {
        console.error(err);
        setChyba("Spojení s editorem se přerušilo. Obnovte stránku a v přehledu zkontrolujte, jestli se lišta uložila.");
      }
    });
  }

  // náhled: prázdný překlad = čeština (stejně jako na webu)
  const nNadpis = (data.nadpis[jazykNahledu] || data.nadpis[hlavni] || "").trim();
  const nText = (data.text[jazykNahledu] || data.text[hlavni] || "").trim();
  const nahradni = jazykNahledu !== hlavni && !data.nadpis[jazykNahledu] && !data.text[jazykNahledu];

  return (
    <form onSubmit={ulozit} className="lista-layout">
      <section className="panel">
        {chyba && <ChybaHlaska text={chyba} />}

        <label className="check prepinac">
          <input type="checkbox" checked={data.zapnuto} onChange={(e) => set({ zapnuto: e.target.checked })} />
          <span>
            <strong>Lišta zapnutá</strong>
            <span className="muted small"> · vypnutá se na webu neukáže, ani když je v termínu</span>
          </span>
        </label>

        <fieldset className="terminy">
          <legend>Kdy se má zobrazovat</legend>
          <div className="field">
            <label htmlFor="od">Od</label>
            <input id="od" type="date" required value={data.od} onChange={(e) => set({ od: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="do">Do (včetně)</label>
            <input id="do" type="date" required min={data.od || undefined} value={data.do} onChange={(e) => set({ do: e.target.value })} />
          </div>
        </fieldset>

        <div className="field">
          <label htmlFor={`nadpis-${hlavni}`}>Nadpis</label>
          <input
            id={`nadpis-${hlavni}`}
            type="text"
            maxLength={maxNadpis}
            placeholder="Přes svátky máme zavřeno"
            value={data.nadpis[hlavni] ?? ""}
            onChange={(e) => setText("nadpis", hlavni, e.target.value)}
            onFocus={() => setJazykNahledu(hlavni)}
          />
        </div>
        <div className="field">
          <label htmlFor={`text-${hlavni}`}>Text</label>
          <textarea
            id={`text-${hlavni}`}
            rows={4}
            maxLength={maxText}
            placeholder="24.–27. 12. a 1. 1. Snídaně pro hosty penzionu podáváme i v tyto dny."
            value={data.text[hlavni] ?? ""}
            onChange={(e) => setText("text", hlavni, e.target.value)}
            onFocus={() => setJazykNahledu(hlavni)}
          />
          <span className="muted small">{(data.text[hlavni] ?? "").length} / {maxText} znaků</span>
        </div>

        <details open={maPreklad}>
          <summary>Překlady pro anglickou a německou verzi webu (nepovinné)</summary>
          <p className="muted small">Když překlad nevyplníte, ukáže se na cizojazyčné verzi webu čeština.</p>
          {preklady.map((j) => (
            <div key={j.kod} className="preklad">
              <div className="field">
                <label htmlFor={`nadpis-${j.kod}`}>Nadpis · {j.nazev}</label>
                <input
                  id={`nadpis-${j.kod}`}
                  type="text"
                  maxLength={maxNadpis}
                  value={data.nadpis[j.kod] ?? ""}
                  onChange={(e) => setText("nadpis", j.kod, e.target.value)}
                  onFocus={() => setJazykNahledu(j.kod)}
                />
              </div>
              <div className="field">
                <label htmlFor={`text-${j.kod}`}>Text · {j.nazev}</label>
                <textarea
                  id={`text-${j.kod}`}
                  rows={3}
                  maxLength={maxText}
                  value={data.text[j.kod] ?? ""}
                  onChange={(e) => setText("text", j.kod, e.target.value)}
                  onFocus={() => setJazykNahledu(j.kod)}
                />
              </div>
            </div>
          ))}
        </details>

        <div className="actions" style={{ marginTop: 20 }}>
          <button className="btn accent" disabled={ceka}>{ceka ? "Ukládám…" : "Zveřejnit na web"}</button>
          <a className="btn ghost" href={zpetUrl}>Zrušit</a>
        </div>
        <p className="muted small" style={{ marginTop: 10 }}>Změna bude na webu {zpozdeni}.</p>
      </section>

      <section className="panel nahled-panel" aria-label="Náhled lišty">
        <div className="nahled-hlava">
          <h2>Náhled</h2>
          <div className="segment" role="group" aria-label="Jazyk náhledu">
            {jazyky.map((j) => (
              <button type="button" key={j.kod} aria-pressed={jazykNahledu === j.kod} onClick={() => setJazykNahledu(j.kod)}>
                {j.kod.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="segment" role="group" aria-label="Zařízení">
            <button type="button" aria-pressed={!mobil} onClick={() => setMobil(false)}>Počítač</button>
            <button type="button" aria-pressed={mobil} onClick={() => setMobil(true)}>Mobil</button>
          </div>
        </div>
        <div className={`nahled-web${mobil ? " mobil" : ""}`}>
          <div className="nahled-stranka" aria-hidden="true">
            <span /><span /><span />
          </div>
          {mobil && (
            <div className="nahled-cta" aria-hidden="true"><i>Zavolat</i><i>Rezervovat stůl</i></div>
          )}
          {nNadpis || nText ? (
            <div className={`vf-notice${data.zapnuto ? "" : " vypnuto"}`}>
              <svg className="vf-notice-ic" viewBox="0 0 24 24" aria-hidden="true">
                <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
                <path d="M3.5 10h17M8 3v4M16 3v4M9.5 13.5l5 5M14.5 13.5l-5 5" />
              </svg>
              <p>
                {nNadpis && <b>{nNadpis}</b>}
                {nText.split("\n").map((r, i, a) => (
                  <span key={i}>
                    {r}
                    {i < a.length - 1 && <br />}
                  </span>
                ))}
              </p>
              <span className="vf-notice-x" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </span>
            </div>
          ) : (
            <p className="nahled-prazdny">Začněte psát nadpis nebo text a lišta se tu ukáže.</p>
          )}
        </div>
        <p className="muted small" style={{ marginTop: 10 }}>
          {data.zapnuto ? `Na webu od ${datumCz(data.od)} do ${datumCz(data.do)}.` : "Lišta je vypnutá, na webu se neukáže."}
          {nahradni && " Překlad chybí, ukazuje se čeština."} Návštěvník ji může zavřít křížkem.
        </p>
      </section>
    </form>
  );
}

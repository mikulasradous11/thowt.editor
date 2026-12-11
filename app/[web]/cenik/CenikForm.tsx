"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import ChybaHlaska from "@/components/ChybaHlaska";
import type { Cenik, Tabulka } from "@/lib/moduly/cenik";
import type { Stav } from "./actions";

const cislo = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " "));
const naCislo = (s: string): number | null => {
  const t = s.replace(/[\s ]/g, "");
  return t === "" ? null : /^\d+$/.test(t) ? Number(t) : NaN;
};

export default function CenikForm({ vychozi, ulozit, zpozdeni }: { vychozi: Cenik; ulozit: (c: Cenik) => Promise<Stav>; zpozdeni: string }) {
  const [c, setC] = useState<Cenik>(vychozi);
  const [chyba, setChyba] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [ceka, start] = useTransition();
  const router = useRouter();
  const zmeneno = JSON.stringify(c) !== JSON.stringify(vychozi);

  const setTab = (i: number, z: Partial<Tabulka>) => setC((x) => ({ ...x, tabulky: x.tabulky.map((t, j) => (j === i ? { ...t, ...z } : t)) }));
  const setCena = (i: number, r: number, s: number, v: string) =>
    setTab(i, {
      radky: c.tabulky[i].radky.map((row, k) => (k === r ? { ...row, ceny: row.ceny.map((x, l) => (l === s ? (naCislo(v) as number) : x)) } : row)),
    });

  function uloz() {
    setChyba(null);
    setInfo(null);
    for (const t of c.tabulky) for (const r of t.radky) if (r.ceny.some((x) => Number.isNaN(x))) return setChyba(`${t.nazev}, ${r.nazev}: ceny pište jen číslicemi (např. 1500).`);
    start(async () => {
      try {
        const r = await ulozit(c);
        if (r.chyba) return setChyba(r.chyba);
        setInfo(`Ceník je uložený. Na webu bude ${zpozdeni} – na všech stránkách, kde se ceny objevují.`);
        router.refresh();
      } catch {
        setChyba("Spojení s editorem se přerušilo. Obnovte stránku a zkontrolujte, jestli se ceník uložil.");
      }
    });
  }

  return (
    <div>
      {chyba && <ChybaHlaska text={chyba} />}
      {info && <p className="msg ok" role="status">{info}</p>}
      <div className="panel">
        <div className="field" style={{ maxWidth: 200, marginBottom: 0 }}>
          <label htmlFor="rok">Rok ceníku</label>
          <input id="rok" type="text" inputMode="numeric" value={String(c.rok)} onChange={(e) => setC({ ...c, rok: Number(e.target.value.replace(/\D/g, "").slice(0, 4)) || 0 })} />
        </div>
        <p className="muted small" style={{ margin: "8px 0 0" }}>Ukazuje se v nadpisech „Ceník {c.rok}“ na webu.</p>
      </div>

      {c.tabulky.map((t, i) => {
        const vse = t.radky.flatMap((r) => r.ceny).filter((x): x is number => typeof x === "number" && !Number.isNaN(x));
        const od = vse.length ? Math.min(...vse) : null;
        return (
          <section className="panel cenik-tab" key={t.id}>
            <div className="hlavicka">
              <h2>{t.nazev}</h2>
              {od !== null && <span className="tag plan">na webu „od {cislo(od)} Kč/m“</span>}
            </div>
            <div className="radek-pole">
              <div className="field">
                <label>Název</label>
                <input type="text" value={t.nazev} onChange={(e) => setTab(i, { nazev: e.target.value })} />
              </div>
              <div className="field">
                <label>Doplněk nadpisu <span className="muted small">(nepovinné)</span></label>
                <input type="text" value={t.popis} placeholder="např. délka max. 20 m" onChange={(e) => setTab(i, { popis: e.target.value })} />
              </div>
            </div>
            <div className="tabulka-obal">
              <table className="cenik-edit">
                <thead>
                  <tr>
                    <th><input type="text" aria-label="Záhlaví prvního sloupce" value={t.prvni_sloupec} onChange={(e) => setTab(i, { prvni_sloupec: e.target.value })} /></th>
                    {t.sloupce.map((s, k) => (
                      <th key={k}>
                        <input type="text" aria-label={`Záhlaví sloupce ${k + 1}`} value={s} onChange={(e) => setTab(i, { sloupce: t.sloupce.map((x, l) => (l === k ? e.target.value : x)) })} />
                      </th>
                    ))}
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {t.radky.map((r, ri) => (
                    <tr key={ri}>
                      <th>
                        <input type="text" aria-label="Název řádku" value={r.nazev} onChange={(e) => setTab(i, { radky: t.radky.map((x, k) => (k === ri ? { ...x, nazev: e.target.value } : x)) })} />
                      </th>
                      {r.ceny.map((x, si) => (
                        <td key={si}>
                          <span className="cena-pole">
                            <input
                              type="text"
                              inputMode="numeric"
                              aria-label={`${r.nazev}, ${t.sloupce[si]}`}
                              className={Number.isNaN(x) ? "spatne" : undefined}
                              value={Number.isNaN(x) ? "" : cislo(x)}
                              placeholder="—"
                              onChange={(e) => setCena(i, ri, si, e.target.value)}
                            />
                            <span>Kč/m</span>
                          </span>
                        </td>
                      ))}
                      <td>
                        <button
                          type="button"
                          className="odebrat"
                          title="Odebrat řádek"
                          aria-label={`Odebrat řádek ${r.nazev}`}
                          disabled={t.radky.length < 2}
                          onClick={() => window.confirm(`Odebrat řádek „${r.nazev}“?`) && setTab(i, { radky: t.radky.filter((_, k) => k !== ri) })}
                        >
                          ×
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button type="button" className="btn ghost small" style={{ marginTop: 10 }} onClick={() => setTab(i, { radky: [...t.radky, { nazev: "", ceny: t.sloupce.map(() => null) }] })}>
              + Přidat řádek
            </button>
            <div className="radek-pole" style={{ marginTop: 18 }}>
              {t.doprava !== null && vychozi.tabulky[i].doprava !== null && (
                <div className="field">
                  <label>Doprava (Kč/km)</label>
                  <input type="text" inputMode="numeric" value={cislo(t.doprava)} onChange={(e) => setTab(i, { doprava: naCislo(e.target.value) ?? 0 })} />
                </div>
              )}
              {t.minimum !== null && vychozi.tabulky[i].minimum !== null && (
                <div className="field">
                  <label>Minimální cena zakázky (Kč)</label>
                  <input type="text" inputMode="numeric" value={cislo(t.minimum)} onChange={(e) => setTab(i, { minimum: naCislo(e.target.value) ?? 0 })} />
                </div>
              )}
            </div>
            <div className="field">
              <label>Poznámka pod tabulkou</label>
              <textarea rows={2} value={t.poznamka} onChange={(e) => setTab(i, { poznamka: e.target.value })} />
              {/\{(doprava|minimum)\}/.test(t.poznamka) && (
                <span className="muted small">
                  Na webu: {t.poznamka.replace(/\{doprava\}/g, cislo(t.doprava)).replace(/\{minimum\}/g, cislo(t.minimum))}
                </span>
              )}
            </div>
          </section>
        );
      })}

      <div className="ulozit-lista">
        <span className="muted small">{zmeneno ? "Máte neuložené změny." : "Bez změn."}</span>
        <div className="actions">
          <button type="button" className="btn ghost" disabled={!zmeneno || ceka} onClick={() => setC(vychozi)}>Vrátit změny</button>
          <button type="button" className="btn accent" disabled={!zmeneno || ceka} onClick={uloz}>{ceka ? "Ukládám…" : "Uložit ceník na web"}</button>
        </div>
      </div>
    </div>
  );
}

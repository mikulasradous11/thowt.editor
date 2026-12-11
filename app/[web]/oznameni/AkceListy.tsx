"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Stav } from "./actions";
import ChybaHlaska from "@/components/ChybaHlaska";

type Props = {
  upravitUrl: string;
  zapnuto: boolean;
  nadpis: string;
  prepnout: () => Promise<Stav>;
  smazat: () => Promise<Stav>;
};

export default function AkceListy({ upravitUrl, zapnuto, nadpis, prepnout, smazat }: Props) {
  const [ceka, startTransition] = useTransition();
  const [chyba, setChyba] = useState<string | null>(null);
  const router = useRouter();

  const spust = (akce: () => Promise<Stav>) =>
    startTransition(async () => {
      setChyba(null);
      try {
        const r = await akce();
        if (r.ok) router.refresh();
        else setChyba(r.chyba ?? "Nepovedlo se.");
      } catch (e) {
        console.error(e);
        setChyba("Spojení se přerušilo. Obnovte stránku.");
      }
    });

  return (
    <div>
      <div className="actions">
        <a className="btn ghost small" href={upravitUrl}>Upravit</a>
        <button type="button" className="btn ghost small" disabled={ceka} onClick={() => spust(prepnout)}>
          {zapnuto ? "Vypnout" : "Zapnout"}
        </button>
        <button
          type="button"
          className="btn ghost small danger"
          disabled={ceka}
          onClick={() => {
            if (window.confirm(`Opravdu smazat lištu „${nadpis}“? Tohle nejde vrátit.`)) spust(smazat);
          }}
        >
          Smazat
        </button>
      </div>
      {ceka && <p className="muted small">Ukládám…</p>}
      {chyba && <ChybaHlaska text={chyba} className="small odsad" />}
    </div>
  );
}

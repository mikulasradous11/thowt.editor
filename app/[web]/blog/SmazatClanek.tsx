"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import ChybaHlaska from "@/components/ChybaHlaska";
import type { Stav } from "./actions";

export default function SmazatClanek({ titulek, smazat }: { titulek: string; smazat: () => Promise<Stav> }) {
  const [ceka, start] = useTransition();
  const [chyba, setChyba] = useState<string | null>(null);
  const router = useRouter();
  return (
    <>
      <button
        type="button"
        className="btn ghost small danger"
        disabled={ceka}
        onClick={() => {
          if (!window.confirm(`Opravdu smazat článek „${titulek}“? Zmizí z webu. Pokud ho chcete jen dočasně skrýt, uložte ho jako koncept.`)) return;
          start(async () => {
            try {
              const r = await smazat();
              if (r.ok) router.push("?smazano=1");
              else setChyba(r.chyba ?? "Nepovedlo se.");
              router.refresh();
            } catch {
              setChyba("Spojení se přerušilo. Obnovte stránku.");
            }
          });
        }}
      >
        {ceka ? "Mažu…" : "Smazat"}
      </button>
      {chyba && <ChybaHlaska text={chyba} className="small odsad" />}
    </>
  );
}

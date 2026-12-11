"use client";

import { useEffect } from "react";
import KontaktSpravce from "@/components/KontaktSpravce";

/** Když se stránka nepodaří vykreslit: srozumitelná hláška místo prázdné chybové stránky. */
export default function Chyba({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="narrow" style={{ margin: "6vh auto 0" }}>
      <div className="panel">
        <h1>Něco se nepovedlo</h1>
        <p>
          Stránku se teď nepodařilo načíst. Nejčastěji pomůže ji načíst znovu. Pokud jste právě nahrávali menu,
          zkontrolujte v historii, jestli se uložilo, než ho nahrajete podruhé.
        </p>
        <KontaktSpravce className="kontakt" />
        <div className="actions">
          <button className="btn accent" onClick={() => retry()}>Zkusit znovu</button>
          <button className="btn ghost" onClick={() => window.location.reload()}>Načíst celou stránku</button>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useActionState } from "react";
import { resetovatHeslo, zalozitUzivatele, type Stav } from "./actions";

function Heslo({ stav }: { stav: Stav }) {
  if (stav.chyba) return <p className="msg err" role="alert">{stav.chyba}</p>;
  if (!stav.heslo) return null;
  return (
    <div className="msg ok" role="status">
      Dočasné heslo pro {stav.komu}: <span className="secret">{stav.heslo}</span>
      <br />
      <span className="small">Předejte ho osobně nebo telefonem. Zobrazí se jen teď; po přihlášení si ho člověk změní.</span>
    </div>
  );
}

export function NovyUzivatel({ weby }: { weby: { slug: string; nazev: string }[] }) {
  const [stav, akce, ceka] = useActionState<Stav, FormData>(zalozitUzivatele, {});
  const h = stav.hodnoty;
  return (
    <form action={akce} key={JSON.stringify(h ?? stav.heslo ?? "")}>
      <Heslo stav={stav} />
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
        <div className="field">
          <label htmlFor="n-name">Jméno</label>
          <input id="n-name" name="name" type="text" required placeholder="Jana Nováková" defaultValue={h?.name} />
        </div>
        <div className="field">
          <label htmlFor="n-email">E-mail</label>
          <input id="n-email" name="email" type="email" required autoComplete="off" defaultValue={h?.email} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="n-stitky">Štítky <span className="muted" style={{ fontWeight: 400 }}>(nepovinné)</span></label>
        <input id="n-stitky" name="stitky" type="text" placeholder="např. Majitel, Správce" defaultValue={h?.stitky} maxLength={120} />
        <p className="muted small" style={{ margin: "6px 0 0" }}>Jen popisek u jména, oddělte čárkou. Oprávnění nemění, ta nastavíte níže.</p>
      </div>
      <fieldset className="field" style={{ border: 0, padding: 0, margin: "0 0 16px" }}>
        <legend style={{ fontWeight: 600, fontSize: "0.92rem", marginBottom: 6 }}>Přístup k webům</legend>
        {weby.map((w) => (
          <label key={w.slug} className="check">
            <input type="checkbox" name="weby" value={w.slug} defaultChecked={h?.weby.includes(w.slug)} /> {w.nazev}
          </label>
        ))}
        <label className="check" style={{ marginTop: 8 }}>
          <input type="checkbox" name="admin" defaultChecked={h?.admin} /> Správce (vidí všechny weby a spravuje uživatele)
        </label>
      </fieldset>
      <button className="btn accent" disabled={ceka}>Založit uživatele</button>
    </form>
  );
}

export function ResetHesla({ id }: { id: number }) {
  const [stav, akce, ceka] = useActionState<Stav, FormData>(resetovatHeslo, {});
  return (
    <form action={akce}>
      <input type="hidden" name="id" value={id} />
      <Heslo stav={stav} />
      {!stav.heslo && (
        <button className="btn ghost small" disabled={ceka}>Nové dočasné heslo</button>
      )}
    </form>
  );
}

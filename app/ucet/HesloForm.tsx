"use client";

import { useActionState } from "react";
import { zmenitHeslo, type Stav } from "./actions";
import ChybaHlaska from "@/components/ChybaHlaska";

export default function HesloForm({ prvni }: { prvni: boolean }) {
  const [stav, akce, ceka] = useActionState<Stav, FormData>(zmenitHeslo, {});
  return (
    <form action={akce}>
      {stav.chyba && <ChybaHlaska text={stav.chyba} />}
      {stav.ok && <p className="msg ok" role="status">Heslo je změněné. Ostatní zařízení jsme odhlásili.</p>}
      <div className="field">
        <label htmlFor="stare">{prvni ? "Dočasné heslo od správce" : "Současné heslo"}</label>
        <input id="stare" name="stare" type="password" required autoComplete="current-password" />
      </div>
      <div className="field">
        <label htmlFor="nove">Nové heslo (aspoň 10 znaků)</label>
        <input id="nove" name="nove" type="password" required minLength={10} autoComplete="new-password" />
      </div>
      <div className="field">
        <label htmlFor="znovu">Nové heslo znovu</label>
        <input id="znovu" name="znovu" type="password" required minLength={10} autoComplete="new-password" />
      </div>
      <button className="btn accent" disabled={ceka}>Uložit heslo</button>
    </form>
  );
}

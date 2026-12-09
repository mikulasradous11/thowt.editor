"use client";

import { useActionState } from "react";
import { prihlasit, type Stav } from "./actions";

export default function LoginForm() {
  const [stav, akce, ceka] = useActionState<Stav, FormData>(prihlasit, {});
  return (
    <form action={akce}>
      {stav.chyba && <p className="msg err" role="alert">{stav.chyba}</p>}
      <div className="field">
        <label htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" autoComplete="username" required defaultValue={stav.email} />
      </div>
      <div className="field">
        <label htmlFor="heslo">Heslo</label>
        <input id="heslo" name="heslo" type="password" autoComplete="current-password" required />
      </div>
      <button className="btn accent block" disabled={ceka}>
        {ceka ? "Přihlašuji…" : "Přihlásit se"}
      </button>
    </form>
  );
}

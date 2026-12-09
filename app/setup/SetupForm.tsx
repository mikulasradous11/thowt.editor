"use client";

import { useActionState } from "react";
import { zalozitAdmina, type Stav } from "./actions";

export default function SetupForm() {
  const [stav, akce, ceka] = useActionState<Stav, FormData>(zalozitAdmina, {});
  return (
    <form action={akce}>
      {stav.chyba && <p className="msg err" role="alert">{stav.chyba}</p>}
      <div className="field">
        <label htmlFor="token">Kód pro nastavení (SETUP_TOKEN)</label>
        <input id="token" name="token" type="password" required autoComplete="off" />
      </div>
      <div className="field">
        <label htmlFor="name">Vaše jméno</label>
        <input id="name" name="name" type="text" required defaultValue={stav.name} key={`n${stav.name}`} />
      </div>
      <div className="field">
        <label htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" required autoComplete="username" defaultValue={stav.email} key={`e${stav.email}`} />
      </div>
      <div className="field">
        <label htmlFor="heslo">Heslo (aspoň 10 znaků)</label>
        <input id="heslo" name="heslo" type="password" required minLength={10} autoComplete="new-password" />
      </div>
      <button className="btn accent block" disabled={ceka}>Založit správce</button>
    </form>
  );
}

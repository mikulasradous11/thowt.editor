"use server";

import { redirect } from "next/navigation";
import { one, q } from "@/lib/db";
import { over, slabeHeslo, zahashuj } from "@/lib/heslo";
import { vyzadujUzivatele, zalozSession, zrusVsechnySessions } from "@/lib/auth";

export type Stav = { chyba?: string; ok?: boolean };

export async function zmenitHeslo(_: Stav, fd: FormData): Promise<Stav> {
  const u = await vyzadujUzivatele({ povolitZmenuHesla: true });
  const stare = String(fd.get("stare") ?? "");
  const nove = String(fd.get("nove") ?? "");
  const znovu = String(fd.get("znovu") ?? "");
  const r = await one<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = $1", [u.id]);
  if (!r || !(await over(stare, r.password_hash))) return { chyba: "Současné heslo nesedí." };
  const slabe = slabeHeslo(nove);
  if (slabe) return { chyba: slabe };
  if (nove !== znovu) return { chyba: "Nová hesla se neshodují." };
  if (nove === stare) return { chyba: "Nové heslo musí být jiné než současné." };
  await q("UPDATE users SET password_hash = $1, must_change_password = FALSE WHERE id = $2", [await zahashuj(nove), u.id]);
  await zrusVsechnySessions(u.id);
  await zalozSession(u.id);
  if (u.must_change_password) redirect("/");
  return { ok: true };
}

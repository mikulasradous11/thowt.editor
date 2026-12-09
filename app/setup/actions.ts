"use server";

import { timingSafeEqual } from "node:crypto";
import { redirect } from "next/navigation";
import { one, q } from "@/lib/db";
import { slabeHeslo, zahashuj } from "@/lib/heslo";
import { normalizujEmail, zalozSession } from "@/lib/auth";

export type Stav = { chyba?: string; name?: string; email?: string };

function tokenSedi(zadany: string): boolean {
  const ocek = process.env.SETUP_TOKEN || "";
  if (ocek.length < 16) return false;
  const a = Buffer.from(zadany), b = Buffer.from(ocek);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function zalozitAdmina(_: Stav, fd: FormData): Promise<Stav> {
  const pocet = await one<{ n: string }>("SELECT count(*) AS n FROM users");
  if (Number(pocet?.n) > 0) return { chyba: "Editor už je nastavený. Přihlaste se." };
  const name = String(fd.get("name") ?? "").trim();
  const email = normalizujEmail(String(fd.get("email") ?? ""));
  if (!tokenSedi(String(fd.get("token") ?? ""))) return { chyba: "Nesprávný kód pro nastavení (SETUP_TOKEN).", name, email };
  const heslo = String(fd.get("heslo") ?? "");
  if (!name || !email.includes("@")) return { chyba: "Vyplňte jméno a platný e-mail.", name, email };
  const slabe = slabeHeslo(heslo);
  if (slabe) return { chyba: slabe, name, email };
  const r = await one<{ id: number }>(
    `INSERT INTO users (email, name, password_hash, is_admin, must_change_password)
     SELECT $1, $2, $3, TRUE, FALSE WHERE NOT EXISTS (SELECT 1 FROM users) RETURNING id`,
    [email, name, await zahashuj(heslo)],
  );
  if (!r) return { chyba: "Editor už je nastavený." };
  await zalozSession(r.id);
  redirect("/admin");
}

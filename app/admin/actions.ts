"use server";

import { revalidatePath } from "next/cache";
import { one, q } from "@/lib/db";
import { docasneHeslo, zahashuj } from "@/lib/heslo";
import { normalizujEmail, vyzadujAdmina, zrusVsechnySessions } from "@/lib/auth";
import { WEBY } from "@/lib/weby";

export type Stav = { chyba?: string; heslo?: string; komu?: string; hodnoty?: { name: string; email: string; weby: string[]; admin: boolean } };

const platneWeby = (fd: FormData) => fd.getAll("weby").map(String).filter((s) => WEBY.some((w) => w.slug === s));

export async function zalozitUzivatele(_: Stav, fd: FormData): Promise<Stav> {
  await vyzadujAdmina();
  const name = String(fd.get("name") ?? "").trim();
  const email = normalizujEmail(String(fd.get("email") ?? ""));
  const isAdmin = fd.get("admin") === "on";
  const weby = platneWeby(fd);
  const hodnoty = { name, email, weby, admin: isAdmin };
  if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { chyba: "Vyplňte jméno a platný e-mail.", hodnoty };
  if (!isAdmin && weby.length === 0) return { chyba: "Vyberte aspoň jeden web.", hodnoty };
  if (await one("SELECT 1 FROM users WHERE email = $1", [email])) return { chyba: "Uživatel s tímto e-mailem už existuje.", hodnoty };
  const heslo = docasneHeslo();
  const u = await one<{ id: number }>(
    "INSERT INTO users (email, name, password_hash, is_admin) VALUES ($1, $2, $3, $4) RETURNING id",
    [email, name, await zahashuj(heslo), isAdmin],
  );
  for (const w of weby) await q("INSERT INTO user_sites (user_id, site) VALUES ($1, $2)", [u!.id, w]);
  revalidatePath("/admin");
  return { heslo, komu: `${name} (${email})` };
}

export async function resetovatHeslo(_: Stav, fd: FormData): Promise<Stav> {
  await vyzadujAdmina();
  const id = Number(fd.get("id"));
  const u = await one<{ name: string; email: string }>("SELECT name, email FROM users WHERE id = $1", [id]);
  if (!u) return { chyba: "Uživatel neexistuje." };
  const heslo = docasneHeslo();
  await q("UPDATE users SET password_hash = $1, must_change_password = TRUE WHERE id = $2", [await zahashuj(heslo), id]);
  await q("DELETE FROM login_attempts WHERE email = $1", [u.email]);
  await zrusVsechnySessions(id);
  revalidatePath("/admin");
  return { heslo, komu: `${u.name} (${u.email})` };
}

export async function ulozitWeby(fd: FormData) {
  await vyzadujAdmina();
  const id = Number(fd.get("id"));
  const weby = platneWeby(fd);
  await q("DELETE FROM user_sites WHERE user_id = $1", [id]);
  for (const w of weby) await q("INSERT INTO user_sites (user_id, site) VALUES ($1, $2)", [id, w]);
  revalidatePath("/admin");
}

export async function prepnoutAktivni(fd: FormData) {
  const ja = await vyzadujAdmina();
  const id = Number(fd.get("id"));
  if (id === ja.id) return; // sám sebe nezablokuje
  await q("UPDATE users SET disabled = NOT disabled WHERE id = $1", [id]);
  await zrusVsechnySessions(id);
  revalidatePath("/admin");
}

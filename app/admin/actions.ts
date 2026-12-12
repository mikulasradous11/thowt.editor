"use server";

import { rozeberStitky } from "@/lib/stitky";
import { revalidatePath } from "next/cache";
import { one, q } from "@/lib/db";
import { docasneHeslo, zahashuj } from "@/lib/heslo";
import { normalizujEmail, vyzadujAdmina, zrusVsechnySessions } from "@/lib/auth";
import { WEBY } from "@/lib/weby";

export type Stav = { chyba?: string; heslo?: string; komu?: string; hodnoty?: { name: string; email: string; weby: string[]; admin: boolean; stitky: string } };

/** Záznam do přehledu změn (Můj účet → Přehled), web "_ucty" = správa účtů. */
async function zapis(ja: { id: number; name: string }, summary: string) {
  await q("INSERT INTO changes (site, module, user_id, user_name, summary) VALUES ('_ucty', 'ucty', $1, $2, $3)", [ja.id, ja.name, summary]);
}

const nazvyWebu = (weby: string[]) => weby.map((s) => WEBY.find((w) => w.slug === s)?.nazev ?? s).join(", ") || "žádné";

export async function ulozitStitky(fd: FormData) {
  const ja = await vyzadujAdmina();
  const id = Number(fd.get("id"));
  const stitky = rozeberStitky(String(fd.get("stitky") ?? ""));
  const u = await one<{ name: string }>("UPDATE users SET labels = $2 WHERE id = $1 RETURNING name", [id, stitky]);
  if (!u) return;
  await zapis(ja, `Štítky ${u.name}: ${stitky.join(", ") || "výchozí"}`);
  revalidatePath("/admin");
  revalidatePath("/ucet");
}

const platneWeby = (fd: FormData) => fd.getAll("weby").map(String).filter((s) => WEBY.some((w) => w.slug === s));

export async function zalozitUzivatele(_: Stav, fd: FormData): Promise<Stav> {
  const ja = await vyzadujAdmina();
  const name = String(fd.get("name") ?? "").trim();
  const email = normalizujEmail(String(fd.get("email") ?? ""));
  const isAdmin = fd.get("admin") === "on";
  const weby = platneWeby(fd);
  const hodnoty = { name, email, weby, admin: isAdmin, stitky: String(fd.get("stitky") ?? "") };
  if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { chyba: "Vyplňte jméno a platný e-mail.", hodnoty };
  if (!isAdmin && weby.length === 0) return { chyba: "Vyberte aspoň jeden web.", hodnoty };
  if (await one("SELECT 1 FROM users WHERE email = $1", [email])) return { chyba: "Uživatel s tímto e-mailem už existuje.", hodnoty };
  const heslo = docasneHeslo();
  const u = await one<{ id: number }>(
    "INSERT INTO users (email, name, password_hash, is_admin, labels) VALUES ($1, $2, $3, $4, $5) RETURNING id",
    [email, name, await zahashuj(heslo), isAdmin, rozeberStitky(String(fd.get("stitky") ?? ""))],
  );
  for (const w of weby) await q("INSERT INTO user_sites (user_id, site) VALUES ($1, $2)", [u!.id, w]);
  await zapis(ja, `Nový účet: ${name} (${isAdmin ? "správce" : nazvyWebu(weby)})`);
  revalidatePath("/admin");
  return { heslo, komu: `${name} (${email})` };
}

export async function resetovatHeslo(_: Stav, fd: FormData): Promise<Stav> {
  const ja = await vyzadujAdmina();
  const id = Number(fd.get("id"));
  const u = await one<{ name: string; email: string }>("SELECT name, email FROM users WHERE id = $1", [id]);
  if (!u) return { chyba: "Uživatel neexistuje." };
  const heslo = docasneHeslo();
  await q("UPDATE users SET password_hash = $1, must_change_password = TRUE WHERE id = $2", [await zahashuj(heslo), id]);
  await q("DELETE FROM login_attempts WHERE email = $1", [u.email]);
  await zrusVsechnySessions(id);
  await zapis(ja, `Nové dočasné heslo: ${u.name}`);
  revalidatePath("/admin");
  return { heslo, komu: `${u.name} (${u.email})` };
}

export async function ulozitWeby(fd: FormData) {
  const ja = await vyzadujAdmina();
  const id = Number(fd.get("id"));
  const weby = platneWeby(fd);
  const u = await one<{ name: string }>("SELECT name FROM users WHERE id = $1", [id]);
  if (!u) return;
  await q("DELETE FROM user_sites WHERE user_id = $1", [id]);
  for (const w of weby) await q("INSERT INTO user_sites (user_id, site) VALUES ($1, $2)", [id, w]);
  await zapis(ja, `Přístupy ${u.name}: ${nazvyWebu(weby)}`);
  revalidatePath("/admin");
}

export async function prepnoutAktivni(fd: FormData) {
  const ja = await vyzadujAdmina();
  const id = Number(fd.get("id"));
  if (id === ja.id) return; // sám sebe nezablokuje
  const u = await one<{ name: string; disabled: boolean }>("UPDATE users SET disabled = NOT disabled WHERE id = $1 RETURNING name, disabled", [id]);
  if (!u) return;
  await zrusVsechnySessions(id);
  await zapis(ja, `${u.disabled ? "Zablokovaný" : "Odblokovaný"} účet: ${u.name}`);
  revalidatePath("/admin");
}

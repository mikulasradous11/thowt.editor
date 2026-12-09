"use server";

import { redirect } from "next/navigation";
import { odhlas, prihlas } from "@/lib/auth";

export type Stav = { chyba?: string; email?: string };

export async function prihlasit(_: Stav, fd: FormData): Promise<Stav> {
  const email = String(fd.get("email") ?? "");
  const heslo = String(fd.get("heslo") ?? "");
  if (!email || !heslo) return { chyba: "Vyplňte e-mail i heslo.", email };
  const r = await prihlas(email, heslo);
  if (!r.ok) return { chyba: r.chyba, email };
  redirect("/");
}

export async function odhlasit() {
  await odhlas();
  redirect("/login");
}

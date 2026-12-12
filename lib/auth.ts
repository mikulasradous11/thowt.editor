import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { q, one } from "./db";
import { over } from "./heslo";
import { web, type Web } from "./weby";

const COOKIE = "thowt_session";
const SESSION_DNI = 30;
/** Ochrana proti hádání hesel: max. pokusů za okno. */
const LIMIT_EMAIL = 5;
const LIMIT_IP = 20;
const OKNO_MIN = 15;

export type Uzivatel = {
  id: number;
  email: string;
  name: string;
  is_admin: boolean;
  must_change_password: boolean;
  weby: string[];
  /** vlastní štítky („Majitel“, „Správce“ …), jen popisek */
  stitky: string[];
};

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function ipAdresa(): Promise<string> {
  const h = await headers();
  return h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "neznámá";
}

export function normalizujEmail(e: string): string {
  return e.trim().toLowerCase();
}

export async function jeZablokovano(email: string, ip: string): Promise<boolean> {
  const r = await one<{ e: string; i: string }>(
    `SELECT
       (SELECT count(*) FROM login_attempts WHERE email = $1 AND created_at > now() - ($3 || ' minutes')::interval) AS e,
       (SELECT count(*) FROM login_attempts WHERE ip = $2 AND created_at > now() - ($3 || ' minutes')::interval) AS i`,
    [email, ip, String(OKNO_MIN)],
  );
  return Number(r?.e) >= LIMIT_EMAIL || Number(r?.i) >= LIMIT_IP;
}

/** Ověří e-mail a heslo. Vrací id uživatele, nebo chybovou hlášku. */
export async function prihlas(emailRaw: string, heslo: string): Promise<{ ok: true } | { ok: false; chyba: string }> {
  const email = normalizujEmail(emailRaw);
  const ip = await ipAdresa();
  if (await jeZablokovano(email, ip)) {
    return { ok: false, chyba: `Příliš mnoho pokusů. Zkuste to znovu za ${OKNO_MIN} minut.` };
  }
  const u = await one<{ id: number; password_hash: string; disabled: boolean }>(
    "SELECT id, password_hash, disabled FROM users WHERE email = $1",
    [email],
  );
  // I pro neexistující účet ověřujeme heslo, aby z doby odezvy nešlo poznat, jestli e-mail existuje.
  const dummy = "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$" + "A".repeat(86) + "==";
  const sedi = await over(heslo, u?.password_hash ?? dummy);
  if (!u || !sedi || u.disabled) {
    await q("INSERT INTO login_attempts (email, ip) VALUES ($1, $2)", [email, ip]);
    await q("DELETE FROM login_attempts WHERE created_at < now() - interval '1 day'");
    return { ok: false, chyba: "Nesprávný e-mail nebo heslo." };
  }
  await q("DELETE FROM login_attempts WHERE email = $1", [email]);
  await zalozSession(u.id);
  return { ok: true };
}

export async function zalozSession(userId: number) {
  const token = randomBytes(32).toString("base64url");
  await q(
    `INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + ($3 || ' days')::interval)`,
    [sha(token), userId, String(SESSION_DNI)],
  );
  await q("DELETE FROM sessions WHERE expires_at < now()");
  await q("UPDATE users SET last_login_at = now() WHERE id = $1", [userId]);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DNI * 24 * 3600,
  });
}

export async function odhlas() {
  const c = await cookies();
  const t = c.get(COOKIE)?.value;
  if (t) await q("DELETE FROM sessions WHERE token_hash = $1", [sha(t)]);
  c.delete(COOKIE);
}

/** Odhlásí uživatele ze všech zařízení (po změně / resetu hesla). */
export async function zrusVsechnySessions(userId: number) {
  await q("DELETE FROM sessions WHERE user_id = $1", [userId]);
}

export async function aktualniUzivatel(): Promise<Uzivatel | null> {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  const u = await one<Omit<Uzivatel, "weby">>(
    `SELECT u.id, u.email, u.name, u.is_admin, u.must_change_password, u.labels AS stitky
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now() AND NOT u.disabled`,
    [sha(t)],
  );
  if (!u) return null;
  const weby = (await q<{ site: string }>("SELECT site FROM user_sites WHERE user_id = $1 ORDER BY site", [u.id])).map(
    (r) => r.site,
  );
  return { ...u, weby };
}

/** Pro stránky a akce: přihlášený uživatel, jinak přesměrování na přihlášení. */
export async function vyzadujUzivatele(opts: { povolitZmenuHesla?: boolean } = {}): Promise<Uzivatel> {
  const u = await aktualniUzivatel();
  if (!u) redirect("/login");
  if (u.must_change_password && !opts.povolitZmenuHesla) redirect("/ucet?prvni=1");
  return u;
}

export async function vyzadujAdmina(): Promise<Uzivatel> {
  const u = await vyzadujUzivatele();
  if (!u.is_admin) redirect("/");
  return u;
}

export function smiNaWeb(u: Uzivatel, slug: string): boolean {
  return u.is_admin || u.weby.includes(slug);
}

/** Přihlášený uživatel s přístupem k webu. Oprávnění se kontroluje vždy na serveru. */
export async function vyzadujWeb(slug: string): Promise<{ u: Uzivatel; w: Web }> {
  const u = await vyzadujUzivatele();
  const w = web(slug);
  if (!w || !smiNaWeb(u, slug)) redirect("/");
  return { u, w };
}

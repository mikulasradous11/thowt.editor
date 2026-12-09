import { randomBytes, randomInt, scrypt as scryptCb, timingSafeEqual } from "node:crypto";

/** Hashování hesel: scrypt (vestavěný v Node.js, bez nativních závislostí). */

const N = 16384, R = 8, P = 1, KEYLEN = 64;

function scrypt(heslo: string, salt: Buffer, n = N, r = R, p = P): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scryptCb(heslo.normalize("NFKC"), salt, KEYLEN, { N: n, r, p, maxmem: 64 * 1024 * 1024 }, (e, key) =>
      e ? reject(e) : resolve(key),
    ),
  );
}

export async function zahashuj(heslo: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(heslo, salt);
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function over(heslo: string, ulozeno: string): Promise<boolean> {
  const [alg, n, r, p, salt, hash] = ulozeno.split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const key = await scrypt(heslo, Buffer.from(salt, "base64"), +n, +r, +p);
  const ocek = Buffer.from(hash, "base64");
  return key.length === ocek.length && timingSafeEqual(key, ocek);
}

/** Pravidla pro heslo; vrací chybovou hlášku, nebo null. */
export function slabeHeslo(heslo: string): string | null {
  if (heslo.length < 10) return "Heslo musí mít aspoň 10 znaků.";
  if (heslo.length > 200) return "Heslo je příliš dlouhé.";
  return null;
}

/** Dočasné heslo, které admin předá člověku (snadno se přepisuje: bez 0/O, 1/l). */
export function docasneHeslo(): string {
  const abc = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 12; i++) s += abc[randomInt(abc.length)];
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`;
}

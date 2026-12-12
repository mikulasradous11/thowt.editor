/**
 * Štítky u účtu ("Majitel", "Správce", "Kuchař" …) – jen popisek pro lidi,
 * na oprávnění nemají vliv (ta určuje is_admin + přístupy k webům).
 */
export const MAX_STITKU = 4;
export const MAX_DELKA = 24;

/** "majitel, správce" → ["Majitel", "Správce"]; bez prázdných, bez duplicit. */
export function rozeberStitky(text: string): string[] {
  const out: string[] = [];
  for (const s of text.split(/[,;\n]/)) {
    const r = s.replace(/\s+/g, " ").trim().slice(0, MAX_DELKA);
    const t = r.charAt(0).toLocaleUpperCase("cs") + r.slice(1);
    if (t && !out.some((o) => o.toLocaleLowerCase("cs") === t.toLocaleLowerCase("cs"))) out.push(t);
  }
  return out.slice(0, MAX_STITKU);
}

/** Co ukázat: vlastní štítky, jinak výchozí podle oprávnění. */
export function stitkyKZobrazeni(u: { is_admin: boolean; stitky?: string[] | null }): string[] {
  return u.stitky && u.stitky.length > 0 ? u.stitky : [u.is_admin ? "Správce" : "Uživatel"];
}

import "server-only";
import sharp, { type Metadata } from "sharp";
import type { ModulMenu } from "../weby";

export const MAX_VSTUP_B = 4 * 1024 * 1024;
/** Stejný limit kontroluje web (tools/check_site.py). */
export const MAX_VYSTUP_B = 3 * 1024 * 1024;
/** Odchylka poměru stran, do které obrázek jen ořízneme; víc = doplníme bílé okraje. */
const TOLERANCE_POMERU = 0.03;

export class MenuChyba extends Error {}

export type Vysledek = { png: Buffer; puvodni: { sirka: number; vyska: number }; okraje: boolean };

/**
 * Upraví nahraný obrázek na přesný rozměr menu (PNG, např. 1080 × 1350):
 * - otočí podle EXIF (fotky z mobilu), průhlednost vyplní bílou,
 * - při skoro stejném poměru stran jen dorovná ořezem, jinak doplní bílé okraje (nic neořízne),
 * - zkomprimuje, aby se vešel do limitu webu.
 */
export async function upravMenu(vstup: Buffer, m: ModulMenu): Promise<Vysledek> {
  if (vstup.length === 0) throw new MenuChyba("Soubor je prázdný.");
  if (vstup.length > MAX_VSTUP_B) throw new MenuChyba("Soubor je moc velký (max. 4 MB).");

  let meta: Metadata;
  try {
    meta = await sharp(vstup, { limitInputPixels: 50_000_000 }).metadata();
  } catch {
    throw new MenuChyba("Soubor není obrázek, který umíme přečíst (použijte PNG nebo JPG).");
  }
  if (!meta.format || !["png", "jpeg", "webp", "heif"].includes(meta.format)) {
    throw new MenuChyba("Nepodporovaný formát. Nahrajte PNG nebo JPG.");
  }
  const otoceno = (meta.orientation ?? 1) >= 5;
  const sirka = (otoceno ? meta.height : meta.width) ?? 0;
  const vyska = (otoceno ? meta.width : meta.height) ?? 0;
  if (sirka < 400 || vyska < 400) throw new MenuChyba(`Obrázek je moc malý (${sirka} × ${vyska}). Menu by bylo nečitelné.`);

  const cil = m.sirka / m.vyska;
  const okraje = Math.abs(sirka / vyska - cil) / cil > TOLERANCE_POMERU;

  const zaklad = sharp(vstup, { limitInputPixels: 50_000_000 })
    .rotate()
    .resize(m.sirka, m.vyska, {
      fit: okraje ? "contain" : "cover",
      background: { r: 255, g: 255, b: 255, alpha: 1 },
      kernel: "lanczos3",
    })
    .flatten({ background: "#ffffff" })
    .removeAlpha();

  let png = await zaklad.clone().png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer();
  if (png.length > MAX_VYSTUP_B) {
    png = await zaklad.clone().png({ compressionLevel: 9, palette: true, quality: 95, colours: 256, effort: 1 }).toBuffer();
  }
  if (png.length > MAX_VYSTUP_B) throw new MenuChyba("Obrázek se nepodařilo zmenšit pod 3 MB.");

  const kontrola = await sharp(png).metadata();
  if (kontrola.width !== m.sirka || kontrola.height !== m.vyska) throw new MenuChyba("Chyba při úpravě rozměru.");

  return { png, puvodni: { sirka, vyska }, okraje };
}

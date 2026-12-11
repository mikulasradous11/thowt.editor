"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Stav } from "./actions";
import ChybaHlaska from "@/components/ChybaHlaska";

type Props = {
  akce: (s: Stav, fd: FormData) => Promise<Stav>;
  sirka: number;
  vyska: number;
  aktualniUrl: string;
  webUrl: string;
  zpozdeni: string;
};

const MAX_UPLOAD = 3.8 * 1024 * 1024;

/** Zmenší obrázek v prohlížeči na přesný rozměr menu (stejná pravidla jako server). */
async function priprav(file: File, W: number, H: number): Promise<{ blob: Blob; okraje: boolean }> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const cil = W / H;
  const okraje = Math.abs(bmp.width / bmp.height - cil) / cil > 0.03;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, W, H);
  g.imageSmoothingQuality = "high";
  const s = okraje ? Math.min(W / bmp.width, H / bmp.height) : Math.max(W / bmp.width, H / bmp.height);
  const w = bmp.width * s, h = bmp.height * s;
  g.drawImage(bmp, (W - w) / 2, (H - h) / 2, w, h);
  bmp.close();
  const toBlob = (type: string, q?: number) =>
    new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("toBlob"))), type, q));
  let blob = await toBlob("image/png");
  if (blob.size > MAX_UPLOAD) blob = await toBlob("image/jpeg", 0.92); // server z něj stejně udělá PNG
  return { blob, okraje };
}

export default function NahratMenu({ akce, sirka, vyska, aktualniUrl, webUrl, zpozdeni }: Props) {
  const [stav, setStav] = useState<Stav>({});
  const [ceka, startTransition] = useTransition();
  const router = useRouter();
  const [nahled, setNahled] = useState<{ url: string; blob: Blob; okraje: boolean; nazev: string } | null>(null);
  const [chyba, setChyba] = useState<string | null>(null);
  const [pripravuji, setPripravuji] = useState(false);
  const [nad, setNad] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (stav.ok) setNahled(null);
  }, [stav]);
  useEffect(() => () => { if (nahled) URL.revokeObjectURL(nahled.url); }, [nahled]);

  async function vyber(file: File | undefined) {
    setChyba(null);
    if (!file) return;
    if (!file.type.startsWith("image/")) return setChyba("Vyberte obrázek (PNG nebo JPG).");
    if (file.size > 40 * 1024 * 1024) return setChyba("Soubor je moc velký.");
    setPripravuji(true);
    try {
      const { blob, okraje } = await priprav(file, sirka, vyska);
      setNahled({ url: URL.createObjectURL(blob), blob, okraje, nazev: file.name });
    } catch {
      setChyba("Tento obrázek neumíme otevřít. Zkuste PNG nebo JPG.");
    } finally {
      setPripravuji(false);
      if (input.current) input.current.value = "";
    }
  }

  function zverejnit() {
    if (!nahled) return;
    const fd = new FormData();
    fd.set("menu", new File([nahled.blob], nahled.blob.type === "image/png" ? "menu.png" : "menu.jpg", { type: nahled.blob.type }));
    startTransition(async () => {
      try {
        const r = await akce(stav, fd);
        setStav(r);
        if (r.ok) router.refresh(); // historie a „Teď v editoru“
      } catch (e) {
        // Výpadek spojení, nová verze editoru nasazená během práce apod.: stránka nesmí spadnout.
        console.error(e);
        setStav({
          chyba:
            "Spojení s editorem se přerušilo. Obnovte stránku a v historii zkontrolujte, jestli se menu uložilo; pokud ne, nahrajte ho znovu.",
        });
      }
    });
  }

  return (
    <div className="menu-layout">
      <section className="panel" aria-labelledby="nove">
        <h2 id="nove">Nové menu</h2>
        <p className="muted small">Na webu se objeví {zpozdeni} po zveřejnění, nahrávejte ho proto s předstihem.</p>
        {stav.ok && <p className="msg ok" role="status">{stav.ok}</p>}
        {(chyba || stav.chyba) && <ChybaHlaska text={(chyba || stav.chyba)!} />}

        {!nahled ? (
          <label
            className={`drop${nad ? " over" : ""}`}
            onDragOver={(e) => { e.preventDefault(); setNad(true); }}
            onDragLeave={() => setNad(false)}
            onDrop={(e) => { e.preventDefault(); setNad(false); vyber(e.dataTransfer.files[0]); }}
          >
            <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/heic" onChange={(e) => vyber(e.target.files?.[0])} />
            <span>
              <strong>{pripravuji ? "Připravuji náhled…" : "Vyberte obrázek s menu"}</strong>
              <span className="muted small">PNG nebo JPG, ideálně {sirka} × {vyska} px (na výšku 4 : 5). Jde i přetáhnout sem.</span>
            </span>
          </label>
        ) : (
          <>
            <img className="menu-img" src={nahled.url} alt="Náhled nového menu" />
            <p className="muted small" style={{ marginTop: 8 }}>
              {nahled.nazev}
              {nahled.okraje && " · obrázek má jiný poměr stran, doplnili jsme bílé okraje"}
            </p>
            <p className="small">Zkontrolujte, že je menu čitelné a má správné datum.</p>
            <div className="actions">
              <button className="btn accent" onClick={zverejnit} disabled={ceka}>
                {ceka ? "Odesílám…" : "Zveřejnit na web"}
              </button>
              <button className="btn ghost" onClick={() => setNahled(null)} disabled={ceka}>Vybrat jiný</button>
            </div>
          </>
        )}
      </section>

      <section className="panel" aria-labelledby="ted">
        <h2 id="ted">Teď v editoru</h2>
        <AktualniMenu url={`${aktualniUrl}?t=${stav.cas ?? 0}`} />
        <p className="small" style={{ marginTop: 8 }}>
          <a href={webUrl} target="_blank" rel="noreferrer">Zobrazit na webu ↗</a>
        </p>
      </section>
    </div>
  );
}

function AktualniMenu({ url }: { url: string }) {
  const [chyba, setChyba] = useState(false);
  useEffect(() => setChyba(false), [url]);
  if (chyba) return <div className="menu-empty">Aktuální menu se nepodařilo načíst.</div>;
  return <img key={url} className="menu-img" src={url} alt="Aktuální týdenní menu" onError={() => setChyba(true)} />;
}

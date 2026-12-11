"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { dobaCteni, textNaHtml } from "@/lib/nekopu/text";
import ChybaHlaska from "@/components/ChybaHlaska";
import type { Data, Stav, StavFotky } from "./actions";

type Fotka = { web: string; nazev: string };

type Props = {
  web: string;
  webUrl: string;
  vychozi: Data;
  existuje: boolean;
  zverejneny: boolean;
  galerie: Fotka[];
  ulozit: (d: Data) => Promise<Stav>;
  nahrat: (fd: FormData) => Promise<StavFotky>;
  zpetUrl: string;
  limity: Record<string, number>;
};

const MAX_UPLOAD = 3.5 * 1024 * 1024;

/** Zmenší fotku v prohlížeči (max. 2000 px, JPEG), ať projde limitem nahrávání. */
async function zmensi(file: File): Promise<File> {
  if (file.size <= MAX_UPLOAD && /jpe?g$/i.test(file.type)) return file;
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const s = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * s);
  c.height = Math.round(bmp.height * s);
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("toBlob"))), "image/jpeg", 0.9));
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
}

const datumCz = (iso: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return `${d}. ${m}. ${y}`;
};

export default function ClanekForm({ web, webUrl, vychozi, existuje, zverejneny, galerie: galerieStart, ulozit, nahrat, zpetUrl, limity }: Props) {
  const [d, setD] = useState<Data>(vychozi);
  const [chyba, setChyba] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [ceka, startTransition] = useTransition();
  const [nahrava, setNahrava] = useState(false);
  const [galerie, setGalerie] = useState<Fotka[]>(galerieStart);
  const [vyber, setVyber] = useState<null | "obrazek" | "text">(null);
  const [zalozka, setZalozka] = useState<"upravit" | "nahled">("upravit");
  const telo = useRef<HTMLTextAreaElement>(null);
  const soubor = useRef<HTMLInputElement>(null);
  const kamNahrat = useRef<"obrazek" | "text">("obrazek");
  const router = useRouter();

  const set = (z: Partial<Data>) => setD((x) => ({ ...x, ...z }));
  const src = (w: string, nahled = false) => `/api/${web}/soubor?f=${encodeURIComponent(w)}${nahled ? "&nahled=1" : ""}`;

  // ---- vkládání do textu
  function vloz(pred: string, po = "", vychoziText = "") {
    const t = telo.current;
    if (!t) return;
    const a = t.selectionStart, b = t.selectionEnd;
    const oznaceno = d.telo.slice(a, b) || vychoziText;
    const novy = d.telo.slice(0, a) + pred + oznaceno + po + d.telo.slice(b);
    set({ telo: novy });
    requestAnimationFrame(() => {
      t.focus();
      t.setSelectionRange(a + pred.length, a + pred.length + oznaceno.length);
    });
  }
  function vlozBlok(blok: string) {
    const t = telo.current;
    const a = t ? t.selectionStart : d.telo.length;
    const pred = d.telo.slice(0, a).replace(/\s*$/, "");
    const po = d.telo.slice(a).replace(/^\s*/, "");
    const novy = (pred ? pred + "\n\n" : "") + blok + (po ? "\n\n" + po : "\n");
    set({ telo: novy });
    requestAnimationFrame(() => {
      if (!t) return;
      const k = (pred ? pred.length + 2 : 0) + blok.length;
      t.focus();
      t.setSelectionRange(k, k);
    });
  }
  function vlozOdkaz() {
    const url = window.prompt("Adresa odkazu (stránka webu např. /rizene-protlaky/, nebo celá adresa https://…):", "/");
    if (url) vloz("[", `](${url.trim()})`, "text odkazu");
  }
  function vlozFotku(w: string) {
    const alt = window.prompt("Popis fotky (co je na ní – pro nevidomé a vyhledávače):", "") ?? "";
    const pop = window.prompt("Popisek pod fotkou (nepovinné):", "") ?? "";
    vlozBlok(`![${alt.replace(/[\[\]]/g, "")}](${w}${pop.trim() ? ` "${pop.replace(/"/g, "'").trim()}"` : ""})`);
  }

  async function nahratSoubor(f: File | undefined) {
    if (!f) return;
    setChyba(null);
    setNahrava(true);
    try {
      const fd = new FormData();
      fd.set("fotka", await zmensi(f));
      const r = await nahrat(fd);
      if (r.chyba || !r.web) return setChyba(r.chyba ?? "Nahrání se nepovedlo.");
      setGalerie((g) => [{ web: r.web!, nazev: r.web!.split("/").pop()! }, ...g]);
      if (kamNahrat.current === "obrazek") set({ obrazek: r.web });
      else vlozFotku(r.web);
    } catch {
      setChyba("Fotku se nepodařilo nahrát. Zkuste to znovu.");
    } finally {
      setNahrava(false);
      if (soubor.current) soubor.current.value = "";
    }
  }

  function uloz(stav: "koncept" | "zverejneno") {
    setChyba(null);
    setInfo(null);
    const data = { ...d, stav };
    if (!data.titulek.trim()) return setChyba("Vyplňte titulek článku.");
    startTransition(async () => {
      try {
        const r = await ulozit(data);
        if (r.chyba) return setChyba(r.chyba);
        setD(data);
        if (!existuje && r.slug) router.replace(`/${web}/blog/${r.slug}?ulozeno=${stav}`);
        else {
          setInfo(stav === "zverejneno" ? `Zveřejněno. Na webu bude během pár minut.` : "Koncept uložen. Na web zatím nejde.");
          // pryč s hláškou z adresy (?ulozeno=…), ať si neodporuje s novým stavem
          if (window.location.search) router.replace(window.location.pathname, { scroll: false });
          router.refresh();
        }
      } catch {
        setChyba("Spojení s editorem se přerušilo. Obnovte stránku a zkontrolujte, jestli se článek uložil.");
      }
    });
  }

  // ---- náhled
  const nahledHtml = useMemo(() => {
    const h: string = textNaHtml(d.telo, { prefix: "/" });
    return h
      .replace(/src="\/([^"]+)"/g, (_m: string, p: string) => `src="${src("/" + p)}"`)
      .replace(/href="\/([^"]*)"/g, (_m: string, p: string) => `href="${webUrl.replace(/\/$/, "")}/${p}" target="_blank" rel="noreferrer"`);
  }, [d.telo, web, webUrl]);
  const cteni = d.cteni || String(dobaCteni(d.perex, d.telo));
  const pocet = (k: keyof Data) => `${String(d[k] ?? "").length} / ${limity[k as string]}`;

  return (
    <>
      <div className="segment zalozky-mobil" role="tablist">
        <button type="button" aria-pressed={zalozka === "upravit"} onClick={() => setZalozka("upravit")}>Upravit</button>
        <button type="button" aria-pressed={zalozka === "nahled"} onClick={() => setZalozka("nahled")}>Náhled</button>
      </div>
      <div className={`clanek-layout ukaz-${zalozka}`}>
        <section className="panel clanek-form">
          {chyba && <ChybaHlaska text={chyba} />}
          {info && <p className="msg ok" role="status">{info}</p>}

          <div className="field">
            <label htmlFor="titulek">Titulek</label>
            <input id="titulek" type="text" maxLength={limity.titulek} value={d.titulek} onChange={(e) => set({ titulek: e.target.value })} placeholder="Řízený, nebo neřízený protlak?" />
          </div>
          <div className="field">
            <label htmlFor="perex">Perex <span className="muted small">– úvodní odstavec, ukáže se i v přehledu blogu</span></label>
            <textarea id="perex" rows={4} maxLength={limity.perex} value={d.perex} onChange={(e) => set({ perex: e.target.value })} />
            <span className="muted small">{pocet("perex")}</span>
          </div>
          <div className="radek-pole">
            <div className="field">
              <label htmlFor="datum">Datum</label>
              <input id="datum" type="date" value={d.datum} onChange={(e) => set({ datum: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="cteni">Doba čtení (min)</label>
              <input id="cteni" type="text" inputMode="numeric" placeholder={`${dobaCteni(d.perex, d.telo)} (spočítáno)`} value={d.cteni} onChange={(e) => set({ cteni: e.target.value.replace(/\D/g, "").slice(0, 2) })} />
            </div>
          </div>

          <fieldset className="field uvodni-fotka">
            <legend>Úvodní fotka</legend>
            <div className="uvodni-radek">
              {d.obrazek ? <img src={src(d.obrazek, true)} alt="" /> : <div className="bez-fotky">bez fotky</div>}
              <div className="actions">
                <button type="button" className="btn ghost small" onClick={() => setVyber("obrazek")}>Vybrat z fotek</button>
                <button type="button" className="btn ghost small" disabled={nahrava} onClick={() => { kamNahrat.current = "obrazek"; soubor.current?.click(); }}>
                  {nahrava ? "Nahrávám…" : "Nahrát novou"}
                </button>
              </div>
            </div>
            <label htmlFor="obrazek_alt" className="muted small" style={{ fontWeight: 600, marginTop: 10 }}>Popis fotky (co je na ní)</label>
            <input id="obrazek_alt" type="text" maxLength={limity.obrazek_alt} value={d.obrazek_alt} onChange={(e) => set({ obrazek_alt: e.target.value })} placeholder="Vrtná souprava NEKOPU.cz při protlaku pod silnicí" />
          </fieldset>

          <div className="field">
            <label htmlFor="telo">Text článku</label>
            <div className="nastroje" role="toolbar" aria-label="Formátování">
              <button type="button" onClick={() => vlozBlok("## Nadpis")}>Nadpis</button>
              <button type="button" onClick={() => vloz("**", "**", "tučně")}><b>B</b></button>
              <button type="button" onClick={() => vloz("*", "*", "kurzíva")}><i>I</i></button>
              <button type="button" onClick={vlozOdkaz}>Odkaz</button>
              <button type="button" onClick={() => vlozBlok("- první bod\n- druhý bod")}>Odrážky</button>
              <button type="button" disabled={nahrava} onClick={() => { kamNahrat.current = "text"; soubor.current?.click(); }}>{nahrava ? "Nahrávám…" : "Fotka"}</button>
              <button type="button" onClick={() => setVyber("text")}>Z fotek</button>
              <button type="button" onClick={() => vlozBlok("Tabulka: Nadpis tabulky\n| Sloupec 1 | Sloupec 2 |\n|---|---|\n| hodnota | hodnota |")}>Tabulka</button>
            </div>
            <textarea id="telo" ref={telo} rows={22} className="telo" maxLength={limity.telo} value={d.telo} onChange={(e) => set({ telo: e.target.value })} spellCheck />
            <details className="napoveda small">
              <summary>Jak psát text</summary>
              <ul>
                <li><code>## Nadpis</code> – mezititulek na samostatném řádku</li>
                <li>Odstavce oddělte prázdným řádkem</li>
                <li><code>**tučně**</code>, <code>*kurzíva*</code>, <code>[text](/rizene-protlaky/)</code> – odkaz na stránku webu</li>
                <li><code>- bod</code> pod sebou = odrážky, <code>1. bod</code> = číslovaný seznam</li>
                <li>Dvě fotky pod sebou bez prázdného řádku = vedle sebe</li>
              </ul>
            </details>
          </div>

          <details className="seo">
            <summary>Vyhledávače a úvodní stránka (nepovinné)</summary>
            <div className="field">
              <label htmlFor="seo_titulek">Titulek pro vyhledávače <span className="muted small">– jinak se použije titulek</span></label>
              <input id="seo_titulek" type="text" maxLength={limity.seo_titulek} value={d.seo_titulek} onChange={(e) => set({ seo_titulek: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="popis">Popis pro vyhledávače <span className="muted small">– jinak začátek perexu</span></label>
              <textarea id="popis" rows={2} maxLength={limity.popis} value={d.popis} onChange={(e) => set({ popis: e.target.value })} />
              <span className="muted small">{pocet("popis")}</span>
            </div>
            <div className="field">
              <label htmlFor="upoutavka">Krátký text na úvodní stránku webu <span className="muted small">– jinak perex</span></label>
              <textarea id="upoutavka" rows={2} maxLength={limity.upoutavka} value={d.upoutavka} onChange={(e) => set({ upoutavka: e.target.value })} />
            </div>
          </details>

          <div className="actions ulozeni">
            <button type="button" className="btn accent" disabled={ceka || nahrava} onClick={() => uloz("zverejneno")}>
              {ceka ? "Ukládám…" : zverejneny ? "Uložit a zveřejnit" : "Zveřejnit na web"}
            </button>
            <button type="button" className="btn ghost" disabled={ceka || nahrava} onClick={() => uloz("koncept")}>
              {zverejneny ? "Stáhnout z webu (koncept)" : "Uložit koncept"}
            </button>
            <a className="btn ghost" href={zpetUrl}>Zpět</a>
          </div>
          <input ref={soubor} type="file" accept="image/jpeg,image/png,image/webp,image/heic" hidden onChange={(e) => nahratSoubor(e.target.files?.[0])} />
        </section>

        <section className="panel nekopu-nahled" aria-label="Náhled článku">
          <p className="nahled-stitek">Náhled · tak zhruba bude článek vypadat na webu</p>
          <article className="nk">
            <p className="nk-meta">{datumCz(d.datum) || "datum"} · {cteni} min čtení</p>
            <h1>{d.titulek || "Titulek článku"}</h1>
            {d.perex && <p className="nk-lead">{d.perex}</p>}
            {d.obrazek && <img className="nk-cover" src={src(d.obrazek)} alt={d.obrazek_alt} />}
            <div className="nk-prose" dangerouslySetInnerHTML={{ __html: nahledHtml }} />
          </article>
        </section>
      </div>

      {vyber && (
        <div className="galerie-okno" role="dialog" aria-modal="true" aria-label="Vybrat fotku" onClick={() => setVyber(null)}>
          <div className="panel galerie" onClick={(e) => e.stopPropagation()}>
            <div className="hlavicka">
              <h2>Vyberte fotku</h2>
              <button type="button" className="btn ghost small" onClick={() => setVyber(null)}>Zavřít</button>
            </div>
            {galerie.length === 0 ? (
              <p className="muted">Zatím tu nejsou žádné fotky. Nahrajte novou.</p>
            ) : (
              <div className="galerie-mrizka">
                {galerie.map((f) => (
                  <button
                    type="button"
                    key={f.web}
                    title={f.nazev}
                    onClick={() => {
                      if (vyber === "obrazek") set({ obrazek: f.web });
                      else vlozFotku(f.web);
                      setVyber(null);
                    }}
                  >
                    <img src={src(f.web, true)} alt={f.nazev} loading="lazy" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

import { FIRMA } from "@/lib/kontakt";

/** Patička na všech stránkách: copyright a „Built by THOWT“. */
export default function Paticka() {
  return (
    <footer className="paticka">
      <div className="wrap">
        <span>© {new Date().getFullYear()} {FIRMA.nazev}</span>
        <span className="paticka-built">
          Built by{" "}
          <a href={FIRMA.web} target="_blank" rel="noreferrer">
            THOWT
          </a>
        </span>
        <a href={FIRMA.web} target="_blank" rel="noreferrer">
          {FIRMA.webText} ↗
        </a>
      </div>
    </footer>
  );
}

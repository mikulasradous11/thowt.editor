import KontaktSpravce from "./KontaktSpravce";

/** Červená chybová hláška + kontakt na správce. */
export default function ChybaHlaska({ text, className = "" }: { text: string; className?: string }) {
  return (
    <div className={`msg err ${className}`} role="alert">
      <p className="chyba-text">{text}</p>
      <KontaktSpravce />
    </div>
  );
}

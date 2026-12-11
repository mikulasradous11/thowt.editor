import { SPRAVCE, whatsappOdkaz } from "@/lib/kontakt";

/** „V případě poruchy nebo dotazů kontaktujte správce editoru…“ */
export default function KontaktSpravce({ uvod = "V případě poruchy nebo dotazů kontaktujte správce editoru:", className = "kontakt small" }: { uvod?: string; className?: string }) {
  return (
    <p className={className}>
      {uvod}{" "}
      <strong>{SPRAVCE.jmeno}</strong>,{" "}
      <a href={`mailto:${SPRAVCE.email}`}>{SPRAVCE.email}</a>, WhatsApp{" "}
      <a href={whatsappOdkaz(SPRAVCE.whatsapp)} target="_blank" rel="noreferrer">{SPRAVCE.whatsapp}</a>
    </p>
  );
}

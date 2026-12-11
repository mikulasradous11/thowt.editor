import Link from "next/link";

/** „← Zpět“ – o úroveň výš (pevný odkaz, ne historie prohlížeče, aby fungoval i po obnovení stránky). */
export default function Zpet({ href, kam }: { href: string; kam: string }) {
  return (
    <Link className="zpet" href={href} aria-label={`Zpět: ${kam}`} title={`Zpět: ${kam}`}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
      Zpět
    </Link>
  );
}

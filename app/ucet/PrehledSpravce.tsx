import Link from "next/link";
import { kdy } from "@/lib/cas";
import { nazevModulu, nazevWebu, posledniZmeny, relativne } from "@/lib/prehled";

/** Boční panel jen pro správce: poslední změny na všech webech. */
export default async function PrehledSpravce() {
  const zmeny = await posledniZmeny(15);
  return (
    <aside className="panel feed" aria-label="Poslední změny">
      <h2>Poslední změny</h2>
      {zmeny.length === 0 ? (
        <p className="muted small">Zatím žádné změny přes editor.</p>
      ) : (
        <ol>
          {zmeny.map((z) => (
            <li key={z.id}>
              <span className="feed-co">{z.summary}</span>
              <span className="feed-meta">
                {nazevWebu(z.site)}, {nazevModulu(z.module).toLowerCase()}
              </span>
              <span className="feed-meta">
                {z.user_name}, <time dateTime={new Date(z.created_at).toISOString()} title={kdy(z.created_at)}>{relativne(z.created_at)}</time>
                {z.commit_url && <a className="odkaz-gh" href={z.commit_url} target="_blank" rel="noreferrer">GitHub ↗</a>}
              </span>
            </li>
          ))}
        </ol>
      )}
      <Link href="/ucet/zmeny" className="feed-vse">Všechny změny</Link>
    </aside>
  );
}

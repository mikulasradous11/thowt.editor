import { kdy } from "@/lib/cas";
import { nazevModulu, nazevWebu, relativne, type Zmena } from "@/lib/prehled";

export default function ZmenyTabulka({ zmeny, prazdne = "Zatím žádné změny." }: { zmeny: Zmena[]; prazdne?: string }) {
  if (zmeny.length === 0) return <p className="muted small">{prazdne}</p>;
  return (
    <div className="tab-scroll">
      <table className="zmeny">
        <thead>
          <tr><th>Kdy</th><th>Web</th><th>Co</th><th>Kdo</th><th aria-label="GitHub" /></tr>
        </thead>
        <tbody>
          {zmeny.map((z) => (
            <tr key={z.id}>
              <td className="nowrap small" title={kdy(z.created_at)}>
                {relativne(z.created_at)}
                <span className="muted block">{kdy(z.created_at)}</span>
              </td>
              <td className="small">
                {nazevWebu(z.site)}
                <span className="muted block">{nazevModulu(z.module)}</span>
              </td>
              <td>{z.summary}</td>
              <td className="small nowrap">{z.user_name}</td>
              <td className="small nowrap">
                {z.commit_url && <a href={z.commit_url} target="_blank" rel="noreferrer" title="Změna na GitHubu">GitHub ↗</a>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

"use client";

/** Poslední záchrana, když selže i hlavní rozložení stránky. */
export default function GlobalError({ error }: { error: unknown }) {
  console.error(error);
  return (
    <html lang="cs">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: "10vh 20px", textAlign: "center", color: "#1d1d1b" }}>
        <h1>THOWT editor se nepodařilo načíst</h1>
        <p>Zkuste stránku načíst znovu. Pokud chyba trvá, dejte vědět správci.</p>
        <button onClick={() => window.location.reload()} style={{ font: "inherit", padding: "10px 18px", cursor: "pointer" }}>
          Načíst znovu
        </button>
      </body>
    </html>
  );
}

/** Kontakt na správce editoru – ukazuje se u chyb, v „Můj účet“ a na přihlášení. */
export const SPRAVCE = {
  jmeno: "Mikuláš Radouš",
  email: "mikulas@thowtproductions.com",
  whatsapp: "+420 731 188 749",
};

export const whatsappOdkaz = (cislo: string) => `https://wa.me/${cislo.replace(/[^\d]/g, "")}`;

/** Autor editoru – patička a přihlášení. */
export const FIRMA = {
  nazev: "THOWT Productions s.r.o.",
  web: "https://thowtproductions.com/",
  webText: "thowtproductions.com",
  popis: "videoprodukce a digitální projekty",
};

/**
 * Weby, které editor spravuje. Kdo k nim smí, se nastavuje v administraci.
 * Nový web = nový záznam tady + instalace GitHub App „THOWT Editor“ na jeho repozitář.
 */

export type ModulMenu = {
  typ: "tydenni-menu";
  /** Soubor, ze kterého web sestavuje stránky (zdroj pravdy). */
  cesta: string;
  /** Kopie navíc (např. hotový dist/ kvůli náhledu na Vercelu). */
  kopie: string[];
  sirka: number;
  vyska: number;
};

export type ModulOznameni = {
  typ: "oznameni";
  /** JSON se seznamem lišt, ze kterého web sestavuje oznámení. */
  cesta: string;
  /** Jazyky webu; první je povinný, ostatní se při prázdném textu nahradí prvním. */
  jazyky: { kod: string; nazev: string }[];
};

export type ModulBlog = {
  typ: "blog";
  /** Složka s články (každý článek = <adresa>.md). */
  slozka: string;
  /** Kam editor ukládá nahrané fotky (v repozitáři) a jak se na ně odkazuje na webu. */
  fotky: string;
  fotkyWeb: string;
  /** Další složky s fotkami, ze kterých jde vybírat (repo cesta → webová cesta). */
  galerie: { cesta: string; web: string; vzor?: string }[];
};

export type ModulCenik = {
  typ: "cenik";
  cesta: string;
};

export type Modul = ModulMenu | ModulOznameni | ModulBlog | ModulCenik;

export type Web = {
  slug: string;
  nazev: string;
  adresa: string;
  /** Kde je na webu týdenní menu vidět (odkaz pro kontrolu). */
  owner: string;
  repo: string;
  vetev: () => string;
  /** Za jak dlouho se změna objeví na webu (server stahuje větev deploy cronem). */
  zpozdeni: string;
  moduly: Modul[];
  /** Moduly, které teprve chystáme – v editoru se ukážou jako neaktivní karty „Připravujeme“. */
  pripravujeme?: { nazev: string; popis: string }[];
};

export const WEBY: Web[] = [
  {
    slug: "via-ferrata",
    nazev: "Restaurace Via Ferrata",
    adresa: "https://viaferratarestaurant.cz/menu/",
    owner: "mikulasradous11",
    repo: "viaferratarestaurant",
    vetev: () => process.env.VIAFERRATA_BRANCH || "editor-test",
    zpozdeni: "do 4 hodin", // cron na serveru p. Zálešáka běží každé 4 hodiny
    moduly: [
      {
        typ: "tydenni-menu",
        cesta: "src/assets/tydenni-menu.png",
        kopie: ["dist/assets/tydenni-menu.png"],
        sirka: 1080,
        vyska: 1350,
      },
      {
        typ: "oznameni",
        cesta: "src/content/oznameni.json",
        jazyky: [
          { kod: "cs", nazev: "Čeština" },
          { kod: "en", nazev: "English" },
          { kod: "de", nazev: "Deutsch" },
        ],
      },
    ],
  },
  {
    slug: "nekopu",
    nazev: "NEKOPU",
    adresa: "https://nekopu.cz/",
    owner: "mikulasradous11",
    repo: "nekopu.cz-test",
    vetev: () => process.env.NEKOPU_BRANCH || "main",
    zpozdeni: "během pár minut",
    moduly: [
      {
        typ: "blog",
        slozka: "content/blog",
        fotky: "src/assets/blog",
        fotkyWeb: "/assets/blog/",
        galerie: [
          { cesta: "src/assets/blog", web: "/assets/blog/" },
          { cesta: "src/assets", web: "/assets/", vzor: "\\.jpe?g$" },
        ],
      },
      { typ: "cenik", cesta: "content/cenik.json" },
    ],
    pripravujeme: [{ nazev: "Oznámení", popis: "Lišta na webu, např. dovolená nebo nová služba." }],
  },
];

export function web(slug: string): Web | null {
  return WEBY.find((w) => w.slug === slug) ?? null;
}

export function modulMenu(w: Web): ModulMenu | null {
  return (w.moduly.find((m) => m.typ === "tydenni-menu") as ModulMenu | undefined) ?? null;
}

export function modulBlog(w: Web): ModulBlog | null {
  return (w.moduly.find((m) => m.typ === "blog") as ModulBlog | undefined) ?? null;
}

export function modulCenik(w: Web): ModulCenik | null {
  return (w.moduly.find((m) => m.typ === "cenik") as ModulCenik | undefined) ?? null;
}

export function nazevModulu(m: Modul): string {
  return { "tydenni-menu": "Týdenní menu", oznameni: "Oznámení", blog: "Blog", cenik: "Ceník" }[m.typ];
}

export function modulOznameni(w: Web): ModulOznameni | null {
  return (w.moduly.find((m) => m.typ === "oznameni") as ModulOznameni | undefined) ?? null;
}

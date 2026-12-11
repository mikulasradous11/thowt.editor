# THOWT editor

Redakční systém pro víc statických webů. Každý člověk se přihlásí a vidí jen svůj web.
Teď umí: **přihlášení (e-mail + heslo)**, **správu uživatelů** a modul **Týdenní menu** pro Restauraci Via Ferrata.

```
editor (Next.js, Vercel) ──GitHub App──▶ repo webu (commit) ──Action──▶ build + kontrola ──▶ větev deploy ──cron──▶ server
```

Editor do serveru nikdy nesahá. Jen zapíše soubor do repozitáře webu; zbytek udělá GitHub Action webu.

## Jak funguje týdenní menu

1. Obsluha vybere obrázek (i fotku z mobilu). Prohlížeč ho hned zmenší na 1080 × 1350 a ukáže náhled.
   Jiný poměr stran než 4 : 5 se nikdy neořízne, jen se doplní bílé okraje (a editor to řekne).
2. „Zveřejnit na web“: server obrázek znovu ověří a upraví (`sharp`), zkomprimuje pod 3 MB
   a jedním commitem zapíše `src/assets/tydenni-menu.png` + `dist/assets/tydenni-menu.png`.
   Autor commitu je „Jana Nováková přes THOWT editor“.
3. Action ve webu sestaví web ze `src/`, zkontroluje ho (`tools/check_site.py` hlídá i rozměr a velikost menu)
   a nahraje do větve `deploy`. Server si ji stahuje cronem každé 4 hodiny, takže nové menu je na webu nejpozději do 4 hodin.

Zkušební režim: s `VIAFERRATA_BRANCH=editor-test` jde všechno do větve `editor-test` → `deploy-test`,
kterou server nestahuje. Na ostrý web se nic nedostane.

## Uživatelé a bezpečnost

- Účty zakládá správce v sekci **Uživatelé**. Editor vygeneruje dočasné heslo; člověk si ho po prvním přihlášení musí změnit.
  Zapomenuté heslo = správce klikne „Nové dočasné heslo“. E-mailová služba zatím není potřeba.
- Hesla: scrypt (sůl, vestavěné v Node.js). Session: náhodný token v HTTP-only cookie (v DB jen jeho hash), 30 dní.
  Po změně / resetu hesla nebo zablokování se zruší všechna přihlášení.
- Hádání hesel: max. 5 chybných pokusů na e-mail a 20 na IP za 15 minut.
- Oprávnění se kontrolují na serveru u každé stránky, akce i API. Správce vidí všechny weby.
- GitHub App má jen „Contents: read & write“ a je nainstalovaná jen na vybraná repa; klíč je jen ve Vercel env.

## Nasazení (jednorázově)

### 1. Repozitář webu restaurace
Nahrát změny z větve `editor-test` (nový `deploy.yml`, kontrola menu v `check_site.py`, `DEPLOY.md`).
Pro test stačí pushnout větev `editor-test`; do `main` až po odzkoušení.

### 2. GitHub App „THOWT Editor“
GitHub → Settings → Developer settings → GitHub Apps → **New GitHub App**
- Name: `THOWT Editor`, Homepage: `https://editor.thowt.cz`
- Webhook: **vypnout** (Active nezaškrtnout)
- Repository permissions: **Contents: Read and write** (Metadata: read-only se přidá samo), nic dalšího
- Where can this app be installed: **Only on this account**
- Po vytvoření: poznamenat **App ID**, dole **Generate a private key** (stáhne se `.pem`)
- **Install App** → *Only select repositories* → `viaferratarestaurant`

### 3. Vercel
- Nový projekt z repozitáře `thowt-editor` (framework Next.js se pozná sám).
- Storage → **Neon (Postgres)** přes Marketplace → připojit k projektu (doplní `DATABASE_URL`).
- Environment Variables (viz `.env.example`):
  - `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY` (celý obsah `.pem`)
  - `SETUP_TOKEN` – dlouhý náhodný řetězec (aspoň 16 znaků), např. `openssl rand -base64 24`
  - `VIAFERRATA_BRANCH=editor-test`
- Deploy. Tabulky v databázi se založí samy.

### 4. První správce
Otevřít `/setup`, zadat `SETUP_TOKEN`, jméno, e-mail a heslo. Stránka funguje jen dokud v DB není žádný uživatel.
Pak v **Uživatelé** založit účet pro obsluhu restaurace a předat jí dočasné heslo.

### 5. Ostrý provoz
- `VIAFERRATA_BRANCH=main` (a v repu webu sloučit `editor-test` do `main`).
- Doména `editor.thowt.cz`: Vercel → Domains → přidat, v DNS `thowt.cz` přidat záznam CNAME `editor`, který Vercel u domény ukáže.
- Vercel **Pro** (Hobby je jen pro nekomerční použití).

## Vývoj

```sh
npm install
cp .env.example .env.local   # bez DATABASE_URL běží lokální databáze v .data/
npm run dev                  # http://localhost:3000/setup
```

`GITHUB_API_URL` přesměruje volání GitHubu jinam. `tests/mock-github.mjs` napodobuje GitHub API
nad lokálním git repozitářem a `tests/e2e.py` (Playwright) projde celý průchod: první správce → nový uživatel →
přihlášení z mobilu → povinná změna hesla → nahrání fotky i PNG → kontrola oprávnění.

## Přidání dalšího webu

Záznam v `lib/weby.ts` (repo, větev, moduly) + nainstalovat GitHub App i na jeho repo.
Další na řadě: blog NEKOPU (nejdřív generátor ve webu, viz zadání v projektu).

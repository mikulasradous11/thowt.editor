// Ukázka editoru na localhostu, bez GitHub App a bez databáze v cloudu.
//   npm run ukazka   →  http://localhost:3000
// GitHub nahrazuje napodobenina (tests/mock-github.mjs) nad lokální kopií repa restaurace
// ve složce .data/ukazka/repo. Do skutečného repa ani na web se nic nezapisuje.
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { generateKeyPairSync } from "node:crypto";
import { join } from "node:path";

const DIR = join(process.cwd(), ".data", "ukazka");
const REPO = join(DIR, "repo");
const SETUP_TOKEN = "ukazka-ukazka-ukazka";
mkdirSync(DIR, { recursive: true });

if (!existsSync(REPO)) {
  console.log("Stahuji kopii webu restaurace z GitHubu…");
  execFileSync("git", ["clone", "-q", "https://github.com/mikulasradous11/viaferratarestaurant.git", REPO], { stdio: "inherit" });
  execFileSync("git", ["-C", REPO, "branch", "-f", "editor-test", "origin/main"]);
  execFileSync("git", ["-C", REPO, "checkout", "-q", "--detach"]);
}

const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const pubPath = join(DIR, "pub.pem");
writeFileSync(pubPath, publicKey.export({ type: "spki", format: "pem" }));

const procesy = [];
const spust = (cmd, args, env = {}) => {
  const p = spawn(cmd, args, { stdio: ["ignore", "pipe", "inherit"], env: { ...process.env, ...env } });
  procesy.push(p);
  return p;
};

spust(process.execPath, ["tests/mock-github.mjs", REPO, pubPath, "4010"]);
const next = spust("npx", ["next", "dev", "-p", "3000"], {
  GITHUB_API_URL: "http://localhost:4010",
  GITHUB_APP_ID: "1",
  GITHUB_APP_PRIVATE_KEY: privateKey.export({ type: "pkcs8", format: "pem" }),
  SETUP_TOKEN,
  VIAFERRATA_BRANCH: "editor-test",
  PGLITE_DIR: join(DIR, "db"),
  DATABASE_URL: "",
});
next.stdout.on("data", (d) => {
  process.stdout.write(d);
  if (String(d).includes("Ready")) {
    console.log(`
────────────────────────────────────────────────────────
  THOWT editor běží:  http://localhost:3000/setup
  Kód pro nastavení:  ${SETUP_TOKEN}

  Nahraná menu se ukládají do .data/ukazka/repo
  (větev editor-test), nikam jinam.
  Ukončení: Ctrl+C
────────────────────────────────────────────────────────`);
  }
});

const konec = () => { procesy.forEach((p) => p.kill()); process.exit(0); };
process.on("SIGINT", konec);
process.on("SIGTERM", konec);

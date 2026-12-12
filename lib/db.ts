import "server-only";

/**
 * Databáze: Postgres (DATABASE_URL, např. Neon na Vercelu),
 * bez DATABASE_URL lokální PGlite ve složce .data/ (jen pro vývoj).
 * Obě varianty mají stejné SQL a stejné rozhraní q().
 */

type Row = Record<string, any>;
type Runner = (text: string, params: unknown[]) => Promise<Row[]>;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  is_admin      BOOLEAN NOT NULL DEFAULT FALSE,
  must_change_password BOOLEAN NOT NULL DEFAULT TRUE,
  disabled      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS user_sites (
  user_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  site     TEXT NOT NULL,
  PRIMARY KEY (user_id, site)
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash  TEXT PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS login_attempts (
  id         SERIAL PRIMARY KEY,
  email      TEXT NOT NULL,
  ip         TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS login_attempts_email ON login_attempts (email, created_at);
CREATE INDEX IF NOT EXISTS login_attempts_ip ON login_attempts (ip, created_at);
CREATE TABLE IF NOT EXISTS changes (
  id          SERIAL PRIMARY KEY,
  site        TEXT NOT NULL,
  module      TEXT NOT NULL,
  user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  user_name   TEXT NOT NULL,
  summary     TEXT NOT NULL,
  commit_sha  TEXT,
  commit_url  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS changes_site ON changes (site, created_at DESC);
CREATE INDEX IF NOT EXISTS changes_created ON changes (created_at DESC);
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS labels TEXT[] NOT NULL DEFAULT '{}';
`;

const g = globalThis as unknown as { __thowtDb?: Promise<Runner> };

async function connect(): Promise<Runner> {
  const url = process.env.DATABASE_URL;
  let run: Runner;
  if (url) {
    const postgres = (await import("postgres")).default;
    const sql = postgres(url, { max: 3, idle_timeout: 20, prepare: false, onnotice: () => {} });
    run = async (text, params) => (await sql.unsafe(text, params as any[])) as unknown as Row[];
    await sql.unsafe(SCHEMA);
  } else {
    if (process.env.VERCEL) throw new Error("Chybí DATABASE_URL.");
    const { PGlite } = await import("@electric-sql/pglite");
    const dir = process.env.PGLITE_DIR || ".data/pglite";
    (await import("node:fs")).mkdirSync(dir, { recursive: true });
    const db = new PGlite(dir);
    run = async (text, params) => (await db.query<Row>(text, params)).rows;
    await db.exec(SCHEMA);
  }
  return run;
}

function runner(): Promise<Runner> {
  if (!g.__thowtDb) {
    g.__thowtDb = connect().catch((e) => {
      g.__thowtDb = undefined;
      throw e;
    });
  }
  return g.__thowtDb;
}

/** Parametrizovaný dotaz: q("SELECT … WHERE id = $1", [id]) */
export async function q<T extends Row = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  return (await (await runner())(text, params)) as T[];
}

export async function one<T extends Row = Row>(text: string, params: unknown[] = []): Promise<T | null> {
  return (await q<T>(text, params))[0] ?? null;
}

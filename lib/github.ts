import "server-only";
import { createSign } from "node:crypto";

/**
 * Zápis do repozitářů webů přes GitHub App „THOWT Editor“.
 * Aplikace je nainstalovaná jen na vybraná repa a má jen „Contents: read & write“.
 * Klíč je pouze ve Vercel env (GITHUB_APP_ID, GITHUB_APP_PRIVATE_KEY).
 */

const API = () => process.env.GITHUB_API_URL || "https://api.github.com";

export class GitHubChyba extends Error {
  constructor(message: string, public status?: number) {
    super(message);
  }
}

function b64url(x: Buffer | string) {
  return Buffer.from(x).toString("base64url");
}

function privateKey(): string {
  const k = process.env.GITHUB_APP_PRIVATE_KEY;
  if (!k) throw new GitHubChyba("Chybí GITHUB_APP_PRIVATE_KEY.");
  return k.includes("\\n") ? k.replace(/\\n/g, "\n") : k;
}

/** JWT podepsaný klíčem aplikace (platí 9 minut). */
export function appJwt(now = Math.floor(Date.now() / 1000)): string {
  const appId = process.env.GITHUB_APP_ID;
  if (!appId) throw new GitHubChyba("Chybí GITHUB_APP_ID.");
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const body = b64url(JSON.stringify({ iat: now - 60, exp: now + 9 * 60, iss: appId }));
  const sig = createSign("RSA-SHA256").update(`${head}.${body}`).sign(privateKey());
  return `${head}.${body}.${b64url(sig)}`;
}

/** fetch, u kterého se i výpadek spojení hlásí jako GitHubChyba. */
async function volej(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (e) {
    throw new GitHubChyba(`GitHub nedostupný (${url.replace(API(), "")}): ${(e as Error).message}`);
  }
}

async function gh<T = any>(path: string, token: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init;
  const res = await volej(API() + path, {
    ...rest,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "thowt-editor",
      ...(json !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
    cache: "no-store",
  });
  if (!res.ok) {
    let msg = "";
    try {
      msg = (await res.json()).message;
    } catch {}
    throw new GitHubChyba(`GitHub ${res.status} ${path}: ${msg}`, res.status);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

const tokenCache = new Map<string, { token: string; exp: number }>();

/** Krátkodobý token instalace pro jedno repo (cache do vypršení). */
export async function repoToken(owner: string, repo: string): Promise<string> {
  const key = `${owner}/${repo}`;
  const c = tokenCache.get(key);
  if (c && c.exp - Date.now() > 5 * 60_000) return c.token;
  const jwt = appJwt();
  const inst = await gh<{ id: number }>(`/repos/${owner}/${repo}/installation`, jwt).catch((e) => {
    if (e.status === 404) throw new GitHubChyba(`GitHub App není nainstalovaná na ${key}.`, 404);
    throw e;
  });
  const t = await gh<{ token: string; expires_at: string }>(`/app/installations/${inst.id}/access_tokens`, jwt, {
    method: "POST",
    json: { repositories: [repo], permissions: { contents: "write" } },
  });
  tokenCache.set(key, { token: t.token, exp: Date.parse(t.expires_at) });
  return t.token;
}

export type Soubor = { cesta: string; obsah: Buffer };

export type PolozkaSlozky = { name: string; path: string; type: "file" | "dir"; sha: string; size: number };

/** Obsah složky ve větvi (jen přímí potomci). Neexistující složka = prázdný seznam. */
export async function seznamSlozky(owner: string, repo: string, vetev: string, cesta: string): Promise<PolozkaSlozky[]> {
  const token = await repoToken(owner, repo);
  const res = await volej(
    `${API()}/repos/${owner}/${repo}/contents/${cesta.split("/").map(encodeURIComponent).join("/")}?ref=${encodeURIComponent(vetev)}`,
    {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "thowt-editor",
      },
      cache: "no-store",
    },
  );
  if (res.status === 404) return [];
  if (!res.ok) throw new GitHubChyba(`GitHub ${res.status} při čtení složky ${cesta}`, res.status);
  const data = await res.json();
  return Array.isArray(data) ? data.map((x: any) => ({ name: x.name, path: x.path, type: x.type, sha: x.sha, size: x.size })) : [];
}

/**
 * Jeden commit s více soubory do větve (Git Data API).
 * Když mezitím někdo pushnul, zkusí to znovu nad novým stavem (bez force).
 */
export async function commitniSoubory(opts: {
  owner: string;
  repo: string;
  vetev: string;
  soubory: Soubor[];
  /** Cesty souborů, které commit smaže. */
  smazat?: string[];
  zprava: string;
  autor: { name: string; email: string };
}): Promise<{ sha: string; url: string }> {
  const { owner, repo, vetev } = opts;
  const token = await repoToken(owner, repo);
  const base = `/repos/${owner}/${repo}`;

  // Stejný obsah (např. menu v src/ i dist/) se na GitHub posílá jen jednou.
  const shaObsahu = new Map<Buffer, Promise<string>>();
  const nahraj = (obsah: Buffer) => {
    if (!shaObsahu.has(obsah)) {
      shaObsahu.set(
        obsah,
        gh<{ sha: string }>(`${base}/git/blobs`, token, {
          method: "POST",
          json: { content: obsah.toString("base64"), encoding: "base64" },
        }).then((b) => b.sha),
      );
    }
    return shaObsahu.get(obsah)!;
  };
  const bloby: { path: string; mode: string; type: string; sha: string | null }[] = await Promise.all(
    opts.soubory.map(async (s) => ({ path: s.cesta, mode: "100644", type: "blob", sha: await nahraj(s.obsah) })),
  );
  for (const cesta of opts.smazat ?? []) bloby.push({ path: cesta, mode: "100644", type: "blob", sha: null });

  for (let pokus = 0; pokus < 3; pokus++) {
    const ref = await gh<{ object: { sha: string } }>(`${base}/git/ref/heads/${encodeURIComponent(vetev)}`, token);
    const parent = await gh<{ tree: { sha: string } }>(`${base}/git/commits/${ref.object.sha}`, token);
    const tree = await gh<{ sha: string }>(`${base}/git/trees`, token, {
      method: "POST",
      json: { base_tree: parent.tree.sha, tree: bloby },
    });
    if (tree.sha === parent.tree.sha) {
      return { sha: ref.object.sha, url: `https://github.com/${owner}/${repo}/commit/${ref.object.sha}` };
    }
    const kdy = new Date().toISOString();
    const commit = await gh<{ sha: string; html_url: string }>(`${base}/git/commits`, token, {
      method: "POST",
      json: {
        message: opts.zprava,
        tree: tree.sha,
        parents: [ref.object.sha],
        author: { ...opts.autor, date: kdy },
      },
    });
    try {
      await gh(`${base}/git/refs/heads/${encodeURIComponent(vetev)}`, token, {
        method: "PATCH",
        json: { sha: commit.sha, force: false },
      });
      return { sha: commit.sha, url: commit.html_url };
    } catch (e) {
      if (e instanceof GitHubChyba && e.status === 422 && pokus < 2) continue; // větev se mezitím posunula
      throw e;
    }
  }
  throw new GitHubChyba("Nepodařilo se zapsat změnu, zkuste to znovu.");
}

/** Aktuální obsah souboru ve větvi (pro náhled toho, co je teď na webu). */
export async function nactiSoubor(owner: string, repo: string, vetev: string, cesta: string): Promise<Buffer | null> {
  const token = await repoToken(owner, repo);
  const res = await volej(
    `${API()}/repos/${owner}/${repo}/contents/${cesta.split("/").map(encodeURIComponent).join("/")}?ref=${encodeURIComponent(vetev)}`,
    {
      headers: {
        Accept: "application/vnd.github.raw+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "thowt-editor",
      },
      cache: "no-store",
    },
  );
  if (res.status === 404) return null;
  if (!res.ok) throw new GitHubChyba(`GitHub ${res.status} při čtení ${cesta}`, res.status);
  return Buffer.from(await res.arrayBuffer());
}

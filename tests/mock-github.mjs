// Napodobenina GitHub API nad skutečným lokálním git repozitářem (jen pro testy).
// Použití: node tests/mock-github.mjs <cesta-k-repu> <public-key.pem> [port]
import { createServer } from "node:http";
import { execFileSync } from "node:child_process";
import { createVerify } from "node:crypto";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [repoDir, pubPath, port = "4010"] = process.argv.slice(2);
const pub = readFileSync(pubPath, "utf8");
const git = (args, opts = {}) => execFileSync("git", args, { cwd: repoDir, ...opts });
const INST_TOKEN = "ghs_mocktoken";

function checkJwt(auth) {
  const t = auth?.replace(/^Bearer /, "") ?? "";
  const [h, b, s] = t.split(".");
  if (!s) return false;
  const ok = createVerify("RSA-SHA256").update(`${h}.${b}`).verify(pub, Buffer.from(s, "base64url"));
  const body = JSON.parse(Buffer.from(b, "base64url").toString());
  return ok && body.exp > Date.now() / 1000;
}

const send = (res, code, obj) => {
  res.writeHead(code, { "Content-Type": "application/json" });
  res.end(JSON.stringify(obj));
};

createServer(async (req, res) => {
  let raw = "";
  for await (const c of req) raw += c;
  const body = raw ? JSON.parse(raw) : {};
  const url = new URL(req.url, "http://x");
  const p = decodeURIComponent(url.pathname);
  const auth = req.headers.authorization;
  console.log(req.method, p);
  try {
    let m;
    if ((m = p.match(/^\/repos\/[^/]+\/[^/]+\/installation$/))) {
      if (!checkJwt(auth)) return send(res, 401, { message: "bad jwt" });
      return send(res, 200, { id: 42 });
    }
    if (p === "/app/installations/42/access_tokens" && req.method === "POST") {
      if (!checkJwt(auth)) return send(res, 401, { message: "bad jwt" });
      return send(res, 201, { token: INST_TOKEN, expires_at: new Date(Date.now() + 3600e3).toISOString() });
    }
    if (auth !== `Bearer ${INST_TOKEN}`) return send(res, 401, { message: "bad token" });

    if (p.endsWith("/git/blobs") && req.method === "POST") {
      const sha = git(["hash-object", "-w", "--stdin"], { input: Buffer.from(body.content, "base64") }).toString().trim();
      return send(res, 201, { sha });
    }
    if ((m = p.match(/\/git\/ref\/heads\/(.+)$/))) {
      const sha = git(["rev-parse", `refs/heads/${m[1]}`]).toString().trim();
      return send(res, 200, { object: { sha } });
    }
    if ((m = p.match(/\/git\/commits\/([0-9a-f]{40})$/))) {
      const tree = git(["rev-parse", `${m[1]}^{tree}`]).toString().trim();
      return send(res, 200, { tree: { sha: tree } });
    }
    if (p.endsWith("/git/trees") && req.method === "POST") {
      const idx = join(mkdtempSync(join(tmpdir(), "idx-")), "index");
      const env = { ...process.env, GIT_INDEX_FILE: idx };
      git(["read-tree", body.base_tree], { env });
      for (const e of body.tree) {
        if (e.sha === null) git(["update-index", "--force-remove", e.path], { env });
        else git(["update-index", "--add", "--cacheinfo", `${e.mode},${e.sha},${e.path}`], { env });
      }
      const sha = git(["write-tree"], { env }).toString().trim();
      return send(res, 201, { sha });
    }
    if (p.endsWith("/git/commits") && req.method === "POST") {
      const a = body.author;
      const env = { ...process.env, GIT_AUTHOR_NAME: a.name, GIT_AUTHOR_EMAIL: a.email, GIT_COMMITTER_NAME: "GitHub", GIT_COMMITTER_EMAIL: "noreply@github.com" };
      const sha = git(["commit-tree", body.tree, ...body.parents.flatMap((x) => ["-p", x]), "-m", body.message], { env }).toString().trim();
      return send(res, 201, { sha, html_url: `https://github.com/mock/commit/${sha}` });
    }
    if ((m = p.match(/\/git\/refs\/heads\/(.+)$/)) && req.method === "PATCH") {
      const old = git(["rev-parse", `refs/heads/${m[1]}`]).toString().trim();
      try {
        git(["merge-base", "--is-ancestor", old, body.sha]);
      } catch {
        return send(res, 422, { message: "Update is not a fast forward" });
      }
      git(["update-ref", `refs/heads/${m[1]}`, body.sha, old]);
      return send(res, 200, { object: { sha: body.sha } });
    }
    if ((m = p.match(/\/contents\/(.+)$/)) && !String(req.headers.accept).includes("raw")) {
      const ref = url.searchParams.get("ref");
      let typ = "";
      try { typ = git(["cat-file", "-t", `${ref}:${m[1]}`]).toString().trim(); } catch { return send(res, 404, { message: "Not Found" }); }
      if (typ !== "tree") return send(res, 200, { type: "file", path: m[1] });
      const list = git(["ls-tree", "-l", `${ref}:${m[1]}`]).toString().trim().split("\n").filter(Boolean).map((l) => {
        const [meta, name] = l.split("\t");
        const [, t, sha, size] = meta.split(/\s+/);
        return { name, path: `${m[1]}/${name}`, type: t === "tree" ? "dir" : "file", sha, size: Number(size) || 0 };
      });
      return send(res, 200, list);
    }
    if ((m = p.match(/\/contents\/(.+)$/))) {
      try {
        const buf = git(["show", `${url.searchParams.get("ref")}:${m[1]}`], { maxBuffer: 50e6 });
        res.writeHead(200, { "Content-Type": "application/octet-stream" });
        return res.end(buf);
      } catch {
        return send(res, 404, { message: "Not Found" });
      }
    }
    send(res, 404, { message: "Not Found" });
  } catch (e) {
    console.error(e);
    send(res, 500, { message: String(e) });
  }
}).listen(+port, () => console.log("mock GitHub na portu", port));

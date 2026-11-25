// Локальный кэширующий прокси npm-реестра.
// Нужен потому, что прямой HTTPS-клиент pnpm в этой среде рвёт соединения,
// а встроенный fetch работает стабильно. Прокси отдаёт метаданные и тарболы
// по HTTP/1.1 на localhost, скачивая их через fetch и кэшируя на диск.
import http from "node:http";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, stat } from "node:fs/promises";
import path from "node:path";

const PORT = Number(process.env.PROXY_PORT || 4874);
const UPSTREAM = "https://registry.npmjs.org";
const CACHE = path.resolve(".npmcache");

const mime = { ".tgz": "application/octet-stream", ".json": "application/json" };

function cachePath(key) {
  const h = createHash("sha1").update(key).digest("hex");
  return path.join(CACHE, h.slice(0, 2), h);
}

async function fetchUpstream(url, headers = {}) {
  const res = await fetch(url, { headers, redirect: "follow" });
  if (!res.ok) throw new Error(`upstream ${res.status} for ${url}`);
  return res;
}

function rewriteMetadata(json, base) {
  for (const [ver, data] of Object.entries(json.versions || {})) {
    if (data?.dist?.tarball) {
      data.dist.tarball = `${base}/tarball/${encodeURIComponent(data.dist.tarball)}`;
    }
  }
  if (json.time) delete json.time;
  return json;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const base = `http://127.0.0.1:${PORT}`;
  try {
    if (url.pathname.startsWith("/tarball/")) {
      const target = decodeURIComponent(url.pathname.slice("/tarball/".length));
      const cp = cachePath(target);
      try {
        const buf = await readFile(cp);
        res.writeHead(200, { "content-type": "application/octet-stream", "content-length": buf.length });
        return res.end(buf);
      } catch {}
      const upstream = await fetchUpstream(target);
      const buf = Buffer.from(await upstream.arrayBuffer());
      await mkdir(path.dirname(cp), { recursive: true });
      await writeFile(cp, buf);
      res.writeHead(200, { "content-type": "application/octet-stream", "content-length": buf.length });
      return res.end(buf);
    }

    if (url.pathname === "/-/ping") {
      res.writeHead(200, { "content-type": "application/json" });
      return res.end("{}");
    }

    // метаданные пакета
    const accept = req.headers.accept || "application/json";
    const upstream = await fetchUpstream(`${UPSTREAM}${url.pathname}${url.search}`, { accept });
    const text = await upstream.text();
    const json = JSON.parse(text);
    res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
    return res.end(JSON.stringify(rewriteMetadata(json, base)));
  } catch (e) {
    res.writeHead(502, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: String(e?.message || e) }));
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`npm proxy on http://127.0.0.1:${PORT}`);
});

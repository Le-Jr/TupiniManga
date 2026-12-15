// MangaDex asks browsers for a bot check and expects web apps to call it from
// their own server, identified as what they are. This does that for the local
// web version; the Android app talks to MangaDex directly.
function target({ pathname, search }) {
  if (pathname === "/mangadex/manga") return `https://api.mangadex.org/manga${search}`;
  if (pathname === "/mangadex/cover") return `https://api.mangadex.org/cover${search}`;
  const image = /^\/mangadex\/covers\/([\w-]+\/[\w-]+\.\w+(?:\.\d+\.jpg)?)$/.exec(pathname);
  return image ? `https://uploads.mangadex.org/covers/${image[1]}` : undefined;
}

async function get(url, tries = 3) {
  try {
    return await fetch(url, {
      headers: { "User-Agent": "ChangingLibrary/1.0" },
      signal: AbortSignal.timeout(15_000),
    });
  } catch (e) {
    if (tries <= 1) throw e;
    await new Promise((done) => setTimeout(done, 400));
    return get(url, tries - 1);
  }
}

/** Returns true when it took the request. */
module.exports = function mangadexProxy(req, res) {
  const url = target(new URL(req.url, "http://localhost"));
  if (!url || req.method !== "GET") return false;
  get(url)
    .then(async (r) => {
      const body = new Uint8Array(await r.arrayBuffer());
      const type = r.headers.get("content-type") ?? "application/json";
      res.writeHead(r.status, {
        "Content-Type": type,
        "Cache-Control": r.ok && type.startsWith("image/") ? "public, max-age=2592000" : "no-store",
      });
      res.end(body);
    })
    .catch(() => {
      res.writeHead(502);
      res.end();
    });
  return true;
};

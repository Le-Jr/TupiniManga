// MangaDex asks browsers for a bot check and expects web apps to call it from
// their own server, identified as what they are. These routes do that for the
// web version; the Android app talks to MangaDex directly.
const DAY = 86_400;
/** Only what src/services/catalog.ts asks for: this is not an open proxy. */
const PARAMS = new Set(["title", "limit", "offset", "manga[]", "includes[]", "order[relevance]"]);

const refuse = (status: number) => new Response(null, { status });

async function get(url: string, tries = 3): Promise<Response> {
  let wait = 400;
  try {
    const r = await fetch(url, {
      headers: { "User-Agent": "TupiniManga/1.0" },
      signal: AbortSignal.timeout(15_000),
    });
    if (r.status !== 429 || tries <= 1) return r;
    // Too many at once, as when a long series opens: give it a moment.
    wait = 1500 + Math.random() * 1500;
  } catch (e) {
    if (tries <= 1) throw e;
  }
  await new Promise((done) => setTimeout(done, wait));
  return get(url, tries - 1);
}

async function relay(request: Request, url: string, type: string, maxAge: number): Promise<Response> {
  // Other sites must not load covers through this one.
  if (request.headers.get("sec-fetch-site") === "cross-site") return refuse(403);
  try {
    const r = await get(url);
    const good = r.ok && !!r.headers.get("content-type")?.startsWith(type);
    if (!good) return refuse(r.ok ? 502 : r.status);
    return new Response(r.body, {
      headers: {
        "Content-Type": r.headers.get("content-type")!,
        "Cache-Control": `public, max-age=${maxAge}`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return refuse(502);
  }
}

export function relayList(request: Request, resource: "manga" | "cover"): Promise<Response> | Response {
  const { searchParams } = new URL(request.url);
  for (const key of searchParams.keys()) if (!PARAMS.has(key)) return refuse(400);
  return relay(request, `https://api.mangadex.org/${resource}?${searchParams}`, "application/json", DAY);
}

export function relayCover(request: Request, id: string, file: string): Promise<Response> | Response {
  if (!/^[\w-]+$/.test(id) || !/^[\w-]+\.\w+(\.\d+\.jpg)?$/.test(file)) return refuse(400);
  return relay(request, `https://uploads.mangadex.org/covers/${id}/${file}`, "image/", DAY * 30);
}
